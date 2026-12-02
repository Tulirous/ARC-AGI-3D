# Local records and official results

Every episode writes three public files. Their schema names identify the current format; missing measurements remain absent rather than becoming zero.

| File | Contents |
|---|---|
| `run.json` (`arc-public-run-v1`) | SDK, track, task, condition, seed, model/revision, client call budget and runtime-reported manifest |
| `trajectory.jsonl` | Initial allowed observation, each attempted action chunk and returned allowed observation; camera PNGs are included |
| `report.json` (`arc-public-report-v1`) | Run manifest, completed call count, terminal result and an error category when execution is incomplete |

`verification` remains `unverified-local`. A task can legitimately terminate with `success: false` and no infrastructure error. A `client_call_limit`, transport failure or policy exception is an incomplete run. It is preserved but cannot be packaged as a completed episode. A timeout after an action request does not prove the action was unexecuted; the SDK never silently retries robot actions.

`arc-eval pack` includes only those three files and `checksums.json`. It does not walk arbitrary user directories. It does not collect model weights, API keys or the runtime's privileged judge logs. Supply code and model access separately using [the submission template](../submissions/template.json).

An independent suite also writes `suite.json` and `suite-report.json`. It preserves all 96 expected condition tasks, attempted runs, terminal successes/failures, and incomplete runs. There is no best-attempt selection or automatic official leaderboard update. The G1 paper's transfer stages and 120-unit scoring are a separate protocol.

Operators retain private judge traces, terminal reasons, raw event records and hash chains outside this repository. Official results require a maintainer rerun and review under an accepted immutable environment release.

## Paper results on the project site

`site/paper-results.json` records historical G1/F results transcribed from the author-supplied manuscript, Tables 2 and 5. Standard and Abstract each contain 48 independent conditions. Independent combines those 96 conditions; Overall adds the 24 transfer-target L3 scoring units. The experiments use seed 42 and one scored run per condition. The separate human reference from Table 6 covers 960 independent attempts by 20 participants.

These figures do not populate `site/release.json` or certify a new runtime. The site labels them as paper results and keeps the official G1/F and Mini2 rerun boards separate. PDF source hash and table/page references are recorded with the data; figure provenance is in `site/assets/paper-provenance.json`.

主页的论文结果保留 48 / 96 / 120 的不同分母；人类参考单列为 960 次独立任务尝试。论文历史成绩不自动成为新运行包或 Mini2 的官方复跑成绩。
