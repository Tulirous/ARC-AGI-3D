# Integrating a policy

ARC runs the environment, clocks, sensors and judge. Your policy consumes the permitted observation and returns a list of actions for the selected robot. Check the [quickstart](quickstart.md) for current Linux package availability and the [release status](release-status.md) for acceptance limits.

## In-process Python policy

For all three SDK tracks, `--policy module:factory` loads a zero-argument factory. Its object implements `reset()` and `act(observation)`. The evaluator resets it for each fresh episode and calls `act` with the selected track's observation. See the [installed idle policy](../src/arc_agi3d/idle_policy.py) and [protocol](protocol.md).

| Control level | Track | Per-call action list | Example configuration |
|---|---|---|---|
| Semantic | `g1-f` | 1–5 discrete G1/F actions with a `type` | [G1/F](../env_cfg/eval/g1-f-independent.json) |
| Native | `mini2-sdk` | 1–64 AlohaMini2 commands | [AlohaMini2](../env_cfg/eval/mini2-sdk-independent.json) |
| Native | `quanta-x1` | 1–64 Quanta X1 Pro/G commands | [Quanta X1 Pro/G](../env_cfg/eval/quanta-x1-independent.json) |

Read the robot's own action schema and units before sending commands. For example, the idle policy uses `x`, `y` and `yaw` in the Mini2 base velocity object and only `x` and `yaw` for Quanta X1. The two robots share one Native leaderboard and have distinct control contracts.

Model inference runs outside the runtime. Keep weights, prompts and model dependencies in your policy environment. Record exact revisions and clear task memory for every independent episode. A local suite has 48 episodes and the official evaluation has 96, including a fresh run of all public tasks.

## XPolicyLab for Mini2

The public adapter uses the official XPolicyLab WebSocket client and server at the commit in [`xpolicylab.lock.json`](../protocols/xpolicylab.lock.json). Initialize the submodule and install it in the environment running the ARC evaluator, and in the policy environment if those are separate.

```bash
git submodule update --init XPolicyLab
python -m pip install -e . -e ./XPolicyLab
python scripts/serve_policy.py --config policy/arc_echo/deploy.json
```

The SDK's base installation remains independent of XPolicyLab. The official checkout supplies the optional NumPy, OpenCV, WebSocket and message-codec dependencies. Use `--xpl-url ws://127.0.0.1:19090` in place of `--policy` for Mini2. Use `--policy` for G1/F and Quanta X1 Pro/G. The runnable [echo example](../policy/arc_echo/README.md) demonstrates the connection without claiming task performance.

The launcher resolves the `XPolicyLab/` submodule next to this repository's scripts, including the upstream `XPolicyLab.utils` namespace. No additional `PYTHONPATH` is needed for these commands. Keep that pinned checkout available when running the server; installing dependencies alone is not a substitute for it.

The launcher imports `Model(config)` from `model_file`, relative to `deploy.json`. Implement the four methods below.

| Method | Responsibility |
| --- | --- |
| `__init__(config)` | Load your model and inference configuration. |
| `reset()` | Clear all episode memory and cached actions. |
| `update_obs(obs)` | Accept the latest allowed observation. |
| `get_action()` | Return a list of 1–64 complete Mini2 joint actions. |

These are the single-environment methods used by ARC. The upstream policy contribution contract also covers batch methods and its own deployment files; an upstream XPolicyLab contribution should follow that contract separately. [Official contribution guide](https://github.com/XPolicyLab/XPolicyLab/blob/e17e8b0934d193374a1aa16d90c9f0c64ca46d2e/CONTRIBUTING.md).

## Observation and action contract

The `arc-mini2-joint-v1` profile is explicit because its gripper convention differs from a generic parallel-jaw width. Policies trained for other robots need a validated adapter.

| Observation field | Meaning |
| --- | --- |
| `vision[camera_name]["color"]` | Decoded RGB `uint8` array, shape H × W × 3. Enumerate camera names; do not assume a fixed count. |
| `state.left_arm_joint_state`, `state.right_arm_joint_state` | Six measured joint positions per arm, in radians. |
| `state.left_ee_joint_state`, `state.right_ee_joint_state` | One measured normalized gripper closure each: 0 open, 1 closed. |
| `state.arc_lift_position` | Optional single measured lift position, in meters. |
| `state.arc_base_velocity` | Optional measured `[x, y, yaw]` velocity in the runtime's robot frame. |
| `instruction` | The selected Standard **or** Abstract instruction. |
| `additional_info` | ARC profile, gripper unit and simulation time; no private task graph. |

Joint order is `shoulder_pan`, `shoulder_lift`, `elbow_flex`, `wrist_flex`, `wrist_yaw`, `wrist_roll`, for each side. ARC decodes PNG observations into RGB arrays before transport, and the official server preserves those arrays. Do not decode them again as bytes or swap red and blue.

Each action contains `left_arm_joint_state` and `right_arm_joint_state` (six target radians each), plus `left_ee_joint_state` and `right_ee_joint_state` (one normalized closure each). Optional `arc_base_velocity` holds `[x, y, yaw]` in m/s, m/s and rad/s; its planar speed is at most 0.5 m/s and yaw magnitude at most 1 rad/s. Omission sends zero base velocity. Optional `arc_lift_position` contains one target in [0, 0.6] meters. The runtime also enforces robot joint limits. Unknown action fields and invalid chunks are rejected before execution.

The adapter does not send `extra_info.detailed_instruction`: Abstract conditions must not receive the Standard text through a second field. Scene state, object poses used for judging, private events and task internals are outside the policy observation. Viewer credentials and images are not a second policy input.

## Process lifecycle and reproducibility

The pinned official policy server serves one evaluation identity per process. Restart it between separate `run` or `suite` commands. A single suite retains one client connection, sets a new trial identity and resets the policy for every independent episode. The example's loopback binding is suitable for local use; remote policy serving needs your own access-controlled deployment. It is not a public unauthenticated hosting service. [Official PolicyServer implementation](https://github.com/XPolicyLab/XPolicyLab/blob/e17e8b0934d193374a1aa16d90c9f0c64ca46d2e/client_server/ws/model_server.py).

Record policy code SHA, model/checkpoint revision, dependency versions, preprocessing, action conversion and inference configuration. Follow the [submission guide](submissions.md) to register a request. If you include a local report, identify the corresponding runtime and digest. Only reviewed official runs qualify for listing.

## 中文要点

三种 SDK 参数均可通过 `--policy` 接入 Python 策略。G1/F 使用离散动作，AlohaMini2 和 Quanta X1 Pro/G 使用各自的原生动作协议。XPolicyLab 适配器仅适用于 AlohaMini2，双臂各有 6 个关节值和 1 个归一化夹爪值，0 表示张开，1 表示闭合。RGB 已解码。策略只接收当前协议允许的观测，每局清空历史。官方重测全部 96 局，本地 48 局自测可选。
