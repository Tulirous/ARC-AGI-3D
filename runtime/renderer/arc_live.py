"""Local, isolated browser renderer for the six public scenes.

Renders formal Three.js r180 (`arc-live-20261217`) RGB frames via sandboxed
headless Chrome/Chromium without requiring X11 or Xvfb.

By default (`ARC_CHROME_GL=auto`), Chrome launches with GPU ANGLE-EGL
(`--use-gl=angle --use-angle=gl-egl`) and automatically falls back to CPU
SwiftShader if hardware WebGL2 is unavailable or loses context. Set
`ARC_CHROME_GL=swiftshader` to force CPU rendering or `ARC_CHROME_GL=egl` to
require GPU ANGLE-EGL.
"""
import atexit
import json
import os
from pathlib import Path
import queue
import secrets
import shutil
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
from arc_robot import robot_create, robot_pose

ROOT = Path(__file__).resolve().parent / 'live'
PUBLIC = frozenset(('RF02', 'RF04', 'RF06', 'RF08', 'RF10', 'RF12'))
VISIBLE = ('t', 'objects', 'movables', 'movablePoses', 'devices', 'roomDoor',
           'fireEmergency', 'rf04Rain', 'refrigeratorFault', 'pressureCooker', 'whiteboardWind')
PAGE = b'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><script type="module" src="./render.js"></script>'
NVIDIA_EGL_VENDOR = '/usr/share/glvnd/egl_vendor.d/10_nvidia.json'
_GPU_LOCK = threading.Lock()


def chrome_binary():
    value = os.environ.get('ARC_CHROME')
    choices = [value] if value else ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']
    for candidate in choices:
        if candidate and (found := shutil.which(candidate)):
            return found
    raise RuntimeError('Install Google Chrome or Chromium or set ARC_CHROME to its executable.')


def chrome_gl_mode():
    mode = os.environ.get('ARC_CHROME_GL', 'auto').strip().lower()
    if mode in ('', 'auto'):
        return 'auto'
    if mode in ('egl', 'gl-egl', 'gpu'):
        return 'egl'
    if mode in ('swiftshader', 'cpu'):
        return 'swiftshader'
    raise ValueError('ARC_CHROME_GL must be auto, egl, or swiftshader')


def chrome_flags(user_data_dir, *, use_gpu=True):
    gl_flags = (
        ['--use-gl=angle', '--use-angle=gl-egl', '--enable-webgl', '--ignore-gpu-blocklist']
        if use_gpu
        else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    )
    return [
        '--headless=new', *gl_flags,
        '--no-first-run', '--no-default-browser-check', '--disable-dev-shm-usage',
        '--disable-background-networking', '--disable-extensions', '--disable-sync',
        '--disable-component-update', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
        '--disable-backgrounding-occluded-windows', '--disable-breakpad', '--no-proxy-server',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--user-data-dir=' + user_data_dir,
    ]


def chrome_env(*, use_gpu=True):
    env = {**os.environ, 'TMPDIR': '/tmp'}
    if use_gpu and not env.get('__EGL_VENDOR_LIBRARY_FILENAMES') and os.path.isfile(NVIDIA_EGL_VENDOR):
        env['__EGL_VENDOR_LIBRARY_FILENAMES'] = NVIDIA_EGL_VENDOR
    return env


def encode(value):
    return json.dumps(value, allow_nan=False, separators=(',', ':'),
                      default=lambda v: v.tolist()).encode('utf-8')


class Renderer:
    def __init__(self, task, model, *, use_gpu=None):
        binary = chrome_binary()
        scene, level = task.split('-')
        if scene not in PUBLIC or level not in ('L1', 'L2', 'L3', 'L4'):
            raise ValueError('Invalid scene')
        mode = chrome_gl_mode()
        self.use_gpu = (mode != 'swiftshader') if use_gpu is None else bool(use_gpu)
        self.gl_backend = 'gl-egl' if self.use_gpu else 'swiftshader'
        self.task = task
        self.seq = 0
        self.previous = None
        self.proc = None
        self.pending, self.frames = queue.Queue(), queue.Queue()
        self.stopped = threading.Event()
        prefix = '/' + secrets.token_hex(24) + '/'
        resources = {'look.js', 'scene-three.js', 'robot.js', 'render.js', 'sync.js',
                     scene + '.view.gz', scene.lower() + '.png'}
        initial = encode(dict(task=task, model=model))
        owner = self

        class Bridge(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *args):
                pass

            def reply(self, body, mime='application/json', *, compressed=False, status=200):
                self.send_response(status)
                self.send_header('Content-Type', mime)
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Referrer-Policy', 'no-referrer')
                self.send_header('Content-Security-Policy',
                                 "default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' blob: data:; frame-ancestors 'none'")
                if compressed:
                    self.send_header('Content-Encoding', 'gzip')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def allowed(self):
                return (self.path.startswith(prefix) and self.headers.get('Host') == addr and
                        self.headers.get('Origin', origin) == origin)

            def do_GET(self):
                if not self.allowed():
                    return self.send_error(404)
                route = self.path[len(prefix):]
                if route == '':
                    return self.reply(PAGE, 'text/html')
                if route == 'init':
                    return self.reply(initial)
                if route in resources:
                    file = ROOT / route
                    mime = {'.js': 'text/javascript', '.png': 'image/png', '.gz': 'application/json'}[file.suffix]
                    return self.reply(file.read_bytes(), mime, compressed=file.suffix == '.gz')
                if route == 'next':
                    try:
                        data = owner.pending.get(timeout=15)
                    except queue.Empty:
                        return self.reply(b'', status=204)
                    if data is not None:
                        return self.reply(data)
                self.send_error(404)

            def do_POST(self):
                if not self.allowed() or self.headers.get('Origin') != origin:
                    return self.send_error(404)
                route = self.path[len(prefix):]
                size = int(self.headers.get('Content-Length', '0'))
                if route == 'error' and 0 < size <= 4096:
                    reason = self.rfile.read(size).decode('utf-8', 'replace').replace(prefix, '/')
                    owner.frames.put(RuntimeError(reason))
                elif route == 'frame/' + str(owner.seq) and 0 < size <= 16 * 1024 * 1024:
                    owner.frames.put(self.rfile.read(size))
                else:
                    return self.send_error(400)
                self.reply(b'ok', 'text/plain')

        self.tmp = tempfile.TemporaryDirectory(prefix='arc-live-', ignore_cleanup_errors=True)
        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Bridge)
        addr = '127.0.0.1:' + str(self.server.server_port)
        origin = 'http://' + addr
        threading.Thread(target=self.server.serve_forever, args=(.08,), daemon=True).start()
        flags = chrome_flags(self.tmp.name, use_gpu=self.use_gpu)
        try:
            self.proc = subprocess.Popen([binary, *flags, origin + prefix], stdin=subprocess.DEVNULL,
                                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                         env=chrome_env(use_gpu=self.use_gpu))
        except BaseException:
            self.close()
            raise
        atexit.register(self.close)

    def invalidate_cache(self):
        self.previous = None

    def draw(self, sim, poses, cameras):
        # Allow repeat reads only with identical poses, camera parameters and
        # visual state in the same active episode.
        state = encode(dict(sim=sim, poses=poses, cameras=cameras))
        if self.previous is not None and state == self.previous[0]:
            return self.previous[1]
        if self.use_gpu:
            with _GPU_LOCK:
                return self._draw_locked(state, cameras)
        return self._draw_locked(state, cameras)

    def _draw_locked(self, state, cameras):
        self.seq += 1
        self.pending.put(b'{"seq":' + str(self.seq).encode() + b',' + state[1:])
        deadline = time.monotonic() + 90
        while time.monotonic() < deadline:
            if self.proc.poll() is not None:
                raise RuntimeError('Chrome exited. Check ARC_CHROME and the browser sandbox.')
            try:
                data = self.frames.get(timeout=.25)
            except queue.Empty:
                continue
            if isinstance(data, Exception):
                raise data
            if len(data) != sum(c['width']*c['height']*4 for c in cameras):
                raise RuntimeError('Truncated camera frame')
            self.previous = (state, data)
            return data
        raise RuntimeError('Live renderer timed out. Check Chrome WebGL2 support.')

    def close(self):
        if self.stopped.is_set():
            return
        self.stopped.set()
        atexit.unregister(self.close)
        self.pending.put(None)
        if self.proc and self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=4)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait()
        self.server.shutdown()
        self.server.server_close()
        self.tmp.cleanup()


def close_renderer(s):
    renderer = getattr(s, '_arc_live', None)
    if renderer is not None:
        s._arc_live = None
        renderer.close()


def _draw_with_fallback(s, task_id, sim, poses, cams):
    mode = chrome_gl_mode()
    if getattr(s, '_arc_live', None) is None:
        s._arc_live = Renderer(task_id, robot_create(s), use_gpu=(mode != 'swiftshader'))
    if s._arc_live.task != task_id:
        raise RuntimeError('Unexpected task change')
    try:
        return s._arc_live.draw(sim, poses, cams)
    except Exception:
        if mode != 'auto' or not s._arc_live.use_gpu:
            raise
        # One clean GPU retry in case of transient WebGL context loss, then SwiftShader fallback.
        close_renderer(s)
        try:
            s._arc_live = Renderer(task_id, robot_create(s), use_gpu=True)
            return s._arc_live.draw(sim, poses, cams)
        except Exception:
            close_renderer(s)
            s._arc_live = Renderer(task_id, robot_create(s), use_gpu=False)
            return s._arc_live.draw(sim, poses, cams)


def render_batch(s, task_id, camera_ids, width=320, height=240, look_pitch=0.):
    keys = tuple(camera_ids)
    rig = s.robot.cameras
    cams = []
    for key in keys:
        spec = rig.specs[key]
        projection = spec['projection']
        aspect = projection['aspect']
        w, h = min(width, round(height*aspect)), min(height, round(width/aspect))
        cams.append(dict(width=w, height=h, projection=projection,
                         pose=rig.pose(key, look_pitch)['pose'], hidden=spec.get('hiddenMeshes', [])))
    state = s.state()
    sim = {k: state[k] for k in VISIBLE if k in state}
    try:
        data = _draw_with_fallback(s, task_id, sim, robot_pose(s), cams)
        frames = {}
        cursor = 0
        for key, camera in zip(keys, cams):
            w, h = camera['width'], camera['height']
            x, y = (width-w)//2, (height-h)//2
            img = np.zeros((height, width, 3), dtype=np.uint8)
            img[y:y+h,x:x+w] = np.frombuffer(data, np.uint8, w*h*4, cursor).reshape(h,w,4)[::-1,:,:3]
            cursor += w*h*4
            frames[key] = img
        return frames
    except BaseException:
        close_renderer(s)
        raise
