# 观测与动作 · Observations and actions

[接入模型 / Connect a policy](policy-integration.md) · [查看结果 / Read results](results.md)

每局选择一款仿真机器人。相机、控制方式和动作上限由 `--track` 决定。Choose one simulated robot per run. The track determines the cameras, controls and maximum actions per policy call.

| 控制 / Control | 机器人 / Robot | `--track` | 动作数 / Actions | 默认端口 / Port |
|---|---|---|---:|---:|
| Semantic | G1/F | `g1-f` | 1–5 | 4460 |
| Native | AlohaMini2 | `mini2-sdk` | 1–64 | 4460 |
| Native | Quanta X1 Pro/G | `quanta-x1` | 1–64 | 4461 |

公开自测使用种子 42，包含 RF02、RF04、RF06、RF08、RF10、RF12 的 L1–L4。每关分别给出普通指令（`standard`）和抽象指令（`abstract`），共 48 局。官方另跑全部 12 个场景的 96 局。

Local testing uses seed 42 for levels L1–L4 of RF02, RF04, RF06, RF08, RF10 and RF12. Each task runs once with `standard` and once with `abstract` instructions, for 48 episodes. An official evaluation runs 96 fresh episodes across all 12 scenes.

## 策略输入 · Policy input

`act(observation)` 收到一个字典。每次只用当前指令和接口提供的观测。每局独立重置，抽象指令局不得额外读取普通指令。Each call receives one dictionary. Use only the supplied instruction and observations. Reset between episodes and keep the Standard text out of Abstract trials.

| 字段 / Field | 内容 / Contents |
|---|---|
| `track`, `instruction` | 当前机器人接口、选中的英文指令 / Robot interface and selected English instruction |
| `images[name]["png_b64"]` | Base64 编码的 320 × 240 RGB PNG / Base64-encoded RGB PNG, 320 × 240 |
| `time`, `status`, `limits`, `feedback` | 仿真时钟、状态、限制和动作反馈，具体字段因机器人而异 / Clocks, status, limits and feedback vary by robot |
| `hud` | G1/F 可见信息，如能量与交互次数 / G1/F display data such as energy and interaction count |
| `proprioception` | 两款 Native 机器人的本体状态，含关节位置、速度和底盘速度 / Native joint positions, joint velocities and base velocity |
| `action_schema` | Quanta 关节名称、单位与限位 / Quanta joint names, units and ranges |

相机按名称读取，顺序不固定。Use camera names, regardless of dictionary order.

- G1/F — `d435-color`，16∶9 画面上下有黑边 / letterboxed 16:9 view.
- AlohaMini2 — `forward`, `chest`, `rear`, `wrist_left`, `wrist_right`.
- Quanta X1 Pro/G — `head`, `chassis`, `chest`, `upper_left`, `upper_right`, `wrist_left`, `wrist_right`.

## Semantic · G1/F

返回 1–5 个动作组成的列表，例如 `[{"type":"turn","deg":15},{"type":"interact"}]`。Return a list of 1–5 actions. Check the next observation to see what actually happened.

| 单个动作 / One action | 可用参数 / Accepted values |
|---|---|
| `{"type":"move","dir":"forward","m":0.2}` | `forward`, `back`, `left`, `right`，距离 / distance 0.05–2 m |
| `{"type":"turn","deg":15}` | 正负均可 / either sign, 5°, 10°, 15°, 30°, 45°, 90°, 180° |
| `{"type":"look","deg":15}` | 俯仰 / pitch ±15° |
| `{"type":"interact"}` | 当前情境的 F 交互 / contextual F interaction |
| `{"type":"wait","s":1}` | 等待 / wait 1–15 s |

## Native · AlohaMini2 与 Quanta X1 Pro/G

每个字典控制一个 20 ms 仿真步。一次最多 64 步，即 1.28 秒。中途终局会提前停止。底盘速度用机器人坐标表示，`x` 向前，`yaw` 单位为 rad/s。需要停车时显式发送零速度，再检查实测速度。

Each dictionary commands one 20 ms simulation step. A full 64-step list spans 1.28 s and can end early on termination. Base velocity uses robot coordinates with `x` forward in m/s and `yaw` in rad/s. Request a stop with zero velocities and check measured motion afterward.

### AlohaMini2

```json
[{"base_velocity":{"x":0.1,"y":0,"yaw":0},"gripper_positions":{"left":0.5}}]
```

- `base_velocity`　`y` 向左，合成平移速度 ≤ 0.5 m/s，转速绝对值 ≤ 1 rad/s。Positive `y` goes left. Limit planar speed to 0.5 m/s and yaw magnitude to 1 rad/s.
- `joint_positions`　从 `proprioception["joint_positions"]` 读取关节名，按名称指定 −3.14 到 3.14 弧度的目标角度，如 `{"left_wrist_roll":0.1}`。Use the observed joint names and target angles in radians, from −3.14 to 3.14.
- `lift_position`　升降目标 / lift target 0–0.6 m.
- `gripper_positions`　`left` 或 / or `right`，0 张开 / open，1 闭合 / closed.

### Quanta X1 Pro/G

```json
[{"base_velocity":{"x":0.1,"yaw":0},"joint_positions":{"head_yaw_joint":0.1}}]
```

- `base_velocity`　差速底盘没有侧向速度。前后速度绝对值 ≤ 0.3 m/s，转速绝对值 ≤ 0.6 rad/s。The differential base has no sideways motion. Use `x` within ±0.3 m/s and `yaw` within ±0.6 rad/s.
- `joint_positions`　手臂、头部、夹爪和升降均按关节名控制。夹爪目标单位为弧度。查阅 `observation["action_schema"]["joint_positions"]["joints"]` 中的 `unit` 和 `range`。Use named joints for the arms, head, grippers and lift. Read each joint's unit and range from the schema. Quanta gripper targets are in radians.

## 预算 · Budgets

`--max-calls` 限制每局调用策略的次数，默认 150 次。一次调用只返回一个动作列表。若 Quanta 每次都执行 64 步，至少调用 938 次才能达到 60,000 步的环境时限。用完调用预算仍未终局会记录为未完成。

`--max-calls` caps policy calls per episode and defaults to 150. Each call returns one list. With full 64-step lists, reaching Quanta's 60,000-tick environment limit takes at least 938 calls. A client cutoff before termination leaves the attempt incomplete.
