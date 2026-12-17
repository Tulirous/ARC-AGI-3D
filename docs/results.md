# Read local results

[![中文](assets/zh-CN.svg)](results.zh-CN.md)

The launcher creates a fresh directory under `.arc-agi3d/runs/` by default. If you used `--output`, open the path you specified.

| What to check | File |
|---|---|
| Motion probe without a policy | `probe.json`, `before-*.png`, `after-*.png` |
| Episode outcome, completed calls and errors | `report.json` |
| Model, revision, task, condition and budget | `run.json` |
| Initial observation, actions, later observations and PNGs | `trajectory.jsonl` |
| Plan and totals for all 48 episodes | `suite.json`, `suite-report.json` |

## One episode

Check `error` and any `cleanup_error` in `report.json` first. For an error-free run, inspect `result.status` and `result.success`. A success requires status `success` and a true success flag. Both `failed` and `timeout` are valid terminal outcomes and count toward the denominator.

`client_call_limit` means the task was still running when the policy call budget ran out. Transport errors, early closure and interruptions can also leave incomplete attempts. Preserve the original record and retry in a fresh directory.

## Full suite

`suite-report.json` updates after each attempt. `attempted` counts attempts, `completed` counts valid terminal outcomes and `successes` counts successes. `failures` includes task failures and timeouts. Unattempted episodes equal `48 - attempted`.

| Scope | Standard | Abstract | Overall success rate |
|---|---:|---:|---|
| Local | 24 | 24 | successes ÷ 48 |
| Official | 48 | 48 | successes ÷ 96 |

Report an overall rate only for a complete suite. For example, 12 successes among 48 terminal episodes gives 25%. With one interruption, report coverage of 47/48 and the reason instead.

## Verify records

The launcher checks suites automatically once all 48 episodes reach valid terminal states. For a manual check, install the matching SDK version and replace these paths with yours. Keep extra files, notes and verification output outside the suite directory.

```bash
arc-eval report runs/one
arc-eval verify-suite runs/public
```

`verify-suite` checks the episode plan, model, runtime, budget, trajectories and outcomes offline. Local records remain `unverified-local`. Inspect trajectories before sharing because they contain camera images.

[Request official evaluation](submissions.md) · [Actions and budgets](protocol.md)
