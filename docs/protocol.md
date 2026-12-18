# Observations and actions

[![中文](assets/zh-CN.svg)](protocol.zh-CN.md)

[Connect your model](policy-integration.md) · [RUA interface](rua.md) · [Read results](results.md)

Choose one simulated robot per run. The `--track` value determines the cameras, controls and maximum actions per policy call. The ports below are defaults for manually started runtimes.

| Control | Robot | `--track` | Actions per call | Port |
|---|---|---|---:|---:|
| High-Level | Unitree G1 | `g1-f` | 1–5 | 4460 |
| Native | AlohaMini2 | `mini2-sdk` | 1–64 | 4460 |
| Native | Quanta X1 Pro/G | `quanta-x1` | 1–64 | 4461 |

Local testing uses seed 42 for levels L1–L4 of RF02, RF04, RF06, RF08, RF10 and RF12. Each task runs once with `standard` and once with `abstract` instructions, for 48 episodes. An official evaluation runs 96 fresh episodes across all 12 scenes.

## Policy input

`act(observation)` receives a dictionary. Use only the supplied instruction and observations. Reset between episodes and keep the Standard text out of Abstract trials.

| Field | Contents |
|---|---|
| `track`, `instruction` | Robot interface and selected English instruction |
| `images[name]["png_b64"]` | Base64-encoded RGB PNG, 320 × 240 |
| `time`, `status`, `limits`, `feedback` | Clocks, status, limits and action feedback. Fields vary by robot. |
| `hud` | Unitree G1 display data such as energy and interaction count |
| `proprioception` | Native joint positions, joint velocities and base velocity |
| `action_schema` | Quanta joint names, units and ranges |

Read cameras by name, regardless of dictionary order.

- **Unitree G1** — `d435-color`, a letterboxed 16:9 view.
- **AlohaMini2** — `forward`, `chest`, `rear`, `wrist_left`, `wrist_right`.
- **Quanta X1 Pro/G** — `head`, `chassis`, `chest`, `upper_left`, `upper_right`, `wrist_left`, `wrist_right`.

## High-Level · Unitree G1

Return a list of 1–5 actions such as `[{"type":"turn","deg":15},{"type":"interact"}]`. Check the next observation to see what happened.

| One action | Accepted values |
|---|---|
| `{"type":"move","dir":"forward","m":0.2}` | `forward`, `back`, `left` or `right`, distance 0.05–2 m |
| `{"type":"turn","deg":15}` | Either sign, 5°, 10°, 15°, 30°, 45°, 90° or 180° |
| `{"type":"look","deg":15}` | Pitch ±15° |
| `{"type":"interact"}` | Contextual F interaction |
| `{"type":"wait","s":1}` | Wait 1–15 s |

## Native · AlohaMini2 and Quanta X1 Pro/G

Each dictionary commands one 20 ms simulation step. A full 64-step list spans 1.28 s and can end early on termination. Base velocity uses robot coordinates with `x` forward in m/s and `yaw` in rad/s. Request a stop with zero velocities and check measured motion afterward.

### AlohaMini2

```json
[{"base_velocity":{"x":0.1,"y":0,"yaw":0},"gripper_positions":{"left":0.5}}]
```

- `base_velocity` uses positive `y` for left. Limit planar speed to 0.5 m/s and yaw magnitude to 1 rad/s.
- `joint_positions` accepts names from `proprioception["joint_positions"]`. Set target angles from −3.14 to 3.14 radians, for example `{"left_wrist_roll":0.1}`.
- `lift_position` sets a lift target of 0–0.6 m.
- `gripper_positions` sets `left` or `right` from 0 (open) to 1 (closed).

### Quanta X1 Pro/G

```json
[{"base_velocity":{"x":0.1,"yaw":0},"joint_positions":{"head_yaw_joint":0.1}}]
```

- `base_velocity` controls a differential base with no sideways motion. Use `x` within ±0.3 m/s and `yaw` within ±0.6 rad/s.
- `joint_positions` controls the arms, head, grippers and lift. Read each joint’s `unit` and `range` from `observation["action_schema"]["joint_positions"]["joints"]`. Quanta gripper targets are in radians.

## Call budget

`--max-calls` caps policy calls per episode and defaults to 150. Each call returns one list. With full 64-step lists, reaching Quanta’s 60,000-tick environment limit takes at least 938 calls. A client cutoff before termination leaves the attempt incomplete.
