"""Keep published preview files, SDK plans and policy examples in sync."""
import contextlib
import csv
import hashlib
import io
import json
from pathlib import Path
import unittest
from unittest.mock import patch

from arc_agi3d import __version__, cli, probe
from arc_agi3d.protocol import PUBLIC_SPLIT, PROTOCOLS, matrix, validate_actions

ROOT = Path(__file__).resolve().parents[1]


class PreviewTests(unittest.TestCase):
    def test_preview_downloads_and_interfaces(self):
        manifest = json.loads((ROOT / "runtime/preview.json").read_text())
        self.assertEqual(manifest["sdk_version"], __version__)
        self.assertFalse(manifest["official"])
        self.assertEqual(manifest["split"], PUBLIC_SPLIT)
        self.assertEqual(manifest["seed"], 42)
        self.assertEqual(manifest["episodes_per_track"], 48)
        self.assertEqual(manifest["sdk"]["file"], f"arc_agi3d-{__version__}-py3-none-any.whl")
        self.assertTrue(manifest["download_base"].endswith(f"/releases/download/v{__version__}/"))
        guide = (ROOT / "docs/quickstart.md").read_text(encoding="utf-8")
        form = (ROOT / ".github/ISSUE_TEMPLATE/evaluation.yml").read_text(encoding="utf-8")
        for item in [manifest["sdk"], *manifest["runtimes"]]:
            self.assertIn(manifest["download_base"] + item["file"], guide)
            self.assertGreater(item["bytes"], 0)
            self.assertRegex(item["sha256"], r"^[0-9a-f]{64}$")
        tracks = [t for kit in manifest["runtimes"] for t in kit["tracks"]]
        self.assertCountEqual(tracks, list(PROTOCOLS))
        for kit in manifest["runtimes"]:
            for track in kit["tracks"]:
                self.assertEqual(form.count(f"({track})"), 1)
                endpoint = f'http://127.0.0.1:{kit["port"]}'
                config = json.loads((ROOT / f"env_cfg/eval/{track}-independent.json").read_text())
                self.assertEqual(config["endpoint"], endpoint)
                with patch.object(cli, "ArcClient") as create, patch.object(cli, "run_suite", return_value={}), \
                     contextlib.redirect_stdout(io.StringIO()):
                    cli.main(["suite", "--track", track, "--policy", config["policy"], "--model", "mock",
                              "--model-revision", "mock", "--output", "unused"])
                    create.assert_called_once_with(endpoint)

    def test_public_camera_renderer(self):
        preview = json.loads((ROOT / "runtime/preview.json").read_text())
        renderer = preview["renderer"]
        self.assertIn(renderer["id"], (ROOT / "docs/quickstart.md").read_text())
        base = ROOT / "runtime/renderer"
        local = {name: base / name for name in (
            "arc_live.py", "arc_robot.py", "live/look.js", "live/render.js",
            "live/robot.js", "live/sync.js"
        )}
        for name in ["scene-three.js", "THIRD_PARTY_NOTICES.txt"]:
            local["live/" + name] = ROOT / "site/vendor" / name
        scenes = {task["task_id"].split("-")[0] for task in matrix("g1-f")}
        self.assertEqual(len(scenes), 6)
        for scene in scenes:
            name = scene.lower() + ".png"
            local["live/" + name] = ROOT / "site/assets/light" / name
        files = renderer["files"]
        self.assertEqual(set(files), set(local) | {f"live/{scene}.view.gz" for scene in scenes})
        for name, digest in files.items():
            self.assertRegex(digest, r"^[0-9a-f]{64}$")
            if name in local:
                self.assertEqual(hashlib.sha256(local[name].read_bytes()).hexdigest(), digest, name)

    def test_public_inventory_matches_every_plan(self):
        with (ROOT / "env_cfg/public-dev.csv").open(encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertEqual({row["access"] for row in rows}, {"downloadable"})
        self.assertEqual(len(rows), 48)
        for track in PROTOCOLS:
            self.assertEqual([(r["task_id"], r["condition"]) for r in rows],
                             [(j["task_id"], j["condition"]) for j in matrix(track)])

    def test_probe_uses_robot_specific_motion(self):
        self.assertEqual(probe.motion("g1-f"), [{"type": "turn", "deg": 15}])
        for track, keys in [("mini2-sdk", {"x", "yaw", "y"}), ("quanta-x1", {"x", "yaw"})]:
            actions = probe.motion(track)
            validate_actions(actions, track)
            self.assertEqual(len(actions), 26)
            self.assertEqual(set(actions[0]["base_velocity"]), keys)
            self.assertGreater(actions[0]["base_velocity"]["x"], 0)
            self.assertEqual(actions[-1]["base_velocity"], dict.fromkeys(keys, 0))
