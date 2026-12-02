# Evaluation protocol

The environment, task, physics, renderer, observation interface and scoring implementation are versioned together. A result is comparable only within its declared protocol. G1/F paper reproduction and Mini2 robot SDK evaluations are separate tracks.

## Tasks and counts

| Unit | Count | Meaning |
|---|---:|---|
| Scene × level | 48 | 12 scenes × L1–L4 |
| Independent condition tasks | 96 | 48 Standard + 48 Abstract |
| G1 complete execution stages | 144 | 96 independent + 48 stages from 24 L2→L3 chains |
| G1 overall scoring units | 120 | 96 independent + 24 transfer-target L3 stages |

Transfer-source L2 is not counted again in Overall. A source L2 need not succeed for the approved H0 notes-only protocol: transfer only the final valid same-chain notes, then reset the target environment, budget and history. Producing a matrix is not implementing this execution lifecycle.

## Observation and action boundary

Policies may consume only the selected track's permitted observations. Mini2 exposes SDK images and proprioception. The G1 candidate exposes RGB, instruction, visible HUD quantities and discrete action feedback; it does not expose robot coordinates, object IDs or private failure reasons. A scene observer, debug endpoint, object ground truth or private task graph is not automatically an Agent observation. Abstract conditions must not receive the Standard description through metadata or callbacks.

G1/F uses the frozen discrete action vocabulary. The headless candidate executes real legacy physics with a private simulation clock and MuJoCo RGB; its polling/renderer differ from historical browser execution, and the historical second scene view is not yet certified. It is not currently certified as paper-equivalent. Mini2 controls the physical robot through validated SDK commands; action acknowledgment and commanded targets do not establish actual motion or task success. Robot camera count and calibration come from the robot descriptor, not scene-specific assumptions.

`arc-eval suite` executes the 96 independent tasks with a fresh environment and a policy reset for each episode. It does not run the transfer chains. Incomplete coverage is not a complete benchmark result.

## Timing, budgets and interruptions

Preserve the selected version's action costs, time limits and event rules. The historical `decision_hold` behavior pauses task and event time while physics continues. Record wall-clock time, game time and model waiting separately. Never reinterpret waiting time as model-private reasoning time.

The new `arc-mini2-headless-v1` candidate advances physics and task/incident clocks only through actions, at 50 control steps/s. Each raw action in a public chunk advances one control step; a 64-action chunk advances up to 1.28 simulation seconds, stopping on termination. Rendering, model inference and optional viewer polling add no task time. The G1 headless candidate also has an explicit action-driven simulation clock. This differs from the historical paper's `decision_hold`; the two must not be reported as the same frozen protocol.

Record model revision, harness, language, seed, repeat, budgets and all applicable versions. Infrastructure interruption and policy/task failure are distinct outcomes. Do not select the best of multiple attempts or overwrite a failed run. Missing usage remains unknown, not zero.

## Official scores

Local reports are self-test artifacts. Official results require a maintainer-run evaluation against the frozen release and a reviewed evidence record. Publish each track separately; neither successful loading nor a local grasp test certifies a complete task.

Mini2's formal target is all 48 configurations with both instruction conditions. A release cannot claim full support until legal-action completion trajectories and failure/timeout/reset/event checks exist for the declared scope.

## 中文要点

48 是任务配置数，96 是独立描述条件任务数。G1 完整论文协议为 144 执行阶段、120 计分单元；迁移源 L2 不重复计分。公开查看器不属于合法 Agent 观测。分数必须与环境、物性、动作、harness、预算和计时协议绑定，保留原始失败与 unknown 字段。
