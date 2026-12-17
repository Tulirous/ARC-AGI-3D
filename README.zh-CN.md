# ARC-AGI-3D

[![English](docs/assets/en.svg)](README.md)

ARC-AGI-3D 评测模型能否读懂指令、通过机器人相机观察三维环境，并连续执行动作完成任务。每关独立运行两次，分别使用普通指令和抽象指令。

**[下载完整自测包（358 MiB）](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)** · [项目主页](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) · [安装指南](docs/quickstart.zh-CN.md) · [模型接口](docs/policy-integration.zh-CN.md)

## 本地开测

完整包内置仿真器、SDK、三款机器人、六个公开场景、相机渲染和模型模板。无需克隆仓库或自行导入机器人和场景。

请使用 Ubuntu 24.04 x86_64，准备系统 Python 3.12、Chrome 或 Chromium 及[所需的系统库](docs/quickstart.zh-CN.md)。

### 1. 解压后试一次动作

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --track g1-f --output first-look
```

打开 `first-look/` 查看动作前后的相机图像。切换机器人时，修改 `--track` 参数并指定新的输出目录。

| 控制层级 | 内置机器人 | `--track` | RGB 相机 |
|---|---|---|---|
| 高层控制 | Unitree G1 | `g1-f` | 1 路 |
| 原生控制 | AlohaMini2 | `mini2-sdk` | 5 路 |
| 原生控制 | Quanta X1 Pro/G | `quanta-x1` | 7 路 |

### 2. 接入模型，运行 48 局

在 [my_policy.py](examples/my_policy.py) 的 `Policy.decide()` 中，把任务指令、各路相机 PNG 和可用的机器人状态交给模型，返回所选机器人的[动作列表](docs/protocol.zh-CN.md)。替换下方的模型名和版本后运行。

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

[先跑单关](docs/policy-integration.zh-CN.md) · [48 局清单](env_cfg/public-dev.csv) · [查看结果](docs/results.zh-CN.md)

## 官方代测

本地自测覆盖 6 个偶数场景，共 48 局。官方审核后从头运行全部 12 个场景，共 96 局。两款原生机器人共用原生控制榜，成绩注明模型、版本和机器人。

[申请官方代测](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation-zh.yml) · [申请说明](docs/submissions.zh-CN.md)

申请内容公开，请勿填写密钥。

[SDK 许可](LICENSE) · 运行包中的第三方资产遵循随附条款。
