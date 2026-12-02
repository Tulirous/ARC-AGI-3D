# Official evaluation submissions

Formal submissions open after the runtime and task acceptance gate passes. The website's `release.json` will provide the active entry point. The issue template in this repository prepares the information needed for review; creating an issue does not mean an evaluation has started.

## Submit reproducible materials

Start with [`submissions/template.json`](../submissions/template.json); fill it in alongside the human-readable issue template. Keep the exact evaluation config and dependency lock with your policy source. Provide:

- Track, environment release, protocol, tasks, conditions and seed/repeat configuration.
- Public policy/harness source URL and exact commit SHA, including prompts and action conversion code.
- Model name and exact checkpoint/revision; weights download instructions or an accessible model/API configuration.
- Installation instructions, inference command, required hardware and dependency versions.
- A local report, complete episode artifacts and a clear list of known failures or deviations.
- Contact information and any private-access requirements, without including credentials.

An ARC submission may use a locally available model or an API-backed model when the official evaluator can reproduce its declared inference setup. This is ARC's submission policy; it does not imply that another benchmark accepts the same model-access arrangement.

## Review and rerun

Maintainers check compatibility, allowed observations, the submitted code and access requirements. They run the policy in an isolated instance of the official frozen environment, preserve raw evidence, and record the actual model and environment versions. A reviewed score is then published with its report. Failed or incomplete runs are not promoted to official scores.

Initial scheduling is manual. Queue priority and a completion date are not guaranteed by an issue submission. There is no automatic scoring API that converts an uploaded local score into a verified result.

## Protect credentials

Do not put API keys, private download tokens or account passwords in issues, repository files, commands copied into reports or submission archives. Describe what access is required; maintainers arrange an appropriate private channel after review. Public archives must not contain hidden task-state captures or unrelated local files.

## References

The process follows the separation between local development and official rerun used by [RoboDojo](https://robodojo-benchmark.com/doc/usage/robodojo-submission/) and the reproducible policy integration described in [RoboTwin's XPolicyLab documentation](https://robotwin-platform.github.io/doc/usage/xpolicylab.html). ARC retains its own task protocol and distribution terms.

## 中文要点

正式提交需要准确代码版本、模型访问方式、配置、复现命令和本地报告。官方在固定环境中复跑并审核后上榜；本地分数不会自动认证。密钥不进入公开 issue 或提交包。首版人工调度，正式受理入口将在发布验收后开放。
