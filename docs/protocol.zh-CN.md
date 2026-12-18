# 观测与动作

[![English](assets/en.svg)](protocol.md)

[接入模型](policy-integration.zh-CN.md) · [RUA 接口](rua.zh-CN.md) · [查看结果](results.zh-CN.md)

每次评测选择一款仿真机器人。相机、控制方式和每次调用的动作上限由 `--track` 决定。下表列出手动启动运行包时的默认端口。

| 控制层级 | 机器人 | `--track` | 每次调用的动作数 | 默认端口 |
|---|---|---|---:|---:|
| 高层控制 | Unitree G1 | `g1-f` | 1–5 | 4460 |
| 原生控制 | AlohaMini2 | `mini2-sdk` | 1–64 | 4460 |
| 原生控制 | Quanta X1 Pro/G | `quanta-x1` | 1–64 | 4461 |

公开自测使用种子 42，包含 RF02、RF04、RF06、RF08、RF10、RF12 的 L1–L4。每关分别给出普通指令（`standard`）和抽象指令（`abstract`），共 48 局。官方从头运行全部 12 个场景，共 96 局。

## 策略输入

`act(observation)` 收到一个字典。每次只使用当前指令和接口提供的观测。每局独立重置，抽象指令局不得额外读取普通指令。

| 字段 | 内容 |
|---|---|
| `track`、`instruction` | 当前机器人接口、选中的英文指令 |
| `images[name]["png_b64"]` | Base64 编码的 320 × 240 RGB PNG |
| `time`、`status`、`limits`、`feedback` | 仿真时钟、状态、限制和动作反馈，具体字段因机器人而异 |
| `hud` | Unitree G1 画面可见信息，如能量与交互次数 |
| `proprioception` | 两款原生控制机器人的本体状态，含关节位置、关节速度和底盘速度 |
| `action_schema` | Quanta 关节名称、单位与限位 |

按相机名读取图像，字典顺序不固定。

- **Unitree G1**　`d435-color`，16∶9 画面上下有黑边。
- **AlohaMini2**　`forward`、`chest`、`rear`、`wrist_left`、`wrist_right`。
- **Quanta X1 Pro/G**　`head`、`chassis`、`chest`、`upper_left`、`upper_right`、`wrist_left`、`wrist_right`。

## 高层控制 · Unitree G1

返回含 1–5 个动作的列表，例如 `[{"type":"turn","deg":15},{"type":"interact"}]`。从下一次观测确认实际执行效果。

| 单个动作 | 可用参数 |
|---|---|
| `{"type":"move","dir":"forward","m":0.2}` | 方向为 `forward`、`back`、`left` 或 `right`，距离 0.05–2 米 |
| `{"type":"turn","deg":15}` | 5°、10°、15°、30°、45°、90°、180°，正负均可 |
| `{"type":"look","deg":15}` | 俯仰 ±15° |
| `{"type":"interact"}` | 触发当前情境的 F 交互 |
| `{"type":"wait","s":1}` | 等待 1–15 秒 |

## 原生控制 · AlohaMini2 与 Quanta X1 Pro/G

每个字典控制一个 20 毫秒的仿真步。一次最多 64 步，即 1.28 秒。中途终局会提前停止。底盘速度用机器人坐标表示，`x` 向前，单位为米/秒，`yaw` 单位为弧度/秒。需要停车时显式发送零速度，再检查实测速度。

### AlohaMini2

```json
[{"base_velocity":{"x":0.1,"y":0,"yaw":0},"gripper_positions":{"left":0.5}}]
```

- `base_velocity` 的 `y` 正向为左，合成平移速度上限为 0.5 米/秒，转速绝对值上限为 1 弧度/秒。
- `joint_positions` 使用 `proprioception["joint_positions"]` 中的关节名。目标角度为 −3.14 至 3.14 弧度，例如 `{"left_wrist_roll":0.1}`。
- `lift_position` 指定升降目标，范围为 0–0.6 米。
- `gripper_positions` 使用 `left` 或 `right`，取值从 0（张开）到 1（闭合）。

### Quanta X1 Pro/G

```json
[{"base_velocity":{"x":0.1,"yaw":0},"joint_positions":{"head_yaw_joint":0.1}}]
```

- `base_velocity` 控制差速底盘，没有侧向速度。`x` 范围为 ±0.3 米/秒，`yaw` 范围为 ±0.6 弧度/秒。
- `joint_positions` 按关节名控制手臂、头部、夹爪和升降。逐项查阅 `observation["action_schema"]["joint_positions"]["joints"]` 中的 `unit` 和 `range`。夹爪目标单位为弧度。

## 调用预算

`--max-calls` 限制每局调用策略的次数，默认 150 次。一次调用返回一个动作列表。若 Quanta 每次都执行 64 步，至少调用 938 次才能达到 60,000 步的环境时限。用完调用预算仍未终局会记录为未完成。
