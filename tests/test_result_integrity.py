"""Regression cases for outcomes that must never become completed scores."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from arc_agi3d.client import Episode
from arc_agi3d.runner import package_submission, run_episode, run_suite


class Runtime:
    def __init__(self, status="success", initial="running", result=None):
        self.status = status
        self.initial = initial
        self.result = result if result is not None else {"status": status, "success": status == "success"}
        self.created = 0
        self.closed = 0
        self.actions = 0

    def create(self, **kwargs):
        self.created += 1
        return Episode(self, "fixture", {"status": self.initial}, {"build": "fixture"}, "private-token")

    def _request(self, method, path, payload, token):
        if path.endswith("/close"):
            self.closed += 1
            return {"result": self.result}
        self.actions += 1
        return {"observation": {"status": self.status}}


class Policy:
    def reset(self):
        pass

    def act(self, observation):
        return [{"type": "wait", "s": 1}]


def run(path, runtime=None, policy=None, **kwargs):
    return run_episode(runtime or Runtime(), policy or Policy(), track="g1-f", task_id="RF01-L1",
                       condition="standard", seed=42, output=path, **kwargs)


class OutcomeTests(unittest.TestCase):
    def test_all_natural_terminal_outcomes_can_be_packaged(self):
        for status in ("success", "failed", "timeout"):
            with self.subTest(status=status), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                report = run(root / "run", Runtime(status))
                self.assertIsNone(report["error"])
                package_submission(root / "run", root / "submission.zip")

    def test_unknown_observation_is_not_completion(self):
        for status in (None, "complete", "error", {}, []):
            with self.subTest(status=status), tempfile.TemporaryDirectory() as directory:
                runtime = Runtime(initial=status)
                report = run(Path(directory) / "run", runtime)
                self.assertEqual(report["error"], "ArcError")
                self.assertEqual((runtime.actions, runtime.closed), (0, 1))

    def test_close_cannot_invent_or_contradict_terminal_outcome(self):
        for result in ({"status": "running", "success": False},
                       {"status": "failed", "success": True},
                       {"status": "failed", "success": False},
                       {"status": "success", "success": 1},
                       {"status": "success"}, None):
            with self.subTest(result=result), tempfile.TemporaryDirectory() as directory:
                runtime = Runtime()
                runtime.result = result
                report = run(Path(directory) / "run", runtime)
                self.assertEqual(report["error"], "invalid_terminal_result")

    def test_call_budget_is_incomplete_and_never_an_environment_timeout(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            report = run(root / "run", Runtime("running"), max_calls=2)
            self.assertEqual(report["error"], "client_call_limit")
            self.assertEqual(report["calls"], 2)
            with self.assertRaises(ValueError):
                package_submission(root / "run", root / "submission.zip")

    def test_interrupt_remains_incomplete_even_if_close_returns_success(self):
        class Interrupted(Policy):
            def act(self, observation):
                raise KeyboardInterrupt()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            runtime = Runtime()
            with self.assertRaises(KeyboardInterrupt):
                run(root / "run", runtime, Interrupted())
            report = json.loads((root / "run/report.json").read_text())
            self.assertEqual(report["error"], "KeyboardInterrupt")
            self.assertEqual(runtime.closed, 1)

    def test_invalid_budgets_do_not_create_runs_or_runtime_sessions(self):
        for budget in (True, 0, -1, 1.5):
            with self.subTest(budget=budget), tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "run"
                runtime = Runtime()
                with self.assertRaises(ValueError):
                    run(path, runtime, max_calls=budget)
                self.assertFalse(path.exists())
                self.assertEqual(runtime.created, 0)

    def test_trial_setup_failure_is_recorded_and_suite_continues(self):
        class ConnectionPolicy(Policy):
            def __init__(self):
                self.trials = []
            def begin_episode(self, trial):
                self.trials.append(trial)
                if len(self.trials) == 2:
                    raise ConnectionError("provider-secret")
        jobs = [{"task_id": "RF01-L1", "condition": condition} for condition in ("standard", "abstract")]
        jobs.append({"task_id": "RF01-L2", "condition": "standard"})
        with tempfile.TemporaryDirectory() as directory, patch("arc_agi3d.runner.matrix", return_value=jobs):
            root = Path(directory) / "suite"
            runtime, policy = Runtime(), ConnectionPolicy()
            summary = run_suite(runtime, policy, track="g1-f", seed=42, output=root)
            self.assertEqual((summary["attempted"], summary["completed"], summary["incomplete"]), (3, 2, 1))
            self.assertFalse(summary["complete"])
            self.assertEqual((runtime.created, runtime.closed), (2, 2))
            record = summary["records"][1]
            self.assertEqual(record["error"], "ConnectionError")
            text = (root / record["trial_id"] / "report.json").read_text()
            self.assertNotIn("provider-secret", text)
            self.assertEqual(json.loads(text)["manifest"]["trial_id"], record["trial_id"])

    def test_contradictory_results_cannot_inflate_suite_successes(self):
        jobs = [{"task_id": "RF01-L1", "condition": "standard"}]
        bad = {"error": None, "result": {"status": "failed", "success": True}}
        with tempfile.TemporaryDirectory() as directory, patch("arc_agi3d.runner.matrix", return_value=jobs), \
                patch("arc_agi3d.runner.run_episode", return_value=bad):
            summary = run_suite(None, Policy(), track="g1-f", seed=42, output=Path(directory) / "suite")
            self.assertEqual((summary["successes"], summary["completed"], summary["incomplete"]), (0, 0, 1))

    def test_interrupted_trial_is_in_suite_denominator_before_stopping(self):
        class Interrupted(Policy):
            def act(self, observation):
                raise KeyboardInterrupt()
        jobs = [{"task_id": "RF01-L1", "condition": condition} for condition in ("standard", "abstract")]
        with tempfile.TemporaryDirectory() as directory, patch("arc_agi3d.runner.matrix", return_value=jobs):
            root = Path(directory) / "suite"
            with self.assertRaises(KeyboardInterrupt):
                run_suite(Runtime(), Interrupted(), track="g1-f", seed=42, output=root)
            summary = json.loads((root / "suite-report.json").read_text())
            self.assertEqual((summary["expected_conditions"], summary["attempted"], summary["incomplete"]), (2, 1, 1))
            self.assertEqual(summary["records"][0]["error"], "KeyboardInterrupt")
            self.assertFalse((root / "001-RF01-L1-abstract-s42").exists())

    def test_initial_terminal_state_needs_no_policy_action(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            runtime = Runtime("failed", initial="failed")
            report = run(root / "run", runtime)
            self.assertEqual((report["calls"], runtime.actions), (0, 0))
            self.assertIsNone(report["error"])
            package_submission(root / "run", root / "submission.zip")

    def test_close_interrupt_is_persisted_and_original_signal_rethrown(self):
        for exception_type in (KeyboardInterrupt, SystemExit):
            for initial in ("running", "success"):
                with self.subTest(exception=exception_type.__name__, initial=initial), tempfile.TemporaryDirectory() as directory:
                    stop = exception_type("private-stop-message")
                    class CloseInterrupted(Runtime):
                        def _request(self, method, path, payload, token):
                            if path.endswith("/close"):
                                self.closed += 1
                                raise stop
                            return super()._request(method, path, payload, token)
                    runtime = CloseInterrupted(initial=initial)
                    root = Path(directory)
                    with self.assertRaises(exception_type) as caught:
                        run(root / "run", runtime)
                    self.assertIs(caught.exception, stop)
                    report_text = (root / "run/report.json").read_text()
                    report = json.loads(report_text)
                    self.assertEqual(report["error"], "close_" + exception_type.__name__)
                    self.assertEqual(report["cleanup_error"], report["error"])
                    self.assertIsNone(report["result"])
                    self.assertNotIn("private-stop-message", report_text)
                    self.assertEqual((runtime.closed, report["calls"]), (1, int(initial == "running")))
                    with self.assertRaises(ValueError):
                        package_submission(root / "run", root / "submission.zip")

    def test_close_interrupt_updates_suite_denominator_before_stopping(self):
        for exception_type in (KeyboardInterrupt, SystemExit):
            with self.subTest(exception=exception_type.__name__), tempfile.TemporaryDirectory() as directory:
                stop = exception_type()
                class CloseInterrupted(Runtime):
                    def _request(self, method, path, payload, token):
                        if path.endswith("/close"):
                            self.closed += 1
                            raise stop
                        return super()._request(method, path, payload, token)
                jobs = [{"task_id": "RF01-L1", "condition": condition} for condition in ("standard", "abstract")]
                root = Path(directory) / "suite"
                runtime = CloseInterrupted(initial="success")
                with patch("arc_agi3d.runner.matrix", return_value=jobs), self.assertRaises(exception_type) as caught:
                    run_suite(runtime, Policy(), track="g1-f", seed=42, output=root)
                self.assertIs(caught.exception, stop)
                summary = json.loads((root / "suite-report.json").read_text())
                self.assertEqual((summary["expected_conditions"], summary["attempted"], summary["completed"], summary["incomplete"]), (2, 1, 0, 1))
                self.assertEqual(summary["records"][0]["error"], "close_" + exception_type.__name__)
                self.assertEqual((runtime.created, runtime.closed, runtime.actions), (1, 1, 0))
                self.assertFalse((root / "001-RF01-L1-abstract-s42").exists())

    def test_cleanup_interrupt_does_not_replace_original_action_interrupt(self):
        original, during_close = KeyboardInterrupt(), SystemExit()
        class Interrupted(Policy):
            def act(self, observation):
                raise original
        class CloseInterrupted(Runtime):
            def _request(self, method, path, payload, token):
                if path.endswith("/close"):
                    self.closed += 1
                    raise during_close
                return super()._request(method, path, payload, token)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaises(KeyboardInterrupt) as caught:
                run(root / "run", CloseInterrupted(), Interrupted())
            self.assertIs(caught.exception, original)
            report = json.loads((root / "run/report.json").read_text())
            self.assertEqual(report["error"], "KeyboardInterrupt")
            self.assertEqual(report["cleanup_error"], "close_SystemExit")


class SubmissionTests(unittest.TestCase):
    def test_rejects_substituted_or_incomplete_records_before_creating_zip(self):
        def edit_json(root, name, edit):
            path = root / name
            data = json.loads(path.read_text())
            edit(data)
            path.write_text(json.dumps(data))

        cases = {
            "running_result": lambda p: edit_json(p, "report.json", lambda d: d.update(result={"status": "running", "success": False})),
            "success_mismatch": lambda p: edit_json(p, "report.json", lambda d: d.update(result={"status": "failed", "success": True})),
            "changed_manifest": lambda p: edit_json(p, "run.json", lambda d: d.update(seed=7)),
            "wrong_count": lambda p: edit_json(p, "report.json", lambda d: d.update(calls=0)),
            "missing_terminal": lambda p: (p / "trajectory.jsonl").write_text((p / "trajectory.jsonl").read_text().replace('"status": "success"', '"status": "running"')),
            "duplicate_step": lambda p: (p / "trajectory.jsonl").write_text((p / "trajectory.jsonl").read_text().replace('"step": 1', '"step": 0')),
            "trailing_action": lambda p: (p / "trajectory.jsonl").write_text((p / "trajectory.jsonl").read_text() + '{"step":2,"actions":[{}]}\n'),
            "nonfinite_number": lambda p: (p / "trajectory.jsonl").write_text((p / "trajectory.jsonl").read_text().replace('"s": 1', '"s": 1e999')),
            "duplicate_field": lambda p: (p / "report.json").write_text((p / "report.json").read_text().replace('"error": null', '"error": "ignored", "error": null')),
        }
        for name, modify in cases.items():
            with self.subTest(case=name), tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                run(root / "run")
                modify(root / "run")
                with self.assertRaises(ValueError):
                    package_submission(root / "run", root / "bad.zip")
                self.assertFalse((root / "bad.zip").exists())


if __name__ == "__main__":
    unittest.main()
