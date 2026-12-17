# 下载开测

[![English](assets/en.svg)](quickstart.md)

[完整自测包](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) · [模型接口](policy-integration.zh-CN.md) · [自测清单](../env_cfg/public-dev.csv) · [申请代测](submissions.zh-CN.md)

## 1. 准备电脑

在 Ubuntu 24.04 x86_64 上使用普通用户和系统的 `/usr/bin/python3.12`。安装近期版本的 Google Chrome 或 Chromium，保留浏览器沙箱。以下命令补齐解压工具、Python 和图形库。已装齐可跳过。

```bash
sudo apt-get update
sudo apt-get install -y unzip ca-certificates python3.12 python3.12-venv \
  xvfb xauth libgl1 libgl1-mesa-dri libglx-mesa0 libglfw3 libstdc++6
```

仿真和相机渲染使用 CPU，无需实体机器人、GPU、Docker 或云端仿真账号。模型本身的依赖和算力由你提供。浏览器安装在非标准目录时，先指定可执行文件的绝对路径，例如 `export ARC_CHROME=/opt/chrome-linux64/chrome`。

## 2. 解压试跑

下载 [ARC-AGI-3D-local.zip](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)，在下载目录执行。保留隐藏目录 `.arc-agi3d/`，里面已有 SDK、两套仿真运行包、机器人、场景和相机资源。无需另外安装 SDK 或导入机器人。

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --offline --track g1-f --output first-look
```

在 `first-look/` 中查看 `before-*.png`、`after-*.png` 和 `probe.json`。渲染器应为 `arc-live-20261217`。这是一次短动作检查，不计分。换机器人时修改 `--track` 并换一个输出目录。省略 `--output` 会自动创建独立目录。

| 控制 | 机器人 | `--track` | 输入 |
|---|---|---|---|
| 高层控制 | Unitree G1 | `g1-f` | 1 路 RGB、可见提示 |
| 原生控制 | AlohaMini2 | `mini2-sdk` | 5 路 RGB、本体状态 |
| 原生控制 | Quanta X1 Pro/G | `quanta-x1` | 7 路 RGB、本体状态 |

## 3. 接入自己的模型

打开与 `start.py` 同目录的 [my_policy.py](../examples/my_policy.py)，在 `Policy.decide(self, observation, pngs)` 中调用你的模型。输入有任务指令、按相机名索引的 PNG 字节和该接口支持的状态。返回符合所选机器人[动作协议](protocol.zh-CN.md)的列表。用已装好模型依赖的 Python 3.12 环境运行。

**先检查一次调用**

```bash
python3.12 start.py --track g1-f --task RF02-L1 --condition standard \
  --policy my_policy:create --model my-model --model-revision v1 \
  --max-calls 1 --output one-call
```

模板只做一次测试动作，通常以 `client_call_limit` 和退出码 1 结束，表示这局尚未完成。查看 `one-call/report.json`。模型接好后，再用真实模型名称和版本跑全套。

**跑完公开 48 局**

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

每个接口覆盖 RF02、RF04、RF06、RF08、RF10、RF12，各 L1–L4，每关普通和抽象英文指令各一次，种子 42。进度保存在 `run-48/suite-report.json`。完整运行后启动器会核验记录。详见[结果说明](results.zh-CN.md)。

## 按需下载

完整 ZIP 用户可以跳过此节。只测一款机器人时，可在空目录下载 [start.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/start.py) 和 [my_policy.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py)。运行上面的命令，首次去掉 `--offline`。启动器自动下载并校验所需的两个文件。之后可离线复用。该参数仅控制运行包下载，不限制你的模型访问网络。

| 手动下载 | 用途 |
|---|---|
| [SDK wheel](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc_agi3d-0.1.0a5-py3-none-any.whl) | 三种接口共用 |
| [arc-even · 224 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-even-linux-x86_64.tar.gz) | Unitree G1 + AlohaMini2 |
| [arc-quanta-x1 · 134 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-quanta-x1-linux-x86_64.tar.gz) | Quanta X1 Pro/G |
| [SHA256SUMS](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/SHA256SUMS) | 文件校验 |

手动下载时把 wheel 和对应的 tar.gz 原样放入 `.arc-agi3d/`。本地结果仅用于开发。正式代测会重跑全部 96 局。
