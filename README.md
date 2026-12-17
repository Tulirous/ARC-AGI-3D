# ARC-AGI-3D

**Benchmarking Task Execution from Abstract Goals in Simulated 3D Environments**

[Project website](https://tulirous.github.io/ARC-AGI-3D/) · [中文](README.zh-CN.md) · [Quickstart](docs/quickstart.md) · [Protocol](docs/protocol.md) · [Release status](docs/release-status.md)

ARC-AGI-3D measures how agents turn instructions into actions in simulated 3D scenes. Each task has a Standard instruction and an Abstract instruction. The evaluation runs each independently.

| Choose a route | Scope for one model and robot |
|---|---|
| [Download and test locally](docs/quickstart.md) · [v0.1.0a5 preview](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) | **48 episodes**. Six even-numbered scenes × four levels × two instructions. Local testing is optional. |
| [Request official evaluation](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) · [Submission guide](docs/submissions.md) | **96 episodes**. The team runs all 12 scenes from scratch, including every public task. Only reviewed official runs count. |

Registration is open. A request first goes through a reproducibility review. Official runs depend on environment acceptance, which is still pending. **GitHub issues are public.** Keep keys, tokens, passwords and private files out of your request.

## Choose a control level

| Leaderboard | Robot | SDK track | Local preview |
|---|---|---|---|
| Semantic | G1/F | `g1-f` | High-level actions and contextual F interaction, MuJoCo 3.3.7 |
| Native | AlohaMini2 | `mini2-sdk` | Robot commands with optional [XPolicyLab integration](docs/policy-integration.md), MuJoCo 3.3.7 |
| Native | Quanta X1 Pro/G | `quanta-x1` | Robot-specific commands in a separate MuJoCo 4.1.0 package |

Submit one control level and one robot per request. Both Native robots share a leaderboard. Each entry identifies the robot. Keep robot-specific settings, model revisions and [episode records](docs/results.md) separate.

## Local robot views in v0.1.0a5

The [Linux self-test](docs/quickstart.md) uses `arc-live-20261217` across all 48 episodes per interface. Each observation includes 320 × 240 RGB images from the robot's current camera poses. G1/F has one letterboxed 16:9 view, AlohaMini2 has five views and Quanta X1 Pro/G has seven.

The renderer combines visual assets from 24 levels with live object poses, lighting and post-processing from `look.js`. Materials, event effects and resolution may differ from the website. Install a recent Google Chrome or Chromium on Ubuntu 24.04 x86_64 and run as a non-root user with the browser sandbox enabled. SwiftShader uses the CPU. Rendering requires no GPU or external service.

## Browser scene preview

Run `python3 -m http.server 8000 --bind 127.0.0.1 --directory site` from the repository root. Open the [local scene viewer](http://127.0.0.1:8000/?lang=en#explore) and select **Explore in 3D**. The scene menu includes quality settings. The browser renders one static cutaway at a time. **Start playing** still opens the separate simulator.

## Try the SDK without a simulator

Use Python 3.10 or later from the repository root. These checks require neither Docker nor a model.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
arc-eval doctor
arc-eval matrix --track g1-f
arc-eval matrix --track mini2-sdk
arc-eval matrix --track quanta-x1
```

Without an endpoint, `doctor` checks local prerequisites and leaves `runtime_verified` false. Each `matrix` command prints a 48-episode plan. To run a policy, follow the [quickstart](docs/quickstart.md) for current package availability, prerequisites and startup instructions. The development packages target Linux x86_64, CPython 3.12 and Node.js 22.18.0. Installing the SDK alone does not install the simulator.

With the matching runtime, `arc-eval suite` runs the public tasks. `arc-eval verify-suite` checks the 48 local records offline. The public preview does not certify full-task completion or an official score.

## Demonstrations and paper results

Explore the [3D scenes](https://tulirous.github.io/ARC-AGI-3D/?lang=en#explore), [play G1/F](https://tulirous.github.io/ARC-AGI-3D/?lang=en#demo) or [watch Quanta rollouts](https://tulirous.github.io/ARC-AGI-3D/?lang=en#rollouts). These are demonstration versions. The team keeps the evaluation instances for the six odd-numbered scenes separate. The website cannot serve as an SDK endpoint.

The [cloth replay](site/assets/engine/rf03.mp4) illustrates a single AlohaMini2 grasp in a separate MuJoCo 4.1.0 development environment. The Quanta demonstrations use simulator ground truth. Neither is an autonomous evaluation result.

The [historical paper results](https://tulirous.github.io/ARC-AGI-3D/?lang=en#leaderboard) use a frozen G1/F protocol. Only `arc-eval matrix --track g1-f --paper-transfer` prints that historical schedule of 144 stages and 120 scoring units. The 24 transfer chains are excluded from both local and official evaluation. The paper link and citation await confirmation.

## Repository map

| Location | Contents |
|---|---|
| [src/arc_agi3d](src/arc_agi3d/) | Public client, episode runner, reporting and policy bridge |
| `XPolicyLab/` | Optional pinned upstream policy infrastructure (Git submodule) |
| [policy](policy/) and [scripts](scripts/) | Policy service example, evaluation and runtime entry points |
| [env_cfg/eval](env_cfg/eval/) | Editable single-task and independent-suite configurations |
| [runtime](runtime/) | Runtime release metadata |
| [submissions](submissions/) | Machine-readable reproduction template |
| [examples](examples/) | Minimal policy examples |
| [protocols](protocols/) | Versioned protocol metadata and XPolicyLab lock |
| [docs](docs/) | Installation, protocol, submissions and release status |
| [site](site/) | Static project site and public release metadata |

## Distribution

The Git tree excludes private scene implementations and runtime binaries. SDK licensing does not grant rights to unpublished environments or third-party assets. Retain licenses supplied with any runtime or dependency. See [distribution notes](docs/distribution.md) and [what belongs in Git](docs/repository-boundary.md).
