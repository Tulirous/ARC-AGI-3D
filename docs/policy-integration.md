# Integrating a policy

ARC owns environment execution, time, observations and judging. Your policy consumes the permitted observation and returns actions. The browser is an optional viewer; neither it nor model inference advances the candidate runtime's physics or task clock. Actions advance the backend. This new headless runtime still needs the release checks in [release status](release-status.md); the historical paper renderer and timing equivalence are not certified.

## In-process Python policy

For either track, `--policy module:factory` loads a zero-argument factory. Its object implements `reset()` and `act(observation)`. The evaluator resets it for each fresh episode and calls `act` with the selected track's observation. Return a list of actions matching that track. See [the idle example](../examples/idle_policy.py) and [the protocol](protocol.md).

Model inference runs outside the runtime. Keep weights, prompts and model dependencies in your policy environment, and record exact revisions for reproduction. For a standalone command, start from a clean policy state; for a suite, do not carry task memory across independent episodes.

## XPolicyLab for Mini2

The public adapter uses the official XPolicyLab WebSocket client and server at the commit in [`xpolicylab.lock.json`](../protocols/xpolicylab.lock.json). Initialize the submodule and install it in the environment running the ARC evaluator, and in the policy environment if those are separate:

```bash
git submodule update --init XPolicyLab
python -m pip install -e . -e ./XPolicyLab
python scripts/serve_policy.py --config policy/arc_echo/deploy.json
```

The SDK's base installation remains independent of XPolicyLab. The official checkout supplies the optional NumPy, OpenCV, WebSocket and message-codec dependencies. Use `--xpl-url ws://127.0.0.1:19090` in place of `--policy` for Mini2. G1/F uses the discrete ARC policy interface; this Mini2 joint adapter does not translate G1 commands. The runnable [echo example](../policy/arc_echo/README.md) demonstrates the connection without claiming task performance.

The launcher resolves the `XPolicyLab/` submodule next to this repository's scripts, including the upstream `XPolicyLab.utils` namespace. No additional `PYTHONPATH` is needed for these commands. Keep that pinned checkout available when running the server; installing dependencies alone is not a substitute for it.

The launcher imports `Model(config)` from `model_file`, relative to `deploy.json`. Implement:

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

Record policy code SHA, model/checkpoint revision, dependency versions, preprocessing, action conversion and inference configuration. Submit these with the declared runtime digest and reports using [the submission guide](submissions.md). An XPolicyLab adapter supplies interoperability; ARC maintainers still rerun and review results before listing them.

中文：XPolicyLab 负责策略服务，ARC 负责环境与裁判。Mini2 使用两组 6+1 关节字段，夹爪是 0 开 / 1 闭；RGB 已解码。G1/F 继续使用离散动作接口。策略不能读取 viewer、隐藏任务状态或抽象条件以外的说明。接线示例不代表通关，正式成绩以维护者复跑审核为准。
