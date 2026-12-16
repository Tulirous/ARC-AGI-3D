"""Offline evidence checks using synthetic episodes and no runtime."""
import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from arc_agi3d.cli import main
from arc_agi3d.client import Episode
from arc_agi3d.runner import run_suite
from arc_agi3d.verify import PROTOCOLS, verify_suite


class Fixture:
    def __init__(self):
        self.count = 0

    def create(self, **selection):
        self.status = ("success", "failed", "timeout")[self.count % 3]
        self.count += 1
        self.track = selection["track"]
        runtime = dict(selection, build="fixture", runtime_core_sha256="a"*64,
                       protocol="arc-headless-candidate-v1", protocols=PROTOCOLS,
                       verification="unverified-local", official=False)
        initial = dict(track=self.track, status="running", instruction=f"test {self.count}")
        return Episode(self, "fixture", initial, runtime, "token")

    def _request(self, method, path, payload, token):
        if path.endswith("/close"):
            return {"result": {"status": self.status, "success": self.status == "success"}}
        return {"observation": {"track": self.track, "status": self.status}}


class Policy:
    def reset(self):
        pass

    def act(self, obs):
        if obs["track"] == "g1-f":
            return [{"type": "wait", "s": 1}]
        return [{"base_velocity": {"x": 0, "y": 0, "yaw": 0}}]


def suite(root, track="g1-f"):
    run_suite(Fixture(), Policy(), track=track, output=root, model_name="fixture",
              model_revision="v1", max_calls=2, seed=42)


def change(path, edit):
    data = json.loads(path.read_bytes())
    edit(data)
    path.write_text(json.dumps(data))


class VerifySuiteTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name) / "suite"
        suite(self.root)
        self.trial = self.root / "000-RF02-L1-standard-s42"

    def test_matches_release_and_reconstructs_all_tracks_without_network(self):
        release = Path(__file__).resolve().parents[1] / "runtime/release.json"
        self.assertEqual(PROTOCOLS, json.loads(release.read_bytes())["protocols"])
        for track in PROTOCOLS:
            root = self.root
            if track != "g1-f":
                root = self.root.with_name(track)
                suite(root, track)
            stdout = io.StringIO()
            with patch("arc_agi3d.cli.ArcClient", side_effect=AssertionError), \
                    patch("socket.socket", side_effect=AssertionError), contextlib.redirect_stdout(stdout):
                self.assertEqual(main(["verify-suite", str(root)]), 0)
            result = json.loads(stdout.getvalue())
            self.assertEqual(result["split"], "public-even-v1")
            self.assertEqual(result["status_counts"], {"success": 16, "failed": 16, "timeout": 16})
            self.assertEqual((result["successes"], result["failures"], result["completed"]), (16, 32, 48))
            self.assertEqual(result["protocol"], PROTOCOLS[track])
            self.assertEqual(result["verification"], "unverified-local")
            self.assertIs(result["official"], False)
            self.assertEqual(result, verify_suite(root))

    def test_rejects_changed_plan_and_summary_even_with_valid_json(self):
        for file, edits in {
            "suite.json": [
                lambda p: p["jobs"].reverse(), lambda p: p["jobs"].pop(),
                lambda p: p["jobs"][0].update(task_id="RF01-L1"),
                lambda p: p["jobs"].extend(p["jobs"][:]),
                lambda p: p.update(split="paper-history"),
                lambda p: p["jobs"][0].update(scored=1),
                lambda p: p.update(verification="official"), lambda p: p.update(seed=43),
                lambda p: p.update(sdk_version="0.1.0a2"), lambda p: p.update(max_calls=3),
                lambda p: p["model"].update(revision="v2"),
            ],
            "suite-report.json": [
                lambda p: p.update(split="paper-history"),
                lambda p: p.update(complete=1), lambda p: p.update(successes=48, failures=0),
                lambda p: p.update(official=True), lambda p: p.update(runtime_binding_sha256="a"*64),
                lambda p: p["records"].append(p["records"][0]),
                lambda p: p["records"][0].update(report_sha256="b"*64),
                lambda p: p["records"][0].update(result={"status": "failed", "success": False}),
            ]
        }.items():
            path = self.root / file
            original = path.read_bytes()
            for i, edit in enumerate(edits):
                with self.subTest(file=file, i=i):
                    change(path, edit)
                    with self.assertRaises(ValueError):
                        verify_suite(self.root)
                    path.write_bytes(original)

    def test_runtime_and_trial_binding_checked_before_summary(self):
        run = self.trial / "run.json"
        report = self.trial / "report.json"
        originals = run.read_bytes(), report.read_bytes()
        for edit in (
            lambda m: m.update(split="paper-history"),
            lambda m: m.update(task_id="RF04-L1"), lambda m: m.update(trial_id="another"),
            lambda m: m.update(suite_id="e"*32), lambda m: m.update(seed=43),
            lambda m: m["runtime"].pop("protocols"), lambda m: m["runtime"].pop("seed"),
            lambda m: m["runtime"].update(protocol="arc-mini2-headless-v1"),
            lambda m: m["runtime"]["protocols"].update({"g1-f": "bad"}),
            lambda m: m["runtime"].update(task_protocols={"mini2-sdk": "arc-mini2-headless-v1"}),
            lambda m: m["runtime"].pop("runtime_core_sha256"),
            lambda m: m["runtime"].update(runtime_core_sha256="bad"),
            lambda m: m["runtime"].update(official=True), lambda m: m.update(max_calls=10),
            lambda m: m["runtime"].update(build="changed"),
            lambda m: m["model"].update(name="other"),
        ):
            change(run, edit)
            change(report, lambda r: edit(r["manifest"]))
            with self.assertRaisesRegex(ValueError, "RF02-L[12]-standard"):
                verify_suite(self.root)
            run.write_bytes(originals[0])
            report.write_bytes(originals[1])

    def test_rejects_missing_files_and_extra_attempts(self):
        extra = self.trial.with_name("retry")
        extra.mkdir()
        with self.assertRaises(ValueError):
            verify_suite(self.root)
        extra.rmdir()
        (self.trial / "extra.json").write_text("{}")
        with self.assertRaises(ValueError):
            verify_suite(self.root)
        (self.trial / "extra.json").unlink()
        (self.trial / "trajectory.jsonl").unlink()
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(main(["verify-suite", str(self.root)]), 2)

    def test_rejects_aliases_and_cross_suite_replacement(self):
        other = self.root.with_name("other")
        suite(other)
        saved = self.root.parent / "saved"
        self.trial.rename(saved)
        replacement = other / self.trial.name
        self.trial.symlink_to(replacement, target_is_directory=True)
        with self.assertRaises(ValueError):
            verify_suite(self.root)
        self.trial.unlink()
        replacement.rename(self.trial)
        with self.assertRaisesRegex(ValueError, "Run manifest"):
            verify_suite(self.root)

    def test_rehashing_a_changed_trajectory_does_not_bypass_ledger(self):
        trace = self.trial / "trajectory.jsonl"
        trace.write_bytes(trace.read_bytes().replace(b"test 1", b"altered"))
        with self.assertRaisesRegex(ValueError, "Trajectory checksum"):
            verify_suite(self.root)
        change(self.trial / "report.json",
               lambda r: r.update(trajectory_sha256=hashlib.sha256(trace.read_bytes()).hexdigest()))
        with self.assertRaisesRegex(ValueError, "Suite report"):
            verify_suite(self.root)

    def test_incomplete_or_abnormal_trial_cannot_become_a_score(self):
        path = self.trial / "report.json"
        original = path.read_bytes()
        for edit in (lambda r: r.update(error="client_call_limit"), lambda r: r.update(calls=0),
                     lambda r: r.update(verification="official"), lambda r: r.update(official=True),
                     lambda r: r["result"].update(success=False)):
            change(path, edit)
            with self.assertRaisesRegex(ValueError, self.trial.name):
                verify_suite(self.root)
            path.write_bytes(original)
