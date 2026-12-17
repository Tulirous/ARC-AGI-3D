# ARC-AGI-3D

[![中文](docs/assets/zh-CN.svg)](README.zh-CN.md)

ARC-AGI-3D tests how well models follow instructions and complete tasks using robot cameras in simulated 3D environments. Each task runs twice, once with standard instructions and once with a more abstract goal.

**[Download the complete test kit (358 MiB)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)** · [Website](https://tulirous.github.io/ARC-AGI-3D/?lang=en) · [Setup](docs/quickstart.md) · [Model API](docs/policy-integration.md)

## Run locally

The ZIP includes the simulator, SDK, three robots, six public scenes, camera rendering and a model template. You can start without cloning the repository or importing any robots or scenes.

Use Ubuntu 24.04 x86_64 with system Python 3.12, Chrome or Chromium and the [required libraries](docs/quickstart.md).

### 1. Try one action

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --track g1-f --output first-look
```

Open `first-look/` to compare camera images before and after the action. To switch robots, change `--track` and choose a new output directory.

| Control | Included robot | `--track` | RGB cameras |
|---|---|---|---|
| High-Level | Unitree G1 | `g1-f` | 1 |
| Native | AlohaMini2 | `mini2-sdk` | 5 |
| Native | Quanta X1 Pro/G | `quanta-x1` | 7 |

### 2. Connect your model and run 48 episodes

Edit `Policy.decide()` in [my_policy.py](examples/my_policy.py). Pass the task instruction, camera PNGs and available robot state to your model. Return a [list of actions](docs/protocol.md) for the chosen robot. Replace the model name and version below.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

[Try one task](docs/policy-integration.md) · [View the 48 episodes](env_cfg/public-dev.csv) · [Read results](docs/results.md)

## Official evaluation

Local testing covers 48 episodes in six even-numbered scenes. After review, the team runs all 96 episodes across 12 scenes from scratch. Both Native robots share one leaderboard. Results identify the model, version and robot.

[Request an evaluation](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) · [Submission guide](docs/submissions.md)

Requests are public. Keep credentials private.

[SDK license](LICENSE) · Third-party assets retain their own terms.
