# 查看自测结果 · Read local results

启动器默认将每次运行写到 `.arc-agi3d/runs/` 下的新目录。手动使用 `arc-eval` 时，该目录由 `--output` 指定。The launcher creates a new directory under `.arc-agi3d/runs/` for each run. With `arc-eval`, use the directory you passed to `--output`.

| 找什么 / What to check | 文件 / File |
|---|---|
| 无策略试跑的摘要和相机图片 / Motion probe without a policy | `probe.json`, `before-*.png`, `after-*.png` |
| 单局是否终局、调用次数、错误 / Outcome, completed calls and errors | `report.json` |
| 模型、版本、任务、指令类别、预算 / Model, revision, task, condition and budget | `run.json` |
| 初始观测、动作、后续观测及 PNG / Initial observation, actions, later observations and PNGs | `trajectory.jsonl` |
| 整套 48 局计划与汇总 / Suite plan and totals | `suite.json`, `suite-report.json` |

## 单局 · One episode

先查 `error` 和可选的 `cleanup_error`。若无错误，再核对 `result.status` 和 `result.success`。只有 `success` 且成功标志为真才算成功。`failed` 和 `timeout` 都是有效终局，计入分母。

Check `error` and any `cleanup_error` first. For an error-free run, inspect `result.status` and `result.success`. A success requires status `success` and a true success flag. Both `failed` and `timeout` are valid terminal outcomes and count toward the denominator.

`client_call_limit` 表示用完策略调用预算时任务还在运行。连接出错、提前关闭或中断也可能导致记录不完整。保留原记录，排查后另建目录复测。

`client_call_limit` means the task was still running when the policy call budget ran out. Transport errors, early closure and interruptions can also leave incomplete attempts. Preserve the original record and retry in a fresh directory.

## 整套 · Full suite

`suite-report.json` 在每局后更新。`attempted` 是已尝试局数，`completed` 是有效终局数，`successes` 是成功局数，`failures` 包含失败和任务超时。未尝试局数等于 `48 - attempted`。

The suite report updates after each attempt. `attempted` counts attempts, `completed` counts valid terminal outcomes and `successes` counts successes. `failures` includes task failures and timeouts. Unattempted episodes equal `48 - attempted`.

| 统计范围 / Scope | 普通 / Standard | 抽象 / Abstract | 总成功率 / Overall success rate |
|---|---:|---:|---|
| 公开自测 / Local | 24 | 24 | 成功局数 ÷ 48 / successes ÷ 48 |
| 官方代测 / Official | 48 | 48 | 成功局数 ÷ 96 / successes ÷ 96 |

仅当整套完整时报告总成功率。例如，自测有 12 局成功，48 局都已终局，成功率为 25%。若有一局中断，应先报告 47/48 局完成和中断原因。

Report an overall rate only for a complete suite. For example, 12 successes among 48 terminal episodes gives 25%. With one interruption, report coverage of 47/48 and the reason instead.

## 核对记录 · Verify records

当 48 局都有有效终局时，启动器会自动核对整套记录。手动核对时，安装与运行时相同版本的 SDK，将示例路径换成实际目录。整套目录只保留 SDK 生成的文件，额外笔记、图片和检查输出放在目录外。

The launcher checks suites automatically once all 48 episodes reach valid terminal states. For a manual check, install the matching SDK version and replace these paths with yours. Keep extra files, notes and verification output outside the suite directory.

```bash
arc-eval report runs/one
arc-eval verify-suite runs/public
```

`verify-suite` 离线核对 48 局的任务、模型、运行包、预算、轨迹与终局。结果标记为 `unverified-local`。轨迹包含相机画面，分享前请先检查内容。

`verify-suite` checks the 48 tasks and conditions, model, runtime, budget, trajectories and outcomes offline. Local records remain `unverified-local`. Inspect trajectories before sharing because they contain camera images.

[申请官方代测 / Request official evaluation](submissions.md) · [动作与预算 / Actions and budgets](protocol.md)
