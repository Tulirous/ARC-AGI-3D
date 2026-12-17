# What belongs in this repository

This is the public integration and evaluation repository. The private simulator and task implementation are built and reviewed separately.

| Content | Destination |
|---|---|
| SDK, allowed observation/action contracts, XPolicyLab adapter | `src/arc_agi3d/`, `protocols/` |
| Pinned upstream policy infrastructure | `XPolicyLab/` Git submodule; retain upstream licensing |
| Example policy and policy-server startup | `policy/`, `scripts/serve_policy.py` |
| Single-task and 48-episode public suite configurations, dry-run entry point | `env_cfg/eval/`, `scripts/evaluate.py` |
| Public camera renderer and per-file hashes | `runtime/renderer/`, `runtime/preview.json`. Download the six visual scene packs with the runtime. |
| Certified image metadata and launcher | `runtime/release.json`, `scripts/runtime.py` |
| Reproduction template, report format and contribution instructions | `submissions/`, `docs/`, `CONTRIBUTING.md` |
| Project site, task introductions, reviewed result links | `site/` |
| Reviewed static visual scene previews: 8 MiB each; only RF01, RF03, RF06 and RF10 may use 16 MiB | Only `site/assets/scenes/rf01.glb`–`rf12.glb`, bound by `scene-manifest.json` |
| Private world generation, task rules, judge truth, reserved evaluation instances, native build inputs | Private engineering project only |
| Compiled environment, redistributable assets and their notices | [Versioned release assets](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) for the public split, outside the Git tree |
| Checkpoints and approved demonstration datasets | External artifact storage with hashes and download instructions |
| Raw experiments, failures, judge logs, deployment backups | Private evidence storage; publish only reviewed summaries/artifacts |
| Credentials, machine calibration, local controllers and private configs | Never in the public repository |

The installation and policy/evaluation workflow draws on [RoboTwin's repository](https://github.com/RoboTwin-Platform/RoboTwin), [its XPolicyLab guide](https://robotwin-platform.github.io/doc/usage/xpolicylab.html), and [RoboDojo's submission process](https://robodojo-benchmark.com/doc/usage/robodojo-submission/). Both upstream projects expose simulator implementation as part of their own distribution. ARC keeps its task implementation private; copying their source-publication boundary would change this project's chosen release model.

RoboTwin keeps task/evaluation configuration and scripts in Git, pins XPolicyLab as a submodule, and downloads large environment assets separately. ARC follows those organizational ideas while retaining its own simulator, action extensions, description conditions and scoring. ARC's submitter supplies exact inference code and model access for an official rerun; opening a local score report cannot certify it.

The [quickstart](quickstart.md) lists available Linux development packages. Public self-tests cover the six even-numbered scenes only. The team keeps official evaluation instances for the odd-numbered scenes separate even though all twelve scene families appear in demonstration materials. Official evaluation runs all 96 episodes afresh.

Preview archives and a certified Docker image have separate release paths. The image launcher requires an immutable image digest and acceptance evidence. Publishing preview files does not certify the full evaluation or legal-action solutions for every task.

The homepage's interactive previews are a narrow visual-asset exception. The twelve GLBs can be downloaded and inspected by visitors. They contain static meshes, transforms, materials and embedded images; they do not contain the scene generator, physics configuration, task state machine, action logic or judge truth. A preview is neither a runnable environment nor an allowed Agent observation source. It does not certify physical fidelity or task completion.

The preview manifest binds every filename to its SHA-256 and byte count. The four named size exceptions preserve the reviewed texture detail and all geometry; they do not raise the limit for other scenes or allow other model paths. `scripts/check_public_tree.py` rejects private metadata, object names, animation/camera/skeleton data, unreviewed extensions and external resources. Raw exports, source models, WorldSpec files and trajectories remain private. `node site/check.mjs` runs the same preview-content checks; it requires Python 3 as well as Node. Publishing a visual export does not change the closed runtime boundary or grant broader rights to the underlying third-party assets.
