# Download and test · 下载与自测

**v0.1.0a4 · Linux x86_64 · Ubuntu 24.04**　[Release](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a4) · [48 局清单 / Task list](../env_cfg/public-dev.csv) · [申请全量代测 / Request evaluation](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)

公众可下载 **RF02、RF04、RF06、RF08、RF10、RF12**。每个接口包含 6 场景 × 4 级 × 普通和抽象两种英文指令，共 48 局，固定种子 42。申请代测无需先自测。复现审核和环境验收通过后，项目方重新运行全部 12 场景 96 局，包含公开部分。申请内容公开，请勿上传密钥或私有资料。

Each interface includes 24 public tasks and 48 independent episodes at seed 42. Choose one runtime and install the SDK. [Official evaluation](submissions.md) covers all 96 episodes from scratch after review. Local scores are for development. The two Native robots share a leaderboard. Issues are public. Keep secrets private.

| Control · 控制 | Robot · 机器人 | Track | Runtime · 运行包 | Local endpoint |
|---|---|---|---|---|
| Semantic | G1/F | `g1-f` | [arc-even · 172 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4/arc-even-linux-x86_64.tar.gz) | 127.0.0.1:4460 |
| Native | AlohaMini2 | `mini2-sdk` | [同一包 / Same arc-even package](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4/arc-even-linux-x86_64.tar.gz) | 127.0.0.1:4460 |
| Native | Quanta X1 Pro/G | `quanta-x1` | [arc-quanta-x1 · 82 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4/arc-quanta-x1-linux-x86_64.tar.gz) | 127.0.0.1:4461 |

[SDK wheel](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4/arc_agi3d-0.1.0a4-py3-none-any.whl) · [SHA256SUMS](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4/SHA256SUMS) · [File sizes and hashes · 版本清单](../runtime/preview.json)

## 1. Install · 下载安装

在 Ubuntu 24.04 x86_64 的新目录下执行。默认下载 G1/F 和 AlohaMini2 共用包。如需 Quanta，请先把 `runtime=` 一行改为 `runtime=arc-quanta-x1-linux-x86_64.tar.gz`。**两项校验均显示 OK 后再解压。** 源码压缩包不含仿真器。

Run in a fresh directory. For Quanta, change the `runtime` assignment as indicated in the comment. Both checksums must pass. These binaries require system `/usr/bin/python3.12`. They include the simulator dependencies and Node.js 22.18.0. The SDK alone works with Python 3.10+. The preview uses a virtual display and CPU rendering. Docker, a browser and a GPU are optional.

```bash
sudo apt-get update
sudo apt-get install -y curl ca-certificates python3.12 python3.12-venv xvfb xauth \
  libgl1 libgl1-mesa-dri libglx-mesa0 libglfw3 libstdc++6
```

```bash
(
  set -eu
  base=https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a4
  sdk=arc_agi3d-0.1.0a4-py3-none-any.whl
  runtime=arc-even-linux-x86_64.tar.gz
  # For Quanta use runtime=arc-quanta-x1-linux-x86_64.tar.gz above
  curl -fL --retry 3 -O "$base/SHA256SUMS"
  for file in "$sdk" "$runtime"; do
    curl -fL --retry 3 -O "$base/$file"
    grep -F "  $file" SHA256SUMS | sha256sum --check -
  done
  /usr/bin/python3.12 -m venv .venv
  .venv/bin/python -m pip install "./$sdk"
  tar -xzf "$runtime"
)
```

## 2. Start one service in terminal A · 终端 A 启动所选运行包

**G1/F or AlohaMini2**　MuJoCo 3.3.7

```bash
env -u DISPLAY ./arc-even/arc-even
```

**Quanta X1 Pro/G**　MuJoCo 4.1.0

```bash
./arc-quanta-x1/arc-quanta --check
./arc-quanta-x1/arc-quanta
```

看到本机地址后保留此窗口。每个服务同时运行一局，用 Ctrl+C 停止。端口被占用时可在启动命令后加 `--port 0`，再将打印的地址作为 SDK 的 `--endpoint`。

Leave this terminal open once the local URL appears. Use one active episode per service. To choose a free port, use `--port 0` and pass the printed URL to the client with `--endpoint`. Press Ctrl+C to stop the server.

## 3. Try one action in terminal B · 终端 B 试一次动作

进入同一目录，选一行对应的 `python -m` 命令。示例会启动 RF02-L1、执行转向或短距离移动，保存动作前后各路 PNG 并提前关局。再次运行时换一个新的输出目录。加 `--condition abstract` 可试抽象指令。

From the same directory, activate the client and run **one** matching example. The [probe](../src/arc_agi3d/probe.py) prints the instruction, camera order and clock readings. It saves PNGs in a new directory and closes early. A close status of `running` or `closed` is expected here. No score is produced.

```bash
source .venv/bin/activate
```

```bash
# G1/F
python -m arc_agi3d.probe --track g1-f --output g1-frames
# AlohaMini2
python -m arc_agi3d.probe --track mini2-sdk --output mini2-frames
# Quanta X1 Pro/G
python -m arc_agi3d.probe --track quanta-x1 --output quanta-frames
```

检查服务时，Quanta 请用 4461。检查命令中的 `runtime_verified: false` 及 `runtime_reports_ready: false` 表示预览包尚未认证。Use port 4461 for Quanta below. Both readiness flags stay false during preview.

```bash
arc-eval doctor --endpoint http://127.0.0.1:4460
arc-eval catalog --endpoint http://127.0.0.1:4460
```

## 4. Connect a model · 接入自己的模型

在当前目录创建 `my_policy.py`，实现无参数函数 `create()`。返回的对象须有 `reset()` 和 `act(observation)`。每局清空记忆。可从 [SDK 示例](../src/arc_agi3d/idle_policy.py) 开始，将等待动作替换为模型推理和动作转换。示例只检查接口，达到调用上限会留下未完成记录。

Create `my_policy.py` in the current directory. Start with the [installed idle policy](../src/arc_agi3d/idle_policy.py) and replace its action selection with your model. Reset state between episodes. Read `instruction`, `images[camera]["png_b64"]`, `time` and `feedback` from the observation. Decode the base64 bytes as PNG. Use the selected robot's own action list.

| Track | Observation and action contract |
|---|---|
| `g1-f` | One RGB camera and visible HUD. Send 1–5 actions. Use `{"type":"move","dir":"forward","m":0.2}` with forward/back/left/right and 0.05–2 m, `{"type":"turn","deg":15}` with ±5, 10, 15, 30, 45, 90 or 180°, `{"type":"look","deg":15}` with ±15°, `{"type":"interact"}` for contextual F, or `{"type":"wait","s":1}` for 1–15 s. |
| `mini2-sdk` | Five RGB cameras and `proprioception`. Send 1–64 commands at 50 Hz. Example `{"base_velocity":{"x":0.1,"y":0,"yaw":0}}`. Use `joint_positions`, `gripper_positions` and `lift_position` for manipulation. See the [Mini2 conversion](../src/arc_agi3d/xpolicylab.py) and [units](policy-integration.md). |
| `quanta-x1` | Seven RGB cameras, `proprioception` and `action_schema` with joint names, units and limits. Send 1–64 commands at 50 Hz. Example `{"base_velocity":{"x":0.1,"yaw":0}}`. Use the joint names in `action_schema` for arm, head, gripper and lift targets. |

将 `track`、模型名、版本和调用预算改成实际值。先运行单局，再按需运行自测集。Use your own track, model name, exact revision and call budget below. Use a new output directory for each attempt.

```bash
source .venv/bin/activate
export PYTHONPATH="$PWD"
track=g1-f
arc-eval matrix --track "$track"
arc-eval run --track "$track" --task RF02-L1 --condition standard --seed 42 \
  --policy my_policy:create --model my-model --model-revision revision-1 \
  --max-calls 150 --output runs/first
arc-eval report runs/first
```

```bash
arc-eval suite --track "$track" --seed 42 --policy my_policy:create \
  --model my-model --model-revision revision-1 --max-calls 150 --output runs/public
arc-eval verify-suite runs/public
```

`--max-calls` 限制每局策略调用次数。达到上限仍未终局会记录 `client_call_limit`，返回码为 1。离线核对需要全部 48 局都有合法终局。保存含图片的轨迹会占用磁盘空间。

Each policy call returns one chunk. Choose a budget that allows the runtime to reach a terminal state. For example, Quanta permits up to 60,000 ticks, requiring at least 938 calls to reach that limit with full 64-tick chunks. A client cutoff is incomplete and exits with code 1. Offline verification requires 48 terminal records. Allow disk space for images in the [recorded trajectories](results.md).

## What has been tested · 验证范围

同一台 Ubuntu 主机上，3 个接口各 48 局均完成开局、取图、执行动作、关局检查，各 48 个奇数场景请求均被运行包拒绝。预览采用简化物理渲染，G1/F 缺少网页的第二视角，RF10 的 AlohaMini2 后摄像头初始画面偏暗。未逐关验证可解性，未在第二台主机验证安装。历史试玩和回放已展示全部场景。

All 144 public combinations passed interface checks on one Linux host. The runtimes rejected all 144 reserved combinations. The preview renders simplified physics geometry. G1/F lacks the web demo's second view and the AlohaMini2 rear view starts dark in RF10. Full task solvability, portability to other hosts and official acceptance remain open. The public website already shows all twelve scene families.

[Policy integration](policy-integration.md) · [Protocol](protocol.md) · [Release status](release-status.md) · [How to apply](submissions.md)
