# Download and test · 下载与自测

**v0.1.0a5 · Linux x86_64 · Ubuntu 24.04**　[Release](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) · [48 局清单 / Task list](../env_cfg/public-dev.csv) · [申请全量代测 / Request evaluation](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)

公众可下载 **RF02、RF04、RF06、RF08、RF10、RF12**。每个接口包含 6 场景 × 4 级 × 普通和抽象两种英文指令，共 48 局，固定种子 42。申请代测无需先自测。复现审核和环境验收通过后，项目方重新运行全部 12 场景 96 局，包含公开部分。申请内容公开，请勿上传密钥或私有资料。

Each interface includes 24 public tasks and 48 independent episodes at seed 42. Choose one runtime and install the SDK. [Official evaluation](submissions.md) covers all 96 episodes from scratch after review. Local scores are for development. The two Native robots share a leaderboard. Issues are public. Keep secrets private.

| Control · 控制 | Robot · 机器人 | Track | Runtime · 运行包 | Local endpoint |
|---|---|---|---|---|
| Semantic | G1/F | `g1-f` | [arc-even](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-even-linux-x86_64.tar.gz) | 127.0.0.1:4460 |
| Native | AlohaMini2 | `mini2-sdk` | [同一包 / Same arc-even package](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-even-linux-x86_64.tar.gz) | 127.0.0.1:4460 |
| Native | Quanta X1 Pro/G | `quanta-x1` | [arc-quanta-x1](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-quanta-x1-linux-x86_64.tar.gz) | 127.0.0.1:4461 |

[SDK wheel](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc_agi3d-0.1.0a5-py3-none-any.whl) · [SHA256SUMS](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/SHA256SUMS) · [File sizes and hashes · 版本清单](../runtime/preview.json)

## 1. Install · 下载安装

在 Ubuntu 24.04 x86_64 的新目录下执行。运行包使用系统的 `/usr/bin/python3.12`，自带仿真依赖和 Node.js 22.18.0。**另行安装近期版本的 Google Chrome 或 Chromium**。请用能正常开启浏览器沙箱的非 root 账户运行。仅使用 SDK 生成计划时，Python 3.10 及以上即可。

Use a fresh directory on Ubuntu 24.04 x86_64. The runtime uses the system `/usr/bin/python3.12` and bundles the simulator dependencies and Node.js 22.18.0. **Install a recent Google Chrome or Chromium separately.** Run as a non-root user with a working browser sandbox. Planning with the SDK alone requires Python 3.10 or later.

```bash
sudo apt-get update
sudo apt-get install -y curl ca-certificates python3.12 python3.12-venv xvfb xauth \
  libgl1 libgl1-mesa-dri libglx-mesa0 libglfw3 libstdc++6
```

默认下载 G1/F 与 AlohaMini2 共用包。使用 Quanta 时，将 `runtime=` 一行改为 `runtime=arc-quanta-x1-linux-x86_64.tar.gz`。两项校验均显示 OK 后再解压。GitHub 源码压缩包不含仿真器。

The default download serves G1/F and AlohaMini2. For Quanta, change the `runtime` assignment as indicated in the comment. Both checksums must pass before extraction. GitHub source archives omit the simulator.

```bash
(
  set -eu
  base=https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5
  sdk=arc_agi3d-0.1.0a5-py3-none-any.whl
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

运行包自动查找 `google-chrome` 或 `chromium`。若使用其他安装位置，请在终端 A 中将 `ARC_CHROME` 设为浏览器可执行文件的绝对路径。已试用的版本为 Chrome for Testing 153。找不到浏览器时会报错，不会自动切换到旧渲染器。若浏览器沙箱无法启动，请检查账户权限和浏览器安装，保留沙箱。

The runtime looks for `google-chrome` or `chromium`. For a different installation, set `ARC_CHROME` in terminal A to the absolute path of the browser executable. Chrome for Testing 153 was used in development. A missing browser causes an error. There is no fallback to the old renderer. If the sandbox fails to start, check the account and browser installation and keep the sandbox enabled.

```bash
# Optional. Replace this example path if the browser is outside PATH.
# export ARC_CHROME=/opt/chrome-linux64/chrome
browser=${ARC_CHROME:-$(command -v google-chrome || command -v chromium || true)}
if [ -x "$browser" ]; then
  export ARC_CHROME="$browser"
  "$ARC_CHROME" --version
else
  echo "Install Chrome or Chromium or set ARC_CHROME to its absolute path."
fi
```

浏览器仅在本机渲染，SwiftShader 使用 CPU，无需 GPU 或 Docker。安装完成后，渲染器从本机读取资源，不调用外部网络。模型自行访问的远程服务另计。

SwiftShader renders on the CPU. No GPU or Docker is required. After installation, the renderer uses local assets and makes no external network calls. A policy that calls a remote model needs its own connection.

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

每次观测时，`arc-live-20261217` 按仿真中的物体位姿和机器人的实际相机位姿生成 **320 × 240 RGB PNG**。G1/F 提供 1 路，保留 16∶9 视野和上下黑边。AlohaMini2 提供 5 路，Quanta X1 Pro/G 提供 7 路。

At each observation step, `arc-live-20261217` renders **320 × 240 RGB PNGs** from the current simulated object poses and the robot's camera poses. G1/F returns one view with black bars above and below its 16:9 image. AlohaMini2 returns five views and Quanta X1 Pro/G returns seven.

进入同一目录，选一行对应的 `python -m` 命令。请确认输出的 `renderer` 为 `arc-live-20261217`。若看到旧标识，先关闭旧服务并启动新版运行包。仅更新 SDK 不会更换相机画面。示例会启动 RF02-L1、执行转向或短距离移动，保存动作前后各路 PNG 并提前关局。再次运行时换一个新的输出目录。加 `--condition abstract` 可试抽象指令。

From the same directory, activate the client and run **one** matching example. The [probe](../src/arc_agi3d/probe.py) prints the renderer, instruction, camera order and clock readings. Check for `"renderer": "arc-live-20261217"`. If a previous service is running, stop it and start the new runtime. Updating just the SDK leaves the old images in place. It saves PNGs in a new directory and closes early. A close status of `running` or `closed` is expected here. No score is produced.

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

## Renderer versions and limits · 渲染版本与限制

[查看三个机器人的新旧画面对照 / Compare original camera PNGs](../runtime/renderer/README.md)

**v0.1.0a5** 的静态场景资源分别从 6 个公开场景的 24 关导出。运行时按仿真状态更新物体和设备，再用新版 `look.js` 处理光照和画面。材质、突发事件特效和分辨率可能与网页不同。场景标牌保留原文。RF08 的液位和汤色变化、RF02 的灭火器喷粉和 RF12 的部分天气效果未同步。G1/F 仅提供机器人视角。预览版不保证与网页逐像素一致，也不代表每关均已验证可解或通过正式验收。

**v0.1.0a5** includes static visual assets exported separately for the 24 levels across the six public scenes. The renderer updates objects and devices from simulation state and applies the new lighting and post-processing in `look.js`. Materials, event effects and resolution can differ from the website. Signage retains the original scene language. Some liquid, extinguisher and weather effects are absent. G1/F provides only the robot view. Pixel-level equivalence, full task solvability and official acceptance remain unverified.

在一台 Ubuntu 24.04 主机上，三个接口各 48 局均通过开局、取图、动作和关局检查，144 个保留条件请求均被拒绝。各接口首帧耗时中位数约为 10 至 12 秒，具体速度取决于 CPU 和负载。仅检查短回合，未进行整关通关测试。

On one Ubuntu 24.04 host, all 144 interface and episode combinations opened, returned images, accepted an action and closed. All 144 reserved combinations were rejected. Median time to the first observation ranged from about 10 to 12 seconds by robot. Timings depend on CPU load. These were short interface checks.

**[v0.1.0a4](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a4)** 采用简化物理几何渲染，无需浏览器。该版在一台 Ubuntu 主机上完成了三个接口共 144 组开局、取图、动作和关局检查，并拒绝了全部 144 组保留请求。这些记录仅适用于旧版。请将两个版本的运行记录分开保存。

**v0.1.0a4** rendered simplified physics geometry without a browser. On one Ubuntu host, that version passed 144 start, image, action and close checks across the three interfaces and rejected 144 reserved requests. Those checks apply to the earlier release only. Keep each version's records separate.

[Policy integration](policy-integration.md) · [Protocol](protocol.md) · [Release status](release-status.md) · [How to apply](submissions.md)
