[![ARC-AGI-3D · An embodied AI benchmark for task execution from abstract goals](docs/assets/cover-en.jpg)](https://tulirous.github.io/ARC-AGI-3D/?lang=en)

<div align="center">

[![中文](docs/assets/zh-CN.svg)](README.zh-CN.md)
[![Website](docs/assets/project-en.svg)](https://tulirous.github.io/ARC-AGI-3D/?lang=en) [![Try it live](docs/assets/demo-en.svg)](https://tulirous.github.io/ARC-AGI-3D/?lang=en#demo) [![Download kit](docs/assets/kit-en.svg)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip) [![Hugging Face](docs/assets/hub-en.svg)](https://huggingface.co/datasets/Tulirous/ARC-AGI-3D) [![Request evaluation](docs/assets/apply-en.svg)](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)

</div>

**Can a robot tidy a library without a checklist?** ARC-AGI-3D gives your model the same task twice. One instruction says “Arrange the chairs and return the book cart to its parking area.” The other just says “Tidy the reading area.” In each trial, the model uses robot cameras to decide what to do next.

| Evaluation | Scenes | Tasks | Episodes per run |
|:---|:---|:---|:---|
| [Local testing](docs/quickstart.md) | 6 even-numbered scenes | 24 | **48** · 24 Standard + 24 Abstract |
| [Official evaluation](docs/submissions.md) | All 12 scenes | 48 | **96** · 48 Standard + 48 Abstract |

## Explore the six downloadable scenes

| [**Library**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF02-L2#rollouts) | [**Hotel room**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF04-L2#rollouts) | [**Cold chain**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF06-L1#rollouts) |
|:---:|:---:|:---:|
| [![Reshelve books](site/assets/action-stills/rf02.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF02-L2#rollouts) | [![Replace towels and cups](site/assets/action-stills/rf04.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF04-L2#rollouts) | [![Pack specimens](site/assets/action-stills/rf06.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF06-L1#rollouts) |
| [**Kitchen**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF08-L2#rollouts) | [**Tennis court**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF10-L1#rollouts) | [**Parcel station**](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF12-L1#rollouts) |
| [![Boil water](site/assets/action-stills/rf08.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF08-L2#rollouts) | [![Collect tennis balls](site/assets/action-stills/rf10.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF10-L1#rollouts) | [![Retrieve parcels](site/assets/action-stills/rf12.webp)](https://tulirous.github.io/ARC-AGI-3D/?lang=en&rollout=RF12-L1#rollouts) |

Select a scene to watch a demonstration. The controller used simulator ground truth. These clips carry no model score. [All 48 videos](https://tulirous.github.io/ARC-AGI-3D/?lang=en#rollouts) · [Interactive 3D scenes](https://tulirous.github.io/ARC-AGI-3D/?lang=en#explore) · [Research results](https://tulirous.github.io/ARC-AGI-3D/?lang=en#leaderboard)

## Run locally

**[Download the complete kit (358 MiB)](https://github.com/Tulirous/ARC-AGI-3D/releases/download/v0.1.0a5/ARC-AGI-3D-local.zip)** · [System requirements](docs/quickstart.md) · [48 public episodes](env_cfg/public-dev.csv)

The ZIP includes the simulator, SDK, renderer, six scenes, three robots and a model template. No cloning or asset imports are required. Use Ubuntu 24.04 x86_64, system Python 3.12 and Chrome or Chromium.

### 1. Check the cameras

```bash
unzip ARC-AGI-3D-local.zip
cd ARC-AGI-3D-local
python3.12 start.py --offline --track g1-f --output first-look
```

Open `first-look/` to compare the images before and after one action. This check produces no score. To switch robots, change `--track` and use a new output directory.

| Robot | Control | `--track` | RGB views | Model output |
|:---|:---|:---|:---:|:---|
| Unitree G1 | High-Level | `g1-f` | 1 | Move, turn, look, interact or wait |
| AlohaMini2 | Native | `mini2-sdk` | 5 | Base, lift, joints and grippers |
| Quanta X1 Pro/G | Native | `quanta-x1` | 7 | Base and joint targets |

[Camera samples](runtime/renderer/README.md) · [Observation and action formats](docs/protocol.md)

### 2. Connect your model

Replace the fixed motion in `Policy.decide()` in [my_policy.py](examples/my_policy.py) with your model call. Pass the instruction, camera PNGs and available robot state to the model. Return a list of actions for your robot. [Test one call](docs/policy-integration.md) before running all 48 episodes with your model name and version.

```bash
python3.12 start.py --track g1-f --policy my_policy:create \
  --model my-model --model-revision v1 --output run-48
```

Track progress in `run-48/suite-report.json`. See [how to read results](docs/results.md).

## Request an official evaluation

[Submit your model](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) with its version, robot and policy revision. You can apply without a local run. **Requests are public.** Keep credentials, private links and weights out of the form.

After review, the team runs all 96 episodes from scratch, including the 48 public episodes. High-Level and Native have separate rankings. Both Native robots share one ranking, with the model, version and robot listed for each result.

[Submission guide](docs/submissions.md) · [SDK license](LICENSE) · [Asset credits and terms](site/assets/README.md)
