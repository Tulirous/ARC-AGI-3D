# Local records and official results

Every episode writes three public files. Their schema names identify the current format; missing measurements remain absent rather than becoming zero.

| File | Contents |
|---|---|
| `run.json` (`arc-public-run-v1`) | SDK, track, task, condition, seed, model/revision, client call budget and runtime-reported manifest |
| `trajectory.jsonl` | Initial allowed observation, each attempted action chunk and returned allowed observation; camera PNGs are included |
| `report.json` (`arc-public-report-v1`) | Run manifest, completed call count, terminal result and an error category when execution is incomplete |

`verification` remains `unverified-local`. A task can legitimately terminate with `success: false` and no infrastructure error. A `client_call_limit`, transport failure or policy exception is an incomplete run. It is preserved but cannot be packaged as a completed episode. A timeout after an action request does not prove the action was unexecuted; the SDK never silently retries robot actions.

The only terminal task statuses are `success`, `failed`, and `timeout`. The close result must match the last observed terminal status, and its `success` value must be a boolean equal to whether the status is `success`. Missing or unknown observation states, contradictory close results, and keyboard/system interruptions remain incomplete; a cleanup response cannot turn an unfinished run into a completed score. An interruption while waiting for `close` is recorded before the original signal is re-raised, even when the initial observation was already terminal. An optional `cleanup_error` preserves the cleanup failure category separately from an earlier action error; it does not prove that the remote close was unexecuted, and no request is retried. `timeout` here is the runtime's task termination, not the client's inference budget or a network timeout. The call count measures acknowledged action chunks, not their individual physics steps.

`arc-eval pack` includes only those three files and `checksums.json`. It does not walk arbitrary user directories. It does not collect model weights, API keys or the runtime's privileged judge logs. Supply code and model access separately using [the submission template](../submissions/template.json).

Packaging checks that the run and embedded report manifests agree, that the trajectory contains the reported initial observation and complete action/observation pairs in order, and that its final observation matches the result. Non-finite numbers and duplicate JSON fields are rejected. These are consistency checks, not authentication: an edited local record and its checksums are never proof of an official score. Existing v1 records remain readable; only consistent, naturally completed records can be packaged.

An independent suite also writes `suite.json` and `suite-report.json`. It preserves all 96 expected condition tasks, attempted runs, terminal successes/failures, and incomplete runs. There is no best-attempt selection or automatic official leaderboard update. The G1 paper's transfer stages and 120-unit scoring are a separate protocol.

Each suite trial records its `trial_id` in the run manifest. A policy's `begin_episode` connection/setup failure belongs to that attempt, is recorded without raw exception messages, and does not silently remove the condition. An explicit interruption stops the suite after recording the interrupted attempt; the remaining planned conditions are not reported as attempted or failed.

Operators retain private judge traces, terminal reasons, raw event records and hash chains outside this repository. Official results require a maintainer rerun and review under an accepted immutable environment release.

## Paper results on the project site

`site/paper-results.json` records historical G1/F results transcribed from the author-supplied manuscript, Tables 2 and 5. Standard and Abstract each contain 48 independent conditions. Independent combines those 96 conditions; Overall adds the 24 transfer-target L3 scoring units. The experiments use seed 42 and one scored run per condition. The separate human reference from Table 6 covers 960 independent attempts by 20 participants.

These figures do not populate `site/release.json` or certify a new runtime. The site labels them as paper results and keeps the official G1/F and Mini2 rerun boards separate. PDF source hash and table/page references are recorded with the data; figure provenance is in `site/assets/paper-provenance.json`.

主页的论文结果保留 48 / 96 / 120 的不同分母；人类参考单列为 960 次独立任务尝试。论文历史成绩不自动成为新运行包或 Mini2 的官方复跑成绩。
