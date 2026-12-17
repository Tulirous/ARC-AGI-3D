"""Standalone start.py checks. No network, browser or downloaded simulator needed."""
import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import Mock, patch
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("arc_start", ROOT / "scripts/start.py")
start = importlib.util.module_from_spec(spec)
spec.loader.exec_module(start)


class StartTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.work = Path(temp.name)
        self.out = self.work / "new result"
        self.argv = ["--track", "g1-f", "--output", str(self.out)]
        self.policy = ["--policy", "my_policy:create", "--model", "test", "--model-revision", "one"]
        self.url = "http://127.0.0.1:23456"
        progress = patch.object(start, "say")
        self.say = progress.start()
        self.addCleanup(progress.stop)

    def test_pins_match_release_and_download_only_selected_archive(self):
        manifest = json.loads((ROOT / "runtime/preview.json").read_bytes())
        self.assertEqual(start.BASE, manifest["download_base"])
        assets = [*manifest["runtimes"], manifest["sdk"]]
        self.assertEqual(start.ASSETS, {a["file"]: (a["bytes"], a["sha256"]) for a in assets})
        for runtime in manifest["runtimes"]:
            for track in runtime["tracks"]:
                self.assertEqual(start.TRACKS[track], runtime["file"])

    def test_default_probe_and_explicit_single_task(self):
        cmd = start.command(start.options(self.argv), self.url)
        self.assertEqual(cmd[0], "arc_agi3d.probe")
        self.assertIn("RF02-L1", cmd)
        self.assertIn("standard", cmd)
        args = start.options(self.argv + self.policy + ["--task", "RF04-L2", "--condition", "abstract"])
        cmd = start.command(args, self.url)
        self.assertEqual(cmd[:2], ["arc_agi3d.cli", "run"])
        self.assertIn("RF04-L2", cmd)
        self.assertIn("abstract", cmd)
        self.assertIn(str(self.out), cmd)

    def test_invalid_args_or_existing_output_exit_before_preparation(self):
        with contextlib.redirect_stderr(io.StringIO()), patch.object(start, "launch") as launch:
            for extra in (["--task", "RF03-L1"], ["--policy", "module:create"],
                          self.policy + ["--condition", "standard"], self.policy + ["--max-calls", "0"]):
                with self.assertRaises(SystemExit) as raised:
                    start.main(self.argv + extra)
                self.assertEqual(raised.exception.code, 2)
            self.out.mkdir()
            with self.assertRaises(SystemExit):
                start.main(self.argv)
            launch.assert_not_called()

    def test_verified_preload_skips_network_and_rejects_tampering(self):
        name = start.WHEEL
        data = b"synthetic"
        with patch.dict(start.ASSETS, {name: (len(data), hashlib.sha256(data).hexdigest())}), \
                patch.object(start.urllib.request, "urlopen") as download:
            with self.assertRaises(FileNotFoundError):
                start.asset(self.work, name, True)
            path = self.work / name
            path.write_bytes(data)
            for offline in (True, False):
                self.assertEqual(start.asset(self.work, name, offline), path)
            path.write_bytes(data[::-1])
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                start.asset(self.work, name, False)
            self.assertEqual(path.read_bytes(), data[::-1])
            download.assert_not_called()

    def test_download_is_published_only_after_verification(self):
        name = start.QUANTA
        content = b"demo"
        with patch.dict(start.ASSETS, {name: (4, hashlib.sha256(content).hexdigest())}):
            for bytes_received in (b"not a valid asset", b"bad!", b"dem", content):
                response = io.BytesIO(bytes_received)
                response.geturl = lambda: "https://example.org/asset"
                with patch.object(start.urllib.request, "urlopen", return_value=response) as download:
                    if bytes_received == content:
                        path = start.asset(self.work, name, False)
                        self.assertEqual(path.read_bytes(), content)
                    else:
                        with self.assertRaises(ValueError):
                            start.asset(self.work, name, False)
                        self.assertFalse((self.work / name).exists())
                    self.assertEqual(download.call_args.args[0].full_url, start.BASE + name)

    def test_unpack_rejects_traversal_wrong_root_links_and_devices(self):
        archive = self.work / start.EVEN
        for name, kind in [("/tmp/bad", tarfile.REGTYPE), ("arc-even/../bad", tarfile.REGTYPE),
                           ("unexpected/test", tarfile.REGTYPE), ("arc-even/link", tarfile.SYMTYPE),
                           ("arc-even/hard", tarfile.LNKTYPE), ("arc-even/pipe", tarfile.FIFOTYPE)]:
            with self.subTest(name=name):
                with tarfile.open(archive, "w:gz") as tar:
                    item = tarfile.TarInfo(name)
                    item.type = kind
                    item.linkname = "../bad"
                    tar.addfile(item)
                with self.assertRaisesRegex(ValueError, "Unsafe archive"):
                    start.unpack(archive, self.work)
                self.assertFalse((self.work / "bad").exists())

    def test_runtime_entry_names(self):
        for name, root, entry in [(start.QUANTA, "arc-quanta-x1", "arc-quanta"),
                                  (start.EVEN, "arc-even", "arc-even")]:
            with tarfile.open(self.work / name, "w:gz") as tar:
                file = tarfile.TarInfo(root + "/" + entry)
                file.mode = 0o755
                tar.addfile(file)
            self.assertEqual(start.unpack(self.work / name, self.work), self.work / root / entry)

    def test_sdk_without_venv_uses_private_directory(self):
        wheel = self.work / start.WHEEL
        with zipfile.ZipFile(wheel, "w") as z:
            z.writestr("arc_agi3d/probe.py", "# synthetic")
        with patch.object(subprocess, "run", side_effect=OSError("no venv")):
            python, site = start.install_sdk(wheel, self.work, None)
        self.assertEqual(python, sys.executable)
        self.assertEqual((Path(site) / "arc_agi3d/probe.py").read_text(), "# synthetic")
        with zipfile.ZipFile(wheel, "w") as z:
            z.writestr("arc_agi3d/../../bad", "bad")
        with patch.object(subprocess, "run", side_effect=OSError("no venv")), self.assertRaises(ValueError):
            start.install_sdk(wheel, self.work, None)

    def test_probe_saves_json_and_uses_ephemeral_port(self):
        args = start.options(self.argv)
        self.out.mkdir()
        result = subprocess.CompletedProcess([], 0, b'{"official": false}')
        with patch.object(subprocess, "run", return_value=result) as run, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(start.evaluate(args, self.url, "python", "sdk"), 0)
            self.assertIn(self.url, run.call_args.args[0])
        self.assertEqual(json.loads((self.out / "probe.json").read_bytes()), {"official": False})

    def test_policy_preserves_pythonpath_and_verifies_only_finished_suites(self):
        args = start.options(self.argv + self.policy + ["--max-calls", "7"])
        for code in (0, 1, 2):
            with patch.dict(os.environ, {"PYTHONPATH": "models"}), \
                    patch.object(start, "run_policy", return_value=code) as policy, \
                    patch.object(subprocess, "run", return_value=Mock(returncode=0)) as verify:
                self.assertEqual(start.evaluate(args, self.url, sys.executable, "sdk"), code)
                _, cmd, env = policy.call_args.args
                self.assertEqual(cmd[0], sys.executable)
                self.assertIn("suite", cmd)
                self.assertNotIn("--task", cmd)
                self.assertIn("7", cmd)
                self.assertEqual(env["PYTHONPATH"].split(os.pathsep), ["sdk", str(Path.cwd()), "models"])
                if code == 0:
                    self.assertIn("verify-suite", verify.call_args.args[0])
                else:
                    verify.assert_not_called()

    def test_suite_progress_and_incomplete_report(self):
        args = start.options(self.argv + self.policy)
        self.out.mkdir()
        child = Mock(returncode=1)
        with patch.object(subprocess, "Popen", return_value=child):
            self.assertEqual(start.run_policy(args, ["unused"], {}), 2)
            (self.out / "suite-report.json").write_text('{"attempted": 48, "incomplete": 2}')
            self.assertEqual(start.run_policy(args, ["unused"], {}), 1)
            self.assertIn("48/48", self.say.call_args.args[0])

    def test_gateway_requests_port_zero_and_closes_owned_process(self):
        child = Mock()
        child.stdout.readline.return_value = self.url + "\n"
        child.poll.return_value = None
        with patch.object(subprocess, "Popen", return_value=child) as popen, \
                patch.object(start.selectors, "DefaultSelector") as selector:
            selector.return_value.__enter__.return_value.select.return_value = [True]
            with self.assertRaisesRegex(RuntimeError, "probe failure"):
                with start.gateway(self.work / "launcher", "/bin/chrome") as url:
                    self.assertEqual(url, self.url)
                    raise RuntimeError("probe failure")
            self.assertEqual(popen.call_args.args[0][-2:], ["--port", "0"])
            self.assertTrue(popen.call_args.kwargs["start_new_session"])
            child.terminate.assert_called_once()
            child.wait.assert_called_once()
            child.stdout.readline.return_value = "http://remote.example:5522"
            with self.assertRaisesRegex(RuntimeError, "runtime failed"):
                with start.gateway(self.work / "launcher", "/bin/chrome"):
                    self.fail("Unexpected non-loopback endpoint")
