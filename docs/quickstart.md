# 下载开测 · Quickstart

[完整自测包 / Complete kit (358 MiB)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)　·　[模型接口 / Model API](policy-integration.md)　·　[自测清单 / 48 episodes](../env_cfg/public-dev.csv)　·　[申请代测 / Official evaluation](submissions.md)

## 1. 准备电脑 · Prepare your computer

在 Ubuntu 24.04 x86_64 上使用普通用户和系统的 `/usr/bin/python3.12`。安装近期版本的 Google Chrome 或 Chromium，保留浏览器沙箱。以下命令补齐解压工具、Python 和图形库。已装齐可跳过。

Use a regular user on Ubuntu 24.04 x86_64 with `/usr/bin/python3.12`. Install a recent Google Chrome or Chromium with its sandbox enabled. Install the following tools and libraries if needed.

```bash
sudo apt-get update
sudo apt-get install -y unzip ca-certificates python3.12 python3.12-venv \
  xvfb xauth libgl1 libgl1-mesa-dri libglx-mesa0 libglfw3 libstdc++6
```

仿真和相机渲染使用 CPU，无需实体机器人、GPU、Docker 或云端仿真账号。模型本身的依赖和算力由你提供。浏览器安装在非标准目录时，先指定可执行文件的绝对路径，例如 `export ARC_CHROME=/opt/chrome-linux64/chrome`。

Simulation and camera rendering use the CPU. No physical robot, GPU, Docker or hosted simulation account is required. Supply your own model dependencies and compute. If the browser is outside your PATH, set its executable explicitly, for example `export ARC_CHROME=/opt/chrome-linux64/chrome`.

## 2. 解压试跑 · Unpack and test

下载 [ARC-AGI-3D-local.zip](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)，在下载目录执行。保留隐藏目录 `.arc-agi3d/`，里面已有 SDK、两套仿真运行包、机器人、场景和相机资源。无需另外安装 SDK 或导入机器人。

Download [ARC-AGI-3D-local.zip](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip). Run these commands from the download directory. Keep the hidden `.arc-agi3d/` directory. It contains the SDK and both simulation packages with robots, scenes and cameras. The launcher handles setup and shutdown.

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --offline --track g1-f --output first-look
```

在 `first-look/` 中查看 `before-*.png`、`after-*.png` 和 `probe.json`。渲染器应为 `arc-live-20261217`。这是一次短动作检查，不计分。换机器人时修改 `--track` 并换一个输出目录。省略 `--output` 会自动创建独立目录。

Look in `first-look/` for before and after PNGs and `probe.json`. The renderer should read `arc-live-20261217`. This short motion check produces no score. Change `--track` to switch robots. Use a new output directory or omit `--output` to create one automatically.

| 控制 / Control | 机器人 / Robot | `--track` | 输入 / Inputs |
|---|---|---|---|
| Semantic | G1/F | `g1-f` | 1 路 RGB、可见提示 / 1 RGB view and HUD |
| Native | AlohaMini2 | `mini2-sdk` | 5 路 RGB、本体状态 / 5 RGB views and robot state |
| Native | Quanta X1 Pro/G | `quanta-x1` | 7 路 RGB、本体状态 / 7 RGB views and robot state |

## 3. 接入自己的模型 · Add your model

打开与 `start.py` 同目录的 [my_policy.py](../examples/my_policy.py)，在 `Policy.decide(self, observation, pngs)` 中调用你的模型。输入有任务指令、按相机名索引的 PNG 字节和该接口支持的状态。返回符合所选机器人[动作协议](protocol.md)的列表。用已装好模型依赖的 Python 3.12 环境运行。

Open [my_policy.py](../examples/my_policy.py) next to `start.py`. Replace the sample motion in `Policy.decide(self, observation, pngs)` with a model call. Use the task instruction, PNG bytes keyed by camera name and available state. Return a list of [actions for your robot](protocol.md). Run from a Python 3.12 environment with your model dependencies installed.

**先检查一次调用 · Check one model call**

```bash
python3.12 start.py --track g1-f --task RF02-L1 --condition standard \
  --policy my_policy:create --model my-model --model-revision v1 \
  --max-calls 1 --output one-call
```

模板只做一次测试动作，通常以 `client_call_limit` 和退出码 1 结束，表示这局尚未完成。查看 `one-call/report.json`。模型接好后，再用真实模型名称和版本跑全套。

The sample tests one motion. A `client_call_limit` message and exit code 1 normally indicate the trial is incomplete. Inspect `one-call/report.json`. Once your policy is ready, use your actual model name and revision for a full run.

**跑完公开 48 局 · Run the public suite**

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

每个接口覆盖 RF02、RF04、RF06、RF08、RF10、RF12，各 L1–L4，每关普通和抽象英文指令各一次，种子 42。进度保存在 `run-48/suite-report.json`。完整运行后启动器会核验记录。详见[结果说明](results.md)。

Each track covers levels L1–L4 in six even-numbered scenes. Each level runs with standard and abstract English instructions at seed 42. Follow progress in `run-48/suite-report.json`. The launcher verifies a completed suite. See [results](results.md).

## 按需下载 · Smaller downloads

完整 ZIP 用户可以跳过此节。只测一款机器人时，可在空目录下载 [start.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/start.py) 和 [my_policy.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py)。运行上面的命令，首次去掉 `--offline`。启动器自动下载并校验所需的两个文件。之后可离线复用。该参数仅控制运行包下载，不限制你的模型访问网络。

Skip this section if you have the complete ZIP. For a smaller download, save [start.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/start.py) and [my_policy.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py) in a fresh directory. Omit `--offline` on first launch. The launcher fetches and verifies just the SDK and matching runtime. Later runs reuse the cache. The flag controls package downloads only. A remote model still needs its own connection.

| 手动下载 / Manual download | 用途 / Purpose |
|---|---|
| [SDK wheel](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc_agi3d-0.1.0a5-py3-none-any.whl) | 三种接口共用 / All three tracks |
| [arc-even · 224 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-even-linux-x86_64.tar.gz) | G1/F + AlohaMini2 |
| [arc-quanta-x1 · 134 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-quanta-x1-linux-x86_64.tar.gz) | Quanta X1 Pro/G |
| [SHA256SUMS](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/SHA256SUMS) | 文件校验 / Checksums |

手动下载时把 wheel 和对应的 tar.gz 原样放入 `.arc-agi3d/`。本地结果仅用于开发。正式代测会重跑全部 96 局。

For manual setup, place the wheel and matching tar.gz in `.arc-agi3d/` without unpacking them. Local scores are for development. Official evaluation reruns all 96 episodes.
