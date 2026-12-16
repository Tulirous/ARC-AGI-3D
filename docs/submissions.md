# Official evaluation requests · 申请官方全量代测

[Open a request on GitHub · 在 GitHub 登记](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)

**GitHub Issues are public.** Use a GitHub handle for contact. Never post keys, passwords, tokens, personal details, private links or confidential weights, code, prompts or logs. For restricted material, describe the access requirement only. Arrange access privately with a verified maintainer after review.

**申请公开可见。** 用 GitHub 账号联系。请勿提交密码、令牌、个人联系方式、私有下载链接、未公开的权重、提示词或日志。私有材料只写明所需权限，审核后与已确认身份的项目维护者另行安排。

## Scope · 评测范围

| Mode | Robot | Local preview · 本地自测 | Official run · 官方代测 |
|---|---|---:|---:|
| Semantic | G1/F | 48 | 96 |
| Native | AlohaMini2 or Quanta X1 Pro/G | 48 | 96 |

Each request selects one control level and one robot. A model can enter both levels through separate requests. The two Native robots share one leaderboard, which identifies the model and robot used in each run. Keep the chosen robot and policy fixed throughout the run.

Local testing is optional. Maintainers run 12 scenes × 4 levels × 2 instruction types afresh, **including all six downloadable scenes**. All 96 episodes count toward overall task completion. Standard and Abstract each use 48 episodes. The public and reserved subsets each contain 48 episodes of that same run. Do not add these breakdowns together. Local scores never replace official episodes. The paper's transfer chains are outside this protocol.

每次申请选择一个层级与一款机器人。两款 Native 机器人共榜，标明模型名称、版本和使用的机器人。自测可选。项目方从头运行全部 12 场景，每个场景 L1–L4，普通与抽象各 48 局，共 96 局。偶数场景也由官方重测。总体完成率按官方成功局数除以 96 计算。按指令和按场景拆分是同一批数据的两种统计方法。

## What happens next · 后续流程

1. Register the model, revision, robot, policy revision and reproduction steps. Optionally use [the metadata template](../submissions/template.json) to prepare your materials.
2. A maintainer reviews the system, inference requirements and allowed observations. The reproduction materials must cover prompts, preprocessing, action mapping, model access, dependencies and hardware. API-backed models are eligible when the evaluation team can reproduce their setup.
3. Scheduling is manual and depends on environment acceptance, access and capacity. Registration is open. A submission does not start a job, guarantee a date or confer a score.
4. The team runs approved systems in an isolated, versioned setup. Task failures and timeouts remain in the denominator. Infrastructure interruptions are reviewed separately. Incomplete runs stay unranked. After review, publishable results identify their model, robot, protocol and report.

登记后，项目方核对模型、推理依赖、策略及复现条件。环境通过验收后再安排完整评测。提交申请不会自动启动任务。任务失败与超时保留在分母中，基础设施中断另行复核，未完成的整套评测不排名。正式排名尚未开放。

The public [website](https://tulirous.github.io/ARC-AGI-3D/) shows demonstrations of all twelve scene families. The six odd-numbered scene families have public examples. Official test instances must be frozen separately from those demonstrations before certification.
