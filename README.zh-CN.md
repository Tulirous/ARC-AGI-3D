# ARC-AGI-3D

**在三维仿真环境中评测从抽象目标到任务执行的能力**

[项目主页](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) · [English](README.md) · [快速开始](docs/quickstart.md) · [评测协议](docs/protocol.md) · [正式提交](docs/submissions.md) · [发布状态](docs/release-status.md)

ARC-AGI-3D 研究智能体如何理解目标、观察环境、操作物体并完成多步骤任务。基准包含 12 个场景 × 4 个难度，共 48 个任务配置；配合 Standard / Abstract 两种描述条件，共 96 个独立条件任务。

此仓库提供公开 Python 客户端、评测工具、策略示例、XPolicyLab 适配器及项目主页。关卡实现源码不在公开仓库中，环境将以独立的固定版本运行包分发。

> **测评版本仍在发布准备阶段。** 中英项目主页已公开，SDK 仍为候选版本。完整闭源运行包、干净机器安装验收及 Mini2 全部 48 个任务通关验收尚未获得认证。当前仓库没有正式运行包下载、arXiv 编号或官方排行榜成绩。请先查看[发布状态](docs/release-status.md)。

## 两条独立赛道

| 赛道 | 接口 | 结果口径 |
|---|---|---|
| `g1-f` | 原有 EVAL / legacy F 动作协议 | 固定到论文环境与实验协议。 |
| `mini2-sdk` | 机器人 SDK 与 XPolicyLab | 单独的机器人控制赛道，不与 G1/F 分数混排。 |

MuJoCo 执行物理仿真并生成 RGB 观测，浏览器显示缓存画面。XPolicyLab 提供策略接入，ARC 负责环境执行、任务规则、观测边界与评分。

发行架构将关卡生成、物理、任务计时、事件、评分与 RGB 传感器放在后端，浏览器只作可选查看器。开发候选已实现此运行路径，完整任务与发行验收仍待完成；历史 G1/Puppeteer 路径保留作论文协议对照。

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
