# Local records and official results

A completed local episode has three public files. The SDK also records incomplete attempts. If setup fails before the first observation, a trajectory or runtime manifest may be absent. Missing measurements remain unknown.

| File | Contents |
|---|---|
| `run.json` (`arc-public-run-v1`) | SDK, split, track, task, condition, seed, model/revision, client call budget and runtime-reported manifest |
| `trajectory.jsonl` | Initial allowed observation, attempted action chunks and returned observations, including camera PNGs when provided |
| `report.json` (`arc-public-report-v1`) | Run manifest, acknowledged call count, terminal result, error category and SHA-256 of the recorded trajectory when available |

## Reading an outcome

All local records have `verification` set to `unverified-local`. Check the report's `error` and optional `cleanup_error` **before** interpreting its result. A completed attempt requires explicit `error: null`, no cleanup error and agreement between the final observation and close result. Only three task outcomes qualify.

| Final status | Required close `success` | Count |
|---|---|---|
| `success` | `true` | Completed success |
| `failed` | `false` | Completed failure |
| `timeout` | `false` | Completed failure due to the runtime task limit |

A client call limit, policy failure, transport error or contradictory response makes the attempt incomplete, even if cleanup returns success. The SDK records keyboard and system interruptions before re-raising them, including interruptions during close. A separate `cleanup_error` can preserve a second failure. A network timeout leaves execution uncertain. The SDK never automatically retries actions or close requests. One acknowledged action chunk counts as one call, regardless of how many physics steps ran.

## Recording and packaging

The runner checks `track`, `task_id`, `condition` and `seed` wherever the runtime manifest, observations or close result echo them. It checks observations before passing them to the policy. Omitted fields provide no evidence of a match. The SDK rejects duplicate JSON keys and non-finite numbers on the wire and when packaging. Action chunks must contain 1–5 nonempty objects for G1/F or 1–64 for either Native robot. G1 actions must specify a nonempty string `type`. The gateway retains responsibility for detailed command validation and execution.

`arc-eval pack` includes only those three files and `checksums.json`. It checks manifest agreement including JSON types, the number and order of action/observation pairs and the terminal outcome. Starting with SDK 0.1.0a3, the runner hashes the exact trajectory bytes as it records them. Packing compares those bytes with `report.json`’s `trajectory_sha256`, catching accidental substitutions even when two episodes have the same call count and status. SDK 0.1.0a1 and 0.1.0a2 records can omit the digest. Since 0.1.0a4, packaging requires a task in the public split even for earlier records. Packaging validates one line at a time and uses temporary storage for large traces. Allow free temporary space up to the size of the uncompressed trace.

Checksums detect inconsistent files. Anyone able to edit all records can also regenerate checksums. Keep credentials outside all public records. Describe code and model access separately in the [evaluation request](submissions.md). Local reports are optional.

## Independent suites

A public suite writes `suite.json` and `suite-report.json`. Both identify `public-even-v1`, which contains **48 planned conditions** for one robot. The six even-numbered scenes each have four levels and two instruction types. Attempted trials are the sum of successes, completed failures and incomplete attempts. The G1 paper's transfer stages and 120-unit scoring use a separate protocol.

The first valid terminal episode establishes `runtime_binding_sha256`. The SDK hashes declared runtime fields `build`, `protocol`, `protocols`, `task_protocols`, `renderer`, `dependencies`, `scoring`, `paper_equivalent`, `python_abi`, `node`, `v8` and keys ending in `_sha256`. It uses Python `json.dumps` with sorted keys, ASCII escaping and compact separators. A null digest means that none of these fields were available. If a later completed episode has a different binding, its suite record receives `runtime_binding_mismatch` and counts as incomplete. The original episode report remains intact. Consistently absent metadata cannot establish a common build.

Each trial records its `trial_id` in the run manifest. A policy's `begin_episode` setup failure belongs to that attempt and is recorded without raw exception messages. An explicit interruption stops the suite after recording the interrupted attempt. Remaining conditions stay unattempted.

The team retains private judge traces, terminal reasons, raw event records and hash chains outside this repository. Official results require a fresh run of **all 96 conditions**, including the 48 public conditions, followed by review under an accepted immutable environment release. Self-reported scores contribute no points.

## Checking a complete suite offline

Run the following from an environment with the matching SDK installed. Keep anything you save from this check outside the suite directory.

```sh
arc-eval verify-suite runs/my-suite
```

The command only reads local files. It never loads a policy, starts a runtime or contacts the network. Exit code 0 means that the available local records agree, even if every task failed. The JSON output includes `verification` set to `unverified-local`, `official` set to `false`, separate success, failure and task timeout counts in `status_counts`, and the model, protocol, seed, budget and runtime identifiers. A missing or inconsistent record produces exit code 2.

The 0.1.0a5 verifier requires a fresh independent public suite from SDK 0.1.0a5 with an explicit model name and revision. Use the matching SDK to verify archived 0.1.0a4 suites. Keep those records separate from runs with `arc-live-20261217`. Historical 96-condition suites use a different split.

Keep just the plan, summary and 48 numbered trial directories at the root, with exactly the three public run files in each directory. Extra attempts, links and unrelated files are rejected. The verifier rebuilds the canonical matrix, checks every manifest and trajectory, reconstructs the ordered trial ledger and compares the entire saved summary. Incomplete attempts remain useful for diagnosis and prevent a complete-suite check from passing.

Each runtime manifest must echo the selected track, task, condition and seed. The verifier also requires one common `runtime_core_sha256` of 64 lowercase hexadecimal characters and a matching runtime binding. The track protocol must match [the release manifest](../runtime/release.json). The SDK pins `arc-g1-headless-v1` for G1/F, `arc-mini2-headless-v1` for AlohaMini2 and `arc-quanta-x1-headless-v1` for Quanta X1 Pro/G. A runtime may declare the protocol directly or use `protocols` or `task_protocols` maps. The umbrella name `arc-headless-candidate-v1` alone is insufficient. All supplied declarations must agree.

The plan, summary and each run share one random `suite_id`. Each ledger entry binds its report through `report_sha256`, and the output `suite_sha256` covers the JSON array of the plan and reconstructed summary. Both use the same sorted, ASCII-escaped compact JSON encoding as the runtime binding. Only the trajectory digest covers raw file bytes. These checks cannot establish the origin of a runtime or detect coordinated rewriting of all evidence.

## Paper results on the project site

`site/paper-results.json` records historical G1/F results transcribed from the author-supplied manuscript, Tables 2 and 5. Standard and Abstract each contain 48 independent conditions. Independent combines those 96 conditions; Overall adds the 24 transfer-target L3 scoring units. The experiments use seed 42 and one scored run per condition. The separate human reference from Table 6 covers 960 independent attempts by 20 participants.

These figures do not populate `site/release.json` or certify a new runtime. The site labels them as paper results and keeps the official Semantic and Native boards separate. Both Native robots share a board with the robot identified in each entry. The data records the source PDF hash and references. Figure provenance is in `site/assets/paper-provenance.json`.

SDK 0.1.0a5 在本地核对同版本的 48 条公开自测记录。旧记录请用对应版本的 SDK 核对。官方重测全部 96 局，独立审核后分 Semantic 和 Native 两榜报告。主页论文历史结果保留 48、96、120 的不同分母，人类参考单列为 960 次独立任务尝试。
