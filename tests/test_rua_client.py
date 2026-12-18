"""Offline unit tests for RUAClient and GPU ANGLE-EGL renderer fallback."""
from __future__ import annotations

import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import sys
import threading
import types
import unittest
from unittest.mock import patch

from arc_agi3d import RUAClient, RUAError

ROOT = Path(__file__).resolve().parents[1]


class _FakeRUAGateway:
    def __init__(self):
        self.calls: list[tuple[str, str, dict | None]] = []
        outer = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _send(self, code: int, payload: dict):
                body = json.dumps(payload).encode("utf-8")
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def do_GET(self):
                outer.calls.append(("GET", self.path, None))
                if self.path == "/rua/v1/health":
                    return self._send(200, {"ok": True, "render_modes": ["arc_live"], "depth_default": False})
                if self.path == "/rua/v1/catalog":
                    return self._send(200, {"ok": True, "tasks": ["RF02-L1"]})
                if self.path.startswith("/rua/v1/episodes/ep1/observation"):
                    has_depth = "include_depth=true" in self.path
                    img = {"png_b64": base64.b64encode(b"rgb").decode()}
                    if has_depth:
                        img["depth_png_b64"] = base64.b64encode(b"dep").decode()
                    return self._send(200, {"ok": True, "observation": {"status": "running", "images": {"head": img}}})
                self._send(404, {"ok": False})

            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length)) if length else {}
                outer.calls.append(("POST", self.path, body))
                if self.path == "/rua/v1/episodes":
                    img = {"png_b64": base64.b64encode(b"rgb0").decode()}
                    if body.get("include_depth"):
                        img["depth_png_b64"] = base64.b64encode(b"dep0").decode()
                    return self._send(200, {
                        "ok": True,
                        "episode_id": "ep1",
                        "control_token": "tok-1",
                        "manifest": {"track": body["track"], "renderer": "arc-live-20261217-gpu-egl"},
                        "observation": {"status": "running", "images": {"head": img}},
                    })
                if self.path == "/rua/v1/episodes/ep1/actions":
                    return self._send(200, {"ok": True, "observation": {"status": "running", "images": {}}})
                if self.path == "/rua/v1/episodes/ep1/actions/async":
                    return self._send(200, {"ok": True, "chunk_id": "c-1", "status": "queued"})
                if self.path == "/rua/v1/episodes/ep1/ik":
                    return self._send(200, {"ok": True, "ik": {"converged": True, "position_error_m": 0.001}})
                if self.path == "/rua/v1/episodes/ep1/fk":
                    return self._send(200, {"ok": True, "ee_poses": {"right": {"position": [0.4, -0.2, 0.9]}}})
                if self.path == "/rua/v1/episodes/ep1/deproject":
                    return self._send(200, {"ok": True, "deprojection": {"points": [{"valid": True, "point_in_base": [0.6, 0.0, 0.8]}]}})
                if self.path == "/rua/v1/episodes/ep1/snapshot":
                    return self._send(200, {"ok": True, "snapshot": {"snapshot_id": body["snapshot_id"]}})
                if self.path in ("/rua/v1/episodes/ep1/restore", "/rua/v1/episodes/ep1/reset"):
                    return self._send(200, {"ok": True, "observation": {"status": "running", "images": {}}})
                if self.path == "/rua/v1/episodes/ep1/close":
                    return self._send(200, {"ok": True, "result": {"status": "closed"}})
                self._send(404, {"ok": False})

            def do_DELETE(self):
                outer.calls.append(("DELETE", self.path, None))
                if self.path == "/rua/v1/episodes/ep1/actions/c-1":
                    return self._send(200, {"ok": True, "status": "cancelled"})
                self._send(404, {"ok": False})

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()


class RUAClientTests(unittest.TestCase):
    def test_url_and_config_validation(self):
        with self.assertRaises(ValueError):
            RUAClient("http://remote.example:4470")
        with self.assertRaises(ValueError):
            RUAClient("http://user:pass@127.0.0.1:4470")
        client = RUAClient("http://127.0.0.1:4470")
        with self.assertRaisesRegex(ValueError, "render_mode"):
            client.create(track="quanta-x1", task_id="RF02-L1", render_mode="egl_fast")
        with self.assertRaisesRegex(ValueError, "Public runs"):
            client.create(track="quanta-x1", task_id="RF01-L1")
        with self.assertRaisesRegex(ValueError, "pacing_mode"):
            client.create(track="quanta-x1", task_id="RF02-L1", pacing_mode="invalid")

    def test_episode_lifecycle_rgb_default_optin_depth_and_controls(self):
        gw = _FakeRUAGateway()
        self.addCleanup(gw.close)
        client = RUAClient(gw.url)
        self.assertFalse(client.health()["depth_default"])
        self.assertEqual(client.catalog()["tasks"], ["RF02-L1"])

        with client.create(track="quanta-x1", task_id="RF02-L1", seed=42) as ep:
            self.assertEqual(ep.rgb_png_bytes("head"), b"rgb0")
            with self.assertRaises(KeyError):
                ep.depth_png_bytes("head")
            self.assertFalse(ep.done)

            ep.observe(include_images=True, include_depth=True)
            self.assertEqual(ep.rgb_png_bytes("head"), b"rgb")
            self.assertEqual(ep.depth_png_bytes("head"), b"dep")

            ep.act(primitive={"primitive": "move_base", "dx": 0.2}, include_images=False)
            with self.assertRaises(ValueError):
                ep.act(actions=[], primitive={"primitive": "stop_base"})

            async_rec = ep.act_async(primitive={"primitive": "move_base", "dx": 1.0}, preempt=True)
            self.assertEqual(async_rec["chunk_id"], "c-1")
            self.assertEqual(ep.cancel("c-1")["status"], "cancelled")

            self.assertTrue(ep.solve_ik("right", position=[0.5, -0.2, 0.9])["converged"])
            self.assertIn("right", ep.fk())
            self.assertTrue(ep.deproject("head", pixels=[[160, 120]])["points"][0]["valid"])
            self.assertEqual(ep.snapshot("s1")["snapshot_id"], "s1")
            ep.restore("s1")
            ep.reset(seed=7, condition="abstract")

        with self.assertRaises(RUAError):
            ep.observe()


class ArcLiveRendererTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fake_np = types.ModuleType("numpy")
        fake_robot = types.ModuleType("arc_robot")
        fake_robot.robot_create = lambda s: {}
        fake_robot.robot_pose = lambda s: {}
        with patch.dict(sys.modules, {"numpy": fake_np, "arc_robot": fake_robot}):
            spec = importlib.util.spec_from_file_location("arc_live_mod", ROOT / "runtime/renderer/arc_live.py")
            cls.arc_live = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(cls.arc_live)

    def test_chrome_flags_gpu_and_swiftshader(self):
        gpu_flags = self.arc_live.chrome_flags("/tmp/u", use_gpu=True)
        self.assertIn("--use-angle=gl-egl", gpu_flags)
        self.assertNotIn("--no-sandbox", gpu_flags)
        cpu_flags = self.arc_live.chrome_flags("/tmp/u", use_gpu=False)
        self.assertIn("--use-angle=swiftshader", cpu_flags)
        self.assertNotIn("--no-sandbox", cpu_flags)

    def test_gl_mode_parsing(self):
        for val, expected in (("auto", "auto"), ("egl", "egl"), ("swiftshader", "swiftshader")):
            with patch.dict(os.environ, {"ARC_CHROME_GL": val}):
                self.assertEqual(self.arc_live.chrome_gl_mode(), expected)
        with patch.dict(os.environ, {"ARC_CHROME_GL": "vulkan"}), self.assertRaises(ValueError):
            self.arc_live.chrome_gl_mode()

    def test_auto_fallback_from_gpu_to_swiftshader(self):
        attempts: list[bool] = []

        class FakeRenderer:
            def __init__(self, task, model, *, use_gpu=None):
                self.task = task
                self.use_gpu = bool(use_gpu)
                self.closed = False
                attempts.append(self.use_gpu)

            def draw(self, sim, poses, cams):
                if self.use_gpu:
                    raise RuntimeError("WebGL2 context lost")
                return b"ok-frame"

            def close(self):
                self.closed = True

        class DummySession:
            pass

        sess = DummySession()
        with patch.dict(os.environ, {"ARC_CHROME_GL": "auto"}), \
                patch.object(self.arc_live, "Renderer", FakeRenderer), \
                patch.object(self.arc_live, "robot_create", return_value={}):
            data = self.arc_live._draw_with_fallback(sess, "RF02-L1", {}, {}, [])
        self.assertEqual(data, b"ok-frame")
        self.assertEqual(attempts, [True, True, False])
        self.assertFalse(sess._arc_live.use_gpu)


if __name__ == "__main__":
    unittest.main()
