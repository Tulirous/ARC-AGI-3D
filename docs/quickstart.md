# Getting started

The public SDK can be installed now from this checkout. Runtime evaluation requires a matching ARC environment service; the closed-source public runtime has not yet passed the complete release gate. Do not substitute an unrelated online viewer for the Agent endpoint.

## Install the client

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
arc-eval doctor
```

Python 3.10+ is required. The base client uses the Python standard library. XPolicyLab policy integration has separate dependencies and a pinned revision in `protocols/xpolicylab.lock.json`.

For the XPolicyLab example, initialize the pinned optional submodule and follow [policy integration](policy-integration.md). Updating to upstream `main` changes the dependency version and requires new compatibility checks.

```bash
git submodule update --init --recursive XPolicyLab
```

## Inspect a runtime

After starting a matching runtime using its release-specific instructions:

```bash
arc-eval doctor --endpoint http://127.0.0.1:4460
arc-eval catalog --endpoint http://127.0.0.1:4460
```

The client speaks to `/arc/v1` under the endpoint. `doctor` reports prerequisites and readiness information; a successful request alone does not certify task completion or release acceptance. There is no generic image-pull command until a validated runtime digest is published.

The runtime launcher reads `runtime/release.json`. It currently refuses to pull or start an unpublished image. After a reviewed image is published, use `python scripts/runtime.py pull` followed by `python scripts/runtime.py start`. Docker is only needed for the environment container, not to install the SDK, inspect a config or develop a policy.

## Configuration entry point

The files in `env_cfg/eval/` provide single-episode and independent-suite examples. Check a complete schedule without contacting a model or simulator:

```bash
python scripts/evaluate.py --config env_cfg/eval/mini2-sdk-independent.json --dry-run
```

Edit a copy with your exact model revision, policy or XPolicyLab URL, output directory and budget. Remove `--dry-run` to execute it. The supplied idle and echo policies verify the interface only. See [policy integration](policy-integration.md) for the runnable policy server and [result formats](results.md) for the outputs.

## Plan the task matrix

```bash
arc-eval matrix --track g1-f --paper-transfer
arc-eval matrix --track mini2-sdk
```

Without transfer, a matrix contains 96 independent condition tasks. The G1 paper matrix includes 24 L2→L3 chains, for 144 stages and 120 scored units. These commands print the plan only. Use `suite` below for independent tasks. The H0 note-transfer lifecycle remains separate integration work.

## Check a single episode

From the repository root, with a runtime that supports the selected track and task:

```bash
arc-eval run \
  --endpoint http://127.0.0.1:4460 \
  --track mini2-sdk --task RF01-L1 --condition standard --seed 42 \
  --policy examples.idle_policy:create \
  --model idle-wiring-check --model-revision local \
  --max-calls 3 --output runs/wiring-check

arc-eval report runs/wiring-check
```

The idle policy only checks input/output. It does not complete the task. An unsupported task, unavailable service or rejected action must remain a failure in the report. Do not interpret a packed local run as an official submission or score.

## Supply a policy

`--policy module:factory` loads a factory returning an object with `reset()` and `act(observation)`. Return the action format for the selected track. G1/F retains its original discrete commands; Mini2 uses the robot SDK action contract.

For Mini2, use `--xpl-url ws://HOST:PORT` instead of `--policy` to connect an XPolicyLab policy service. The selected profile is `arc-mini2-joint-v1`: two six-joint arms, normalized gripper commands (0 open, 1 closed), and ARC base/lift extensions. Do not interpret the gripper values as meters or assume a policy trained for another robot is compatible.

Install the official pinned XPolicyLab dependencies, including NumPy and OpenCV. The ARC adapter decodes PNG observations into RGB arrays before sending them to the policy; do not reinterpret those arrays as compressed PNG bytes.

Keep model dependencies and credentials in the policy environment. The environment manifest and [evaluation protocol](protocol.md) define which observations the policy may read.

## Optional viewer

World generation, physics, task clocks, incidents, RGB and scoring run in the local backend. A browser only displays an existing episode; it is optional for both tracks. In an interactive Python session:

```python
from arc_agi3d.client import ArcClient
client = ArcClient()
episode = client.create(track="mini2-sdk", task_id="RF03-L1", seed=42)
print(episode.viewer_url)  # Display locally; do not write this token-bearing URL to reports.
```

Open the returned URL while the episode is active. The viewer reads cached frames with its own credential; it does not step physics or trigger task events. Execute policy actions using the episode, then call `episode.close()` to release it. The historical G1 browser renderer remains a comparison artifact; its visuals are not claimed to match the new MuJoCo renderer.

## Run the independent suite

With a matching runtime and your installed policy:

```bash
arc-eval suite --endpoint http://127.0.0.1:4460 \
  --track mini2-sdk --seed 42 --policy my_policy:create \
  --model my-model --model-revision EXACT_REVISION \
  --max-calls 150 --output runs/mini2-independent
```

This runs 48 tasks × two conditions independently, creating a fresh environment and resetting the policy for each episode. The independent denominator is **96**, for either track. Select `--track g1-f` to use a G1 policy with its discrete actions. This command does not execute the paper's 24 transfer chains; the 144-stage/120-unit paper matrix remains separate. A partial suite, client error or missing episode does not become an official leaderboard result. Preserve every episode report and failure.

Package only a valid completed episode. The three-call wiring check intentionally ends at the client call limit and is not a submission.

```bash
arc-eval pack runs/completed-episode submission.zip
```

## 中文要点

当前可安装 SDK、检查配置、执行单回合和独立 `suite`；闭源运行包仍需通过正式发布验收。`suite` 每回合新建环境并重置策略，共 48 × 2 = 96 条独立条件；不含论文迁移链，不可用其替代 144 阶段/120 单元口径。不完整运行不能入榜。`matrix` 只输出计划，`idle_policy` 不解决任务。G1/F 与 Mini2 使用不同观测和动作协议。
