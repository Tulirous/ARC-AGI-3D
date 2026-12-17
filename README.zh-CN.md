[![ARC-AGI-3D 具身智能评测基准 · 机器人在网球场收集网球](docs/assets/cover-zh.jpg)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh)

<div align="center">

[![English](docs/assets/en.svg)](README.md)
[![项目主页](docs/assets/project-zh.svg)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) [![在线试玩](docs/assets/demo-zh.svg)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#demo) [![下载自测包](docs/assets/kit-zh.svg)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) [![Hugging Face](docs/assets/hub-zh.svg)](https://huggingface.co/datasets/Tulirous/ARC-AGI-3D) [![申请代测](docs/assets/apply-zh.svg)](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation-zh.yml)

</div>

**只告诉机器人「整理阅览区」，它能判断该移动哪些物品吗？** 同一个图书馆任务，普通指令会明确要求「整理椅子，把书车送回停放区」。ARC-AGI-3D 把两种指令分开测，模型通过机器人相机观察环境，自主决定下一步动作。本地测评使用英文指令。

| 测评方式 | 场景 | 关卡 | 每次测评局数 |
|:---|:---|:---|:---|
| [本地自测](docs/quickstart.zh-CN.md) | 6 个偶数场景 | 24 关 | **48 局** · 普通 24 局 + 抽象 24 局 |
| [官方代测](docs/submissions.zh-CN.md) | 全部 12 个场景 | 48 关 | **96 局** · 普通 48 局 + 抽象 48 局 |

## 探索六个可下载场景

| [**图书馆**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF02-L2#rollouts) | [**酒店客房**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF04-L2#rollouts) | [**冷链转运**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF06-L1#rollouts) |
|:---:|:---:|:---:|
| [![图书上架](site/assets/action-stills/rf02.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF02-L2#rollouts) | [![更换毛巾和杯子](site/assets/action-stills/rf04.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF04-L2#rollouts) | [![分装样本](site/assets/action-stills/rf06.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF06-L1#rollouts) |
| [**家庭厨房**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF08-L2#rollouts) | [**网球场**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF10-L1#rollouts) | [**快递服务站**](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF12-L1#rollouts) |
| [![烧水关火](site/assets/action-stills/rf08.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF08-L2#rollouts) | [![收集网球](site/assets/action-stills/rf10.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF10-L1#rollouts) | [![按取件码取件](site/assets/action-stills/rf12.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=zh&rollout=RF12-L1#rollouts) |

点击场景可观看对应的操作回放。演示控制器使用了仿真真值，回放不计入模型成绩。[全部 48 条回放](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#rollouts) · [三维场景浏览](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#explore) · [论文实验结果](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#leaderboard)

## 在本地开测

**[下载完整自测包（358 MiB）](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)** · [系统要求](docs/quickstart.zh-CN.md) · [公开 48 局清单](env_cfg/public-dev.csv)

压缩包内置仿真器、SDK、渲染器、六个场景、三款机器人和模型模板。无需克隆仓库或导入资产。请使用 Ubuntu 24.04 x86_64、系统 Python 3.12 和 Chrome 或 Chromium。

### 1. 检查相机画面

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --offline --track g1-f --output first-look
```

打开 `first-look/` 对比执行一次动作前后的相机画面。这一步不计分。切换机器人时，修改 `--track` 并换一个输出目录。

| 机器人 | 控制层级 | `--track` | RGB 视角 | 模型输出 |
|:---|:---|:---|:---:|:---|
| Unitree G1 | 高层控制 | `g1-f` | 1 路 | 移动、转向、观察、交互或等待 |
| AlohaMini2 | 原生控制 | `mini2-sdk` | 5 路 | 底盘、升降、关节和夹爪 |
| Quanta X1 Pro/G | 原生控制 | `quanta-x1` | 7 路 | 底盘、关节和夹爪 |

[相机画面示例](runtime/renderer/README.zh-CN.md) · [观测与动作格式](docs/protocol.zh-CN.md)

### 2. 接入自己的模型

打开 [my_policy.py](examples/my_policy.py)，把 `Policy.decide()` 里的固定动作替换为模型调用。将任务指令、相机 PNG 和可用的机器人状态传给模型，返回对应机器人的动作列表。建议先[试一次模型调用](docs/policy-integration.zh-CN.md)，再填入模型名称和版本，运行全部 48 局。

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

在 `run-48/suite-report.json` 中查看进度。详见[结果解读](docs/results.zh-CN.md)。

## 申请官方代测

[填写申请表](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation-zh.yml)，注明模型名称和版本、机器人及策略版本。可以直接申请，无需先完成本地自测。**申请内容公开可见**，请勿填写密钥、私有链接或权重。

审核通过后，团队从头运行全部 96 局，包含公开的 48 局。高层控制与原生控制分别排名，两款原生控制机器人共用一张榜单，每条成绩标注模型、版本和机器人。

[申请指南](docs/submissions.zh-CN.md) · [SDK 许可](LICENSE) · [素材署名与使用条款](site/assets/README.zh-CN.md)
