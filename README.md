# ARC-AGI-3D

**Benchmarking Task Execution from Abstract Goals in Simulated 3D Environments**

[Project website](https://tulirous.github.io/ARC-AGI-3D/) · [中文](README.zh-CN.md) · [Getting started](docs/quickstart.md) · [Evaluation protocol](docs/protocol.md) · [Official submissions](docs/submissions.md) · [Release status](docs/release-status.md)

ARC-AGI-3D studies how agents interpret goals, observe a 3D world, interact with objects and complete multi-step tasks. The benchmark contains 12 scenes × 4 difficulty levels, paired with Standard and Abstract descriptions: 48 task configurations and 96 independent condition tasks.

This repository contains the public Python client, evaluation utilities, policy examples, XPolicyLab adapter and project website. Scene implementation source is not distributed here. The environment is intended to be supplied as a separate, versioned runtime.

> **Public release scope (2026-12-11): Project website & paper first; full evaluation code and runtime packages coming soon.** The bilingual [project website](https://tulirous.github.io/ARC-AGI-3D/) is live, and the manuscript (updated with **ARC-AGI-3D v2** continuous MuJoCo 4.1 physics and full native robot control) is being prepared for arXiv release. The complete closed-source evaluation runtime, full 48-task legal-action certification, and official leaderboard submissions will open in a subsequent release. See [release status](docs/release-status.md) before attempting an evaluation.

## ARC-AGI-3D v2 Physics & Two Separate Tracks

ARC-AGI-3D v2 upgrades all 12 scenes × 4 difficulty levels (48 configurations) to **MuJoCo 4.1.0** with rigid-body dynamics and **IPC deformable cloth** in RF03, supporting full continuous native control (joint targets, base velocities, grippers, lift, and whole-body IK via a 50 Hz action-chunk API) across five mobile-manipulator embodiments (Unitree G1+Dex3, AlohaMini2, Quanta X1 Pro/G, Quanta X2 Lite/Pro). All 48 configurations have passed physical-property and resting-stability audits; full end-to-end continuous-control solvability certification remains ongoing. Paper scores remain strictly bound to the frozen `g1-f` high-level track.

| Track | Interface | Result interpretation |
|---|---|---|
| `g1-f` | Original EVAL / legacy F action protocol | Targets the frozen paper protocol; the headless candidate is not yet certified equivalent. |
| `mini2-sdk` | Robot SDK and XPolicyLab policy connection | Independent robot-control track; not interchangeable with G1/F scores. |

MuJoCo executes the physics and produces runtime RGB observations. The browser displays cached frames. XPolicyLab provides policy-side integration; ARC owns environment execution, task rules, allowed observations and scoring.

The release architecture runs scene generation, physics, task clocks, events, scoring and RGB sensors in the backend. The browser is an optional viewer. The development candidate supports this path; complete task and release acceptance remain pending, and the historical G1/Puppeteer path is retained as a paper-protocol reference.

## Browser scene preview

Run `python3 -m http.server 8000 --bind 127.0.0.1 --directory site` from the repository root. Open the [local scene viewer](http://127.0.0.1:8000/?lang=en#explore) and select **Explore in 3D**. The scene menu includes quality settings. The browser renders one static cutaway at a time. **Start playing** still opens the separate simulator.

## SDK setup

Python 3.10 or later is required. From this checkout:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
arc-eval doctor
arc-eval matrix --track g1-f --paper-transfer
```

`matrix` generates a plan; it does not run episodes. The G1 paper plan contains 144 stages and 120 scoring units. The 24 transfer-source L2 stages are not counted twice in the overall score. This command does not implement the complete H0 transfer runner.

Runtime-dependent commands and the exact policy contract are documented in [Getting started](docs/quickstart.md). The idle example checks the interface and does not solve tasks.

## Evaluation and official results

1. Develop and test your policy locally against a released runtime.
2. Preserve the exact code, model revision, configuration and episode report.
3. Submit reproducible inference materials for review.
4. Maintainers rerun the policy in the official environment and publish reviewed results.

An uploaded local score is not automatically an official score. Code, model access and harness settings must permit the official run. Keep API keys and private artifact credentials out of Git and public issues.

The intended runtime platform is Linux x86_64 with Docker. The public client can be installed separately from the simulator. Runtime-specific hardware requirements will be published with the validated image.

## Repository map

| Location | Contents |
|---|---|
| `src/arc_agi3d/` | Public client, episode runner, reporting and policy bridge |
| `XPolicyLab/` | Optional pinned upstream policy infrastructure (Git submodule) |
| `policy/`, `scripts/` | Policy service example, evaluation and runtime entry points |
| `env_cfg/eval/` | Editable single-task and independent-suite configurations |
| `runtime/` | Runtime release metadata; no private environment binaries in Git |
| `submissions/` | Machine-readable reproduction template |
| `examples/` | Minimal policy examples |
| `protocols/` | Versioned protocol metadata and XPolicyLab lock |
| `docs/` | Installation, protocol, submissions and release status |
| `site/` | Static project site and public release metadata |

## Paper and citation

The authors are preparing the final manuscript and arXiv submission separately. The project will add the verified paper URL and citation when author-confirmed metadata is available. No author list or arXiv identifier is inferred from the software account.

## Distribution

The SDK and runtime have different distribution boundaries. This repository does not grant rights to unpublished scene implementations or third-party assets. Retain the licenses supplied with any downloaded runtime or dependency. [Distribution notes](docs/distribution.md) describe the boundary and remaining checks.

See [what belongs in Git](docs/repository-boundary.md) for the upload boundary informed by RoboDojo and RoboTwin, [policy integration](docs/policy-integration.md) for the runnable XPolicyLab example, and [result formats](docs/results.md) for local evidence and official reruns.
