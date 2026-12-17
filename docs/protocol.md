# Evaluation protocol

The [SDK preview](quickstart.md) supports two control levels and three robot interfaces. Choose one robot per run. Record its environment build, physics, renderer, observations, action schema, task rules and scoring version together.

| Leaderboard | Robot | SDK track | Protocol | Local MuJoCo |
|---|---|---|---|---|
| Semantic | G1/F | `g1-f` | `arc-g1-headless-v1` | 3.3.7 |
| Native | AlohaMini2 | `mini2-sdk` | `arc-mini2-headless-v1` | 3.3.7 |
| Native | Quanta X1 Pro/G | `quanta-x1` | `arc-quanta-x1-headless-v1` | 4.1.0 |

AlohaMini2 and Quanta X1 Pro/G share one Native leaderboard. Entries identify the robot and protocol. Compare policies on the same robot and runtime when attributing differences to the model.

## Tasks and counts

| Scope | Configurations | Standard | Abstract | Total episodes |
|---|---:|---:|---:|---:|
| Optional public self-test | 6 scenes × 4 levels = 24 | 24 | 24 | 48 |
| Official evaluation | 12 scenes × 4 levels = 48 | 48 | 48 | 96 |

The public split `public-even-v1` covers RF02, RF04, RF06, RF08, RF10 and RF12 at L1–L4. The default `arc-eval matrix` lists these conditions for the selected track. With a matching runtime, `arc-eval suite` creates a fresh environment and resets the policy for each of the 48 episodes. Clear policy history, cached actions and any learned episode state between independent trials.

The team runs the entire 96-episode evaluation independently, including a fresh run of the public tasks. Official evaluation instances for the six odd-numbered scenes stay with the team. Public demonstrations already show all twelve scene families. A reserved evaluation instance does not imply that its scene, instructions or demonstration footage have never been seen.

## Observation and action boundary

The v0.1.0a5 preview uses `arc-live-20261217` to generate 320 × 240 RGB PNGs at each observation step. It draws the current simulated object and device poses from the robot's actual camera viewpoints. G1/F provides a single 16:9 view with black bars above and below. AlohaMini2 provides five views and Quanta X1 Pro/G provides seven. Record the browser version with the runtime and renderer when reproducing an experiment.

- **G1/F** uses discrete high-level actions and contextual F interaction. The candidate environment exposes RGB, the selected instruction, visible HUD data and action feedback. It withholds absolute coordinates, object IDs and private failure reasons.
- **Native** policies use the selected robot's permitted cameras and proprioception. Read sensor names, units and joint limits from the matching contract. Use a Python policy for either robot. The [XPolicyLab adapter](policy-integration.md) supports AlohaMini2 only.
- The policy may use only observations supplied by the evaluation protocol. Keep private task graphs, debug state, object ground truth and viewer data out of policy inputs. Abstract trials must not receive the Standard instruction through metadata, callbacks or stored history.
- An acknowledged command, an executed frame and an achieved task predicate are separate observations. A placement during an execution error belongs in diagnostics. Preserve both fields if a result reports success alongside an error.

## Timing, budgets and interruptions

Preserve each runtime's action costs, time limits and event rules. Record wall-clock time, simulation time and model waiting separately. Never infer private reasoning time from waiting time.

The Mini2 headless protocol advances task and incident clocks through actions at 50 control steps per simulated second. A chunk of 64 raw actions advances up to 1.28 seconds, stopping on termination. Rendering, inference and viewer polling add no task time. G1/F also uses an action-driven simulation clock. Record the actual control period and limits for the selected package.

Register the model revision, policy commit, prompts, dependencies, language, seed, repeats, sensor configuration and budgets. One seed and repeat define one suite. Preserve each attempt in a fresh directory, including interruptions. Separate infrastructure errors from policy failures and leave missing usage unknown. Start a separate series after changing the harness or judge.

## Reporting and verification

For each suite, the counts of successful tasks, failed tasks, task timeouts, incomplete attempts and unattempted conditions must add to the planned total. Use **48 for local testing** and **96 for official evaluation**. Pair Standard and Abstract on the same scene, level and seed. The denominator per instruction type is 24 locally and 48 officially. A complete suite may contain failures and task timeouts. If any record is missing or incomplete, report coverage and reasons and withhold the complete-suite success rate.

Use `arc-eval verify-suite runs/my-suite` to reconstruct a complete 0.1.0a5 public suite offline. The verifier checks the split, track, protocol, runtime digest, declared build metadata, model revision, budget and per-trial evidence. It cannot authenticate a runtime, hidden policy state or prior attempts. Keep sensor calibration, language and policy dependencies with the [reproduction materials](submissions.md). See [record checks](results.md).

## Official scores

[Register a request](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) for one control level and one robot. Local testing is optional. Only a maintainer-run evaluation under a frozen, accepted environment and a reviewed evidence record can produce an official score. Full support for each robot requires legal-action completion evidence and checks for failure, timeout, reset and L4 events. Certification remains pending.

## Historical G1/F paper protocol

`arc-eval matrix --track g1-f --paper-transfer` only prints the historical schedule. It does not grant runtime access to reserved tasks or execute transfer chains. The paper combines 96 independent stages and 24 L2→L3 chains for **144 execution stages**. Only the 24 target L3 stages add to the independent score, for **120 scoring units**.

In the historical H0 protocol, a source L2 need not succeed. Only the final valid same-chain notes transfer to the target. Reset the target environment, budget and history. The paper's `decision_hold` pauses task and event time while physics continues. Browser rendering, polling and the second scene view still require equivalence checks against the headless G1/F candidate.

## 中文要点

任选一个控制层级和一款机器人。Semantic 使用 G1/F。Native 可选 AlohaMini2 或 Quanta X1 Pro/G，两款机器人共榜，分别注明本体与协议。公开自测为 6 个偶数场景 × 4 级 × 两种指令，共 48 局。官方重新运行全部 12 个场景的 96 局，含公开部分。奇数场景的正式实例由官方另行封存，历史展示内容已公开。

v0.1.0a5 使用 `arc-live-20261217`，每次观测按仿真状态和机器人机位生成 320 × 240 RGB PNG。G1/F 为 1 路，保留 16∶9 视野和上下黑边，AlohaMini2 为 5 路，Quanta X1 Pro/G 为 7 路。复现时请一并记录浏览器版本。

每局独立重置。成功、任务失败、任务超时、未完成及未尝试五类合计应为自测 48 局或官方 96 局。离线核对只能检查本地记录的一致性。论文历史排程包含 144 个执行阶段和 120 个计分单元，两种现行评测均不含论文迁移链。
