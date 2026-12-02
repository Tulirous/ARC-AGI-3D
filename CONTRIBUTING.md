# Contributing to ARC-AGI-3D

Contributions to the public SDK, policy adapters, documentation and project site are welcome. This repository distributes the client-facing integration surface. Environment implementation, judging logic, private acceptance trajectories, credentials and internal deployment material belong outside this repository. Read [the repository boundary](docs/repository-boundary.md) before adding files.

For a bug, use the issue template and include the SDK commit, runtime release/digest if relevant, track, task/condition/seed, the smallest reproduction and a sanitized error. Keep the original failure record. Do not post tokens, viewer URLs, private task-state dumps, model API keys or unreleased environment sources.

For a change, describe the concrete problem and resulting behavior. Include the commands you ran and their results, with any remaining limits. Keep changes focused; do not change frozen protocols, scoring denominators or historical records to make a check pass. Environment changes and leaderboard updates require maintainer review and separate release evidence.

## Local checks

From the repository root:

```bash
python -m pip install -e .
python -m unittest discover -s tests
node site/check.mjs
```

Run the checks relevant to your change. Policy integration additionally needs the pinned XPolicyLab dependencies and a real client/server exchange; see [policy integration](docs/policy-integration.md). `python scripts/serve_policy.py --check` only loads the trusted example model and checks its interface. It does not test WebSockets, physics or task completion. A runtime-backed test requires a separately available matching runtime.

## Policy and result contributions

Provide an exact model/checkpoint revision, installation steps, weight download or access instructions, inference command, action conversion and dependency requirements. Label demonstration policies according to what they actually do. The echo and idle examples are wiring checks, not task-solving baselines.

An ARC integration does not automatically create an upstream XPolicyLab contribution. If contributing a general policy there, follow the [official XPolicyLab contribution guide](https://github.com/XPolicyLab/XPolicyLab/blob/e17e8b0934d193374a1aa16d90c9f0c64ca46d2e/CONTRIBUTING.md). To request an ARC leaderboard entry, follow [the ARC submission process](docs/submissions.md); local results alone do not establish an official score.

## Distribution

Only contribute code and assets you can redistribute under the declared terms. Preserve third-party attribution and license notices. Large weights, runtime images, generated run outputs and private configuration do not belong in Git. Runtime assets have their own distribution review; the SDK license does not grant rights to those assets.

中文：欢迎 SDK、策略适配、文档与主页贡献。不要提交环境源码、裁判真值、密钥、带 token 的 viewer 链接或私有验收轨迹。保留失败证据和冻结协议；入榜必须经过官方复跑审核。
