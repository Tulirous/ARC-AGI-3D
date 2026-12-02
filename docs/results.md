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
