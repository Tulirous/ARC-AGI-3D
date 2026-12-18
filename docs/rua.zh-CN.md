# RUA 仿真接口（`/rua/v1`）

[![English](assets/en.svg)](rua.md)

[观测与动作](protocol.zh-CN.md) · [接入模型](policy-integration.zh-CN.md) · [机器人相机](../runtime/renderer/README.zh-CN.md)

`/rua/v1` 协议在原生控制网关的基础上扩展了面向 **Robot-Use Agent（RUA）** 开发与评测的能力。它沿用正式评测的 Three.js r180（`arc-live-20261217`）渲染画面，并补充了无特权泄漏的 REP-103 本体感知、相机标定、解析雅可比 IK/FK、可中断传感器原语、异步抢占、实时/固定延迟推进、进程内快速重置以及确定性快照与回滚。

> 官方榜单仍需提交申请并通过 96 局全量复核。见[申请流程与计分](submissions.zh-CN.md)。

## 渲染与传感器

- **正式评测 RGB（`render_mode="arc_live"`，默认）**：所有 RGB 观测均由 Three.js r180（`arc-live-20261217`）通过无头沙箱 Chrome GPU ANGLE-EGL（`--use-gl=angle --use-angle=gl-egl`）渲染，无 GPU 或上下文丢失时自动回退至 CPU SwiftShader，无需 X11 或 Xvfb 显示服务。为避免评测视觉语义失真，接口已禁用纯 MuJoCo 灰模 RGB。
- **按需启用深度（默认 `include_depth=False`）**：常规测评仅返回 RGB 画面。仅在显式传入 `include_depth=True` 或调用 `POST /deproject` 时，才会按需懒加载 MuJoCo 4.1.0 EGL 输出像素对齐的 16 位毫米深度 PNG（`0 = 无效`，`depth_scale_m = 0.001`），并附带精确内参矩阵 `K` 与机器人基座外参 `T_base_cam_cv`。
- **无泄漏 REP-103 本体感知**：三款机器人（`quanta-x1`、`mini2-sdk`、`g1-sdk`）统一对齐到右手系 REP-103 基座坐标系（`+X` 前、`+Y` 左、`+Z` 上），提供回合相对里程计、关节跟踪误差、执行器力矩占比、6D 末端位姿、统一夹爪开合（`0 = 闭合`，`1 = 张开`）及机器人局部夹爪接触力（`in_contact`、`both_jaws_contact`、`normal_force_n`、`tangential_force_n`），不暴露全局世界坐标或物体真值 ID。

## 接口列表

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/rua/v1/health` | 服务状态、渲染后端、支持的赛道与时钟推进模式 |
| `GET` | `/rua/v1/catalog` | 可用关卡、指令条件、机器人限位与原语列表 |
| `POST` | `/rua/v1/episodes` | 创建回合（默认 `include_depth=False`、`render_mode="arc_live"`） |
| `GET` | `/rua/v1/episodes/{id}/observation` | 获取图像与/或低延迟本体感知（`include_images=false`） |
| `GET` | `/rua/v1/episodes/{id}/stream` | 执行过程中的 Server-Sent Events（SSE）实时遥测流 |
| `POST` | `/rua/v1/episodes/{id}/actions` | 同步执行底层动作序列或传感器驱动原语 |
| `POST` | `/rua/v1/episodes/{id}/actions/async` | 异步提交动作或原语（`preempt=true` 可原子抢占当前任务） |
| `DELETE` | `/rua/v1/episodes/{id}/actions/{chunk_id}` | 取消执行中的异步任务并保持当前位姿 |
| `POST` | `/rua/v1/episodes/{id}/ik` | `robot_base_rep103` 坐标系下的解析雅可比阻尼最小二乘 6D/3D IK |
| `POST` | `/rua/v1/episodes/{id}/fk` | 任意关节目标的前向运动学查询 |
| `POST` | `/rua/v1/episodes/{id}/deproject` | 仅基于传感器的 2D 像素/边框到基座 3D 反投影 |
| `POST` | `/rua/v1/episodes/{id}/reset` | 进程内快速重置（复用热渲染器，可切换种子与指令条件） |
| `POST` | `/rua/v1/episodes/{id}/snapshot` | 保存确定性物理与裁判状态快照 |
| `POST` | `/rua/v1/episodes/{id}/restore` | 恢复历史快照，支持反事实分支搜索 |
| `POST` | `/rua/v1/episodes/{id}/close` | 关闭回合并返回评测指标 |

## Python SDK（`RUAClient`）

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

## 控制原语与时钟模式

- **原语**：`move_base`（`dx`、`dy`、`dyaw`、`timeout_s`）、`stop_base`、`move_ee`（`arm`、`position`、可选 `quat_xyzw`、`use_lift`、`duration_s`、`stop_on_contact_n`）、`set_gripper`（`arm`、`opening` 取值 `[0, 1]`、`stop_on_grasp`）、`look`（`yaw`、`pitch`）、`hold`（`duration_s`）。
- **时钟推进模式**：`step_locked`（默认，调用间隙仿真暂停）、`realtime`（智能体推理期间后台以 `realtime_scale` 倍速按 50 Hz 持续推进物理）、`fixed_latency`（每次调用前注入确定性的 `fixed_latency_s` 推理延迟）。
