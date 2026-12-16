# ARC-AGI-3D

**在三维仿真环境中评测从抽象目标到任务执行的能力**

[项目主页](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) · [English](README.md) · [快速开始](docs/quickstart.md) · [评测协议](docs/protocol.md) · [正式提交](docs/submissions.md) · [发布状态](docs/release-status.md)

ARC-AGI-3D 研究智能体如何理解目标、观察环境、操作物体并完成多步骤任务。基准包含 12 个场景 × 4 个难度，共 48 个任务配置；配合 Standard / Abstract 两种描述条件，共 96 个独立条件任务。

此仓库提供公开 Python 客户端、评测工具、策略示例、XPolicyLab 适配器及项目主页。关卡实现源码不在公开仓库中，环境将以独立的固定版本运行包分发。

> **当前公开发布范围（2026-12-11）：优先公开项目主页与论文，完整评测代码与运行包后续开放。** 中英双语[项目主页](https://tulirous.github.io/ARC-AGI-3D/?lang=zh)已上线，论文正结合 **ARC-AGI-3D v2** 真实物理仿真与全本体连续控制更新并准备提交 arXiv。完整闭源评测运行包、48 任务全流程合法动作通关认证及官方排行榜提交将在后续版本开放。请先查看[发布状态](docs/release-status.md)。

## ARC-AGI-3D v2 真实物理与两条独立赛道

ARC-AGI-3D v2 已将全部 12 场景 × 4 难度（48 个配置）升级至 **MuJoCo 4.1.0**，具备真实刚体动力学与 RF03 的 **IPC 柔体布料**，通过 50 Hz 原生连续控制与动作块 API 支持五类移动操作本体（Unitree G1+Dex3、AlohaMini2、Quanta X1 Pro/G、Quanta X2 Lite/Pro）的全自由度操控。全部 48 关已通过物理实体属性与静置稳态核查，端到端全任务可行性认证仍在进行中。论文主实验成绩严格绑定冻结版 `g1-f` 高层协议，不与连续控制赛道混排。

| 赛道 | 接口 | 结果口径 |
|---|---|---|
| `g1-f` | 原有 EVAL / legacy F 动作协议 | 固定到论文环境与实验协议。 |
| `mini2-sdk` | 机器人 SDK 与 XPolicyLab | 单独的机器人控制赛道，不与 G1/F 分数混排。 |

MuJoCo 执行物理仿真并生成 RGB 观测，浏览器显示缓存画面。XPolicyLab 提供策略接入，ARC 负责环境执行、任务规则、观测边界与评分。

发行架构将关卡生成、物理、任务计时、事件、评分与 RGB 传感器放在后端，浏览器只作可选查看器。开发候选已实现此运行路径，完整任务与发行验收仍待完成；历史 G1/Puppeteer 路径保留作论文协议对照。

## 在浏览器中预览场景

在仓库根目录运行 `py -3 -m http.server 8000 --bind 127.0.0.1 --directory site`，打开[本地三维预览](http://127.0.0.1:8000/?lang=zh#explore)，点击“探索三维场景”。左上角菜单可以切换场景和画质。浏览器只加载所选的静态模型。原有“开始试玩”仍会打开远程仿真页面。详见[渲染和资源预算](docs/browser-rendering.md)。

## 安装 SDK

需要 Python 3.10 或更新版本。在仓库目录运行：

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
arc-eval doctor
arc-eval matrix --track g1-f --paper-transfer
```

`matrix` 仅生成计划，不执行任务。G1 论文完整计划包含 144 个执行阶段、120 个计分单元；24 个迁移源 L2 不重复计入总体成绩。该命令尚不代表完整 H0 迁移执行器已实现。

依赖环境运行包的单任务命令见[快速开始](docs/quickstart.md)。`idle_policy` 只用于检查接线，不是能通关的基线策略。

## 从本地自测到官方成绩

1. 使用正式运行包在本地开发与测试策略。
2. 保留准确的代码、模型版本、配置及完整回合报告。
3. 提交可复现的推理材料，申请评测。
4. 维护者在官方固定环境中复跑并审核后发布成绩。

本地上传分数不会自动成为官方成绩。模型与 harness 必须可供官方执行；API 密钥与私有下载凭据不进入 Git 或公开 issue。

首版运行环境目标为 Linux x86_64 + Docker。客户端可与仿真分开安装。硬件要求随通过验收的镜像发布。

## 论文与分发

最终论文和 arXiv 上传由作者单独准备，确认后接入论文链接与引用信息；不会从 GitHub 账号推断作者名单。SDK 与环境的分发边界不同，下载的运行包与依赖需要保留其第三方许可。详情见[分发说明](docs/distribution.md)。
