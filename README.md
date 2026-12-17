# ARC-AGI-3D

**[下载完整自测包 · Download the test kit (358 MiB)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)**　·　[项目主页 / Website](https://tulirous.github.io/ARC-AGI-3D/)　·　[安装指南 / Setup](docs/quickstart.md)　·　[模型接口 / Model API](docs/policy-integration.md)

ARC-AGI-3D 评测模型能否读懂指令、通过机器人相机观察三维环境，并连续执行动作完成任务。每关分别给出普通指令和抽象指令。

ARC-AGI-3D tests whether a model can follow instructions, observe a 3D scene through robot cameras and act over multiple steps. Each task runs twice, once with a standard instruction and once with an abstract goal.

## 本地开测 · Run locally

完整包已包含三款机器人、六个公开场景、仿真器、相机渲染、SDK 和模型模板。无需导入机器人、另找场景或克隆仓库。使用 Ubuntu 24.04 x86_64、系统 Python 3.12 和 Chrome 或 Chromium。首次使用请检查[系统依赖](docs/quickstart.md)。

The ZIP includes all three robots, six public scenes, the simulator, camera renderer, SDK and a model template. No repository clone or separate robot or scene imports are needed. Use Ubuntu 24.04 x86_64 with system Python 3.12, Chrome or Chromium and the [system libraries](docs/quickstart.md).

**1. 解压后试一次动作 · Unzip and try one action**

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --track g1-f --output first-look
```

打开 `first-look/` 查看动作前后的相机图像。换机器人只需更换 `--track` 参数，并指定新的输出目录。

Open `first-look/` to compare the camera images before and after motion. To switch robots, change `--track` and choose a fresh output directory.

| 控制层级 / Control | 内置机器人 / Included robot | `--track` | 相机 / Cameras |
|---|---|---|---|
| 语义控制 / Semantic | G1/F | `g1-f` | 1 |
| 原生控制 / Native | AlohaMini2 | `mini2-sdk` | 5 |
| 原生控制 / Native | Quanta X1 Pro/G | `quanta-x1` | 7 |

**2. 接入模型，运行 48 局 · Connect your model and run 48 episodes**

在 [my_policy.py](examples/my_policy.py) 的 `Policy.decide()` 中，把任务指令、各路相机 PNG 和可用的机器人状态交给模型，返回所选机器人的[动作列表](docs/protocol.md)。替换下方的模型名和版本后运行。

Edit `Policy.decide()` in [my_policy.py](examples/my_policy.py). Send the instruction, camera PNGs and available robot state to your model. Return a [list of actions](docs/protocol.md) for the chosen robot. Replace the model name and revision below.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

[查看结果 / Read results](docs/results.md)　·　[48 局清单 / Local episodes](env_cfg/public-dev.csv)　·　[先跑单关 / Try one task](docs/policy-integration.md)

## 官方代测 · Official evaluation

[申请官方代测 / Request an evaluation](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)　·　[申请说明 / Submission guide](docs/submissions.md)

本地自测覆盖 6 个偶数场景，共 48 局。官方审核后从头运行全部 12 个场景，共 96 局。两款原生机器人共用 Native 榜，成绩注明模型、版本和机器人。申请内容公开，请勿填写密钥。

Local testing covers 48 episodes in six even-numbered scenes. After review, the team reruns all 96 episodes across 12 scenes. Both Native robots share one leaderboard. Results identify the model, version and robot. Applications are public. Keep credentials private.

[SDK 许可 / SDK license](LICENSE) · 运行包中的第三方资产遵循随附条款。Third-party assets retain their own terms.
