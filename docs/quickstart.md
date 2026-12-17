# Quickstart

[![中文](assets/zh-CN.svg)](quickstart.zh-CN.md)

[Complete kit (358 MiB)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) · [Model API](policy-integration.md) · [48 episodes](../env_cfg/public-dev.csv) · [Official evaluation](submissions.md)

## 1. Prepare your computer

Use a regular user on Ubuntu 24.04 x86_64 with `/usr/bin/python3.12`. Install a recent Google Chrome or Chromium with its sandbox enabled. Install the following tools and libraries if needed.

```bash
sudo apt-get update
sudo apt-get install -y unzip ca-certificates python3.12 python3.12-venv \
  xvfb xauth libgl1 libgl1-mesa-dri libglx-mesa0 libglfw3 libstdc++6
```

Simulation and camera rendering use the CPU. No physical robot, GPU, Docker or hosted simulation account is required. Supply your own model dependencies and compute. If the browser is outside your PATH, set its executable explicitly, for example `export ARC_CHROME=/opt/chrome-linux64/chrome`.

## 2. Unpack and test

Download [ARC-AGI-3D-local.zip](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip). Run these commands from the download directory. Keep the hidden `.arc-agi3d/` directory. It contains the SDK and both simulation packages with robots, scenes and cameras. The launcher handles setup and shutdown.

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --offline --track g1-f --output first-look
```

Look in `first-look/` for before and after PNGs and `probe.json`. The renderer should read `arc-live-20261217`. This short motion check produces no score. Change `--track` to switch robots. Use a new output directory or omit `--output` to create one automatically.

| Control | Robot | `--track` | Inputs |
|---|---|---|---|
| High-Level | Unitree G1 | `g1-f` | 1 RGB view and HUD |
| Native | AlohaMini2 | `mini2-sdk` | 5 RGB views and robot state |
| Native | Quanta X1 Pro/G | `quanta-x1` | 7 RGB views and robot state |

## 3. Add your model

Open [my_policy.py](../examples/my_policy.py) next to `start.py`. Replace the sample motion in `Policy.decide(self, observation, pngs)` with a model call. Use the task instruction, PNG bytes keyed by camera name and available state. Return a list of [actions for your robot](protocol.md). Run from a Python 3.12 environment with your model dependencies installed.

**Check one model call**

```bash
python3.12 start.py --track g1-f --task RF02-L1 --condition standard \
  --policy my_policy:create --model my-model --model-revision v1 \
  --max-calls 1 --output one-call
```

The sample tests one motion. A `client_call_limit` message and exit code 1 normally indicate the trial is incomplete. Inspect `one-call/report.json`. Once your policy is ready, use your actual model name and revision for a full run.

**Run the public suite**

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

Each track covers levels L1–L4 in six even-numbered scenes. Each level runs with standard and abstract English instructions at seed 42. Follow progress in `run-48/suite-report.json`. The launcher verifies a completed suite. See [results](results.md).

## Smaller downloads

Skip this section if you have the complete ZIP. For a smaller download, save [start.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/start.py) and [my_policy.py](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/my_policy.py) in a fresh directory. Omit `--offline` on first launch. The launcher fetches and verifies just the SDK and matching runtime. Later runs reuse the cache. The flag controls package downloads only. A remote model still needs its own connection.

| Manual download | Purpose |
|---|---|
| [SDK wheel](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc_agi3d-0.1.0a5-py3-none-any.whl) | All three tracks |
| [arc-even · 224 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-even-linux-x86_64.tar.gz) | Unitree G1 + AlohaMini2 |
| [arc-quanta-x1 · 134 MiB](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/arc-quanta-x1-linux-x86_64.tar.gz) | Quanta X1 Pro/G |
| [SHA256SUMS](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/SHA256SUMS) | Checksums |

For manual setup, place the wheel and matching tar.gz in `.arc-agi3d/` without unpacking them. Local scores are for development. Official evaluation reruns all 96 episodes.
