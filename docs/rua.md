# RUA simulation interface (`/rua/v1`)

[![中文](assets/zh-CN.svg)](rua.zh-CN.md)

[Observations and actions](protocol.md) · [Connect your model](policy-integration.md) · [Robot cameras](../runtime/renderer/README.md)

The `/rua/v1` protocol extends the native evaluation gateway for **Robot-Use Agent (RUA)** development and evaluation. It uses the same Three.js r180 (`arc-live-20261217`) camera visuals as formal evaluation while adding leak-free REP-103 proprioception, camera calibration, analytical-Jacobian IK/FK, interruptible sensor-driven primitives, asynchronous preemption, real-time pacing, fast in-process reset, and deterministic snapshot/restore.

> Official leaderboard entries continue to require a reviewed 96-episode run. See [Submissions](submissions.md).

## Rendering and sensors

- **Evaluation RGB (`render_mode="arc_live"`, default)**: All RGB observations are rendered by Three.js r180 (`arc-live-20261217`) via sandboxed headless Chrome GPU ANGLE-EGL (`--use-gl=angle --use-angle=gl-egl`) with automatic CPU SwiftShader fallback. No X11 or Xvfb display server is required. Pure MuJoCo grey-box RGB is intentionally rejected for evaluation so visual semantics (textures, shelf numbers, colors, effects) remain identical to formal evaluation.
- **Opt-in metric depth (`include_depth=False` by default)**: Standard evaluation sends RGB only. Passing `include_depth=True` or calling `POST /deproject` lazily enables pixel-aligned 16-bit millimeter depth PNGs (`0 = invalid`, `depth_scale_m = 0.001`) paired with exact pinhole intrinsics `K` and robot-base extrinsics `T_base_cam_cv`.
- **Leak-free REP-103 proprioception**: All robot tracks (`quanta-x1`, `mini2-sdk`, `g1-sdk`) normalize coordinates to the right-handed REP-103 robot base frame (`+X` forward, `+Y` left, `+Z` up) with episode-relative odometry, joint tracking errors, actuator effort ratios, 6D end-effector poses, unified grippers (`0 = closed`, `1 = open`), and robot-local jaw contact forces (`in_contact`, `both_jaws_contact`, `normal_force_n`, `tangential_force_n`). Global world coordinates and object IDs are never exposed.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/rua/v1/health` | Service status, renderer backend, supported tracks and pacing modes |
| `GET` | `/rua/v1/catalog` | Available tasks, conditions, robot limits, and primitives |
| `POST` | `/rua/v1/episodes` | Create an episode (`include_depth=False`, `render_mode="arc_live"`, `pacing_mode`) |
| `GET` | `/rua/v1/episodes/{id}/observation` | Poll camera images and/or low-latency proprioception (`include_images=false`) |
| `GET` | `/rua/v1/episodes/{id}/stream` | Server-Sent Events (SSE) telemetry stream during execution |
| `POST` | `/rua/v1/episodes/{id}/actions` | Execute low-level action chunk or sensor-driven primitive synchronously |
| `POST` | `/rua/v1/episodes/{id}/actions/async` | Submit non-blocking chunk or primitive (`preempt=true` cancels active work) |
| `DELETE` | `/rua/v1/episodes/{id}/actions/{chunk_id}` | Cancel an active async chunk and hold current pose |
| `POST` | `/rua/v1/episodes/{id}/ik` | Analytical-Jacobian bounded DLS 6D/3D IK in `robot_base_rep103` |
| `POST` | `/rua/v1/episodes/{id}/fk` | Forward kinematics for arbitrary joint targets |
| `POST` | `/rua/v1/episodes/{id}/deproject` | Sensor-only 2D pixel / bbox to 3D point in `robot_base_rep103` |
| `POST` | `/rua/v1/episodes/{id}/reset` | Fast in-process reset (warm renderer reuse, new seed or condition) |
| `POST` | `/rua/v1/episodes/{id}/snapshot` | Capture deterministic physics + judge state |
| `POST` | `/rua/v1/episodes/{id}/restore` | Restore a saved snapshot for counterfactual branching |
| `POST` | `/rua/v1/episodes/{id}/close` | Close episode and return final evaluation metrics |

## Python SDK (`RUAClient`)

```python
from arc_agi3d import RUAClient

client = RUAClient("http://127.0.0.1:4470")
with client.create(track="quanta-x1", task_id="RF02-L1", seed=42) as ep:
    # Default observation uses Three.js arc-live-20261217 RGB only
    rgb_png = ep.rgb_png_bytes("head")

    # Move base with closed-loop odometry primitive
    obs = ep.act(primitive={"primitive": "move_base", "dx": 0.5, "timeout_s": 8.0})

    # Opt in to metric depth + 3D deprojection into robot_base_rep103
    pt = ep.deproject("head", pixels=[[160, 120]])["points"][0]
    if pt["valid"]:
        ik = ep.solve_ik("right", position=pt["point_in_base"], use_lift=True)
        ep.act(
            primitive={
                "primitive": "move_ee",
                "arm": "right",
                "position": pt["point_in_base"],
                "use_lift": True,
                "stop_on_contact_n": 1.0,
            }
        )
```

## Primitives and pacing modes

- **Primitives**: `move_base` (`dx`, `dy`, `dyaw`, `timeout_s`), `stop_base`, `move_ee` (`arm`, `position`, optional `quat_xyzw`, `use_lift`, `duration_s`, `stop_on_contact_n`), `set_gripper` (`arm`, `opening` in `[0, 1]`, `stop_on_grasp`), `look` (`yaw`, `pitch`), `hold` (`duration_s`).
- **Pacing modes**: `step_locked` (default, clock pauses between policy calls), `realtime` (background 50 Hz physics advances at `realtime_scale` while the agent thinks), and `fixed_latency` (deterministic `fixed_latency_s` hold injected before each call).
