# 申请官方代测 · Request official evaluation

**[打开申请表 / Open the GitHub form](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)**

可直接申请，无需先跑本地 48 局。每份申请选一款机器人。若要同时参加两个控制层级，请分别申请。

You can apply without a local run. Choose one robot per request. To enter both control levels, submit a separate request for each.

| 控制层级 / Control | 机器人 / Robot | 申请选项 / Track |
|---|---|---|
| Semantic 语义控制 | G1/F | `g1-f` |
| Native 原生控制 | AlohaMini2 | `mini2-sdk` |
| Native 原生控制 | Quanta X1 Pro/G | `quanta-x1` |

## 准备材料 · What to provide

1. **模型 / Model**　模型名和准确版本，例如权重编号或 API 快照。Give the model name and exact checkpoint or API snapshot.
2. **策略 / Policy**　策略版本、入口函数、模型和代码的访问要求。Identify your policy revision, entry point and access requirements.
3. **复现步骤 / Reproduction**　依赖、硬件、推理设置、提示词用法、图像预处理、动作转换和外部工具。Describe dependencies, hardware, inference settings, prompt usage, image preprocessing, action mapping and external tools.

**GitHub Issue 公开可见。** 只提供公开资料，用 GitHub 账号联系。请勿提交密钥、私人链接、个人联系方式、保密提示词、权重或原始日志。受限材料只写所需权限，审核后与已确认身份的维护者私下协调。

**GitHub issues are public.** Use your GitHub handle and share public information only. Keep credentials, private URLs, contact details, confidential prompts, weights and raw logs out of the form. Describe restricted access requirements and coordinate privately with a verified maintainer after review.

## 提交之后 · After you apply

项目方先核对能否复现，再根据环境验收和资源安排代测。提交表单只登记申请，排期和成绩均需另行确认。支持可复现的 API 模型。

The team checks reproducibility and model access, including for API-backed models. Scheduling depends on runtime acceptance and available capacity. Registration does not start a run or guarantee a date or score.

官方从头运行 12 个场景 × 4 级 × 两种指令，共 **96 局**，其中公开 48 局也重新测试。全程使用同一模型版本、策略和机器人，每局清空记忆。只使用允许的[观测与动作](protocol.md)。自测结果只供参考。

The official evaluation runs **96 fresh episodes** across 12 scenes, four levels and two instruction types. This includes rerunning all 48 public episodes. Keep the model version, policy and robot fixed, clear memory between episodes and use only the permitted [observations and actions](protocol.md). Local results are optional context.

只有完整且审核通过的官方运行才可排名。Semantic 与 Native 分榜，两款 Native 机器人共榜，标明模型版本和机器人。任务失败及超时计入分母，中断另行复核。

Only complete, reviewed official runs qualify for ranking. Semantic and Native have separate leaderboards. Both Native robots share a leaderboard with the model revision and robot shown. Task failures and timeouts count toward the denominator. Interruptions receive separate review.

[查看计分方式 / Scoring](results.md) · [接入模型 / Connect a policy](policy-integration.md)
