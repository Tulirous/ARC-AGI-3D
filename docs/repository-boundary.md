# What belongs in this repository

This is the public integration and evaluation repository. The private simulator and task implementation are built and reviewed separately.

| Content | Destination |
|---|---|
| SDK, allowed observation/action contracts, XPolicyLab adapter | `src/arc_agi3d/`, `protocols/` |
| Pinned upstream policy infrastructure | `XPolicyLab/` Git submodule; retain upstream licensing |
| Example policy and policy-server startup | `policy/`, `scripts/serve_policy.py` |
| Single-task/full-suite config and dry-run entry point | `env_cfg/eval/`, `scripts/evaluate.py` |
| Runtime version/download metadata and launcher | `runtime/release.json`, `scripts/runtime.py` |
| Reproduction template, report format and contribution instructions | `submissions/`, `docs/`, `CONTRIBUTING.md` |
| Project site, task introductions, reviewed result links | `site/` |
| Private world generation, task rules, judge truth, native build inputs | Private engineering project only |
| Compiled environment, redistributable assets and their notices | Versioned runtime image after acceptance; not Git blobs |
| Checkpoints and approved demonstration datasets | External artifact storage with hashes and download instructions |
| Raw experiments, failures, judge logs, deployment backups | Private evidence storage; publish only reviewed summaries/artifacts |
| Credentials, machine calibration, local controllers and private configs | Never in the public repository |

The installation and policy/evaluation workflow draws on [RoboTwin's repository](https://github.com/RoboTwin-Platform/RoboTwin), [its XPolicyLab guide](https://robotwin-platform.github.io/doc/usage/xpolicylab.html), and [RoboDojo's submission process](https://robodojo-benchmark.com/doc/usage/robodojo-submission/). Both upstream projects expose simulator implementation as part of their own distribution. ARC keeps its task implementation private; copying their source-publication boundary would change this project's chosen release model.

RoboTwin keeps task/evaluation configuration and scripts in Git, pins XPolicyLab as a submodule, and downloads large environment assets separately. ARC follows those organizational ideas while retaining its own simulator, action extensions, description conditions and scoring. ARC's submitter supplies exact inference code and model access for an official rerun; opening a local score report cannot certify it.

Preparation commits may be public before runtime acceptance. A repository URL is not a runtime download or a claim that every task has a certified legal-action solution. The published runtime manifest must contain an immutable image digest and acceptance evidence before its launch script will run.
