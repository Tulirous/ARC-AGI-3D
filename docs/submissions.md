# Request official evaluation

[![中文](assets/zh-CN.svg)](submissions.zh-CN.md)

**[Open the GitHub request form](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)**

You can apply without a local run. Choose one robot per request. To enter both control tracks, submit a separate request for each.

| Control track | Robot | Track ID |
|---|---|---|
| High-Level | Unitree G1 | `g1-f` |
| Native | AlohaMini2 | `mini2-sdk` |
| Native | Quanta X1 Pro/G | `quanta-x1` |

## What to provide

1. **Model.** Give the model name and exact checkpoint or API snapshot.
2. **Policy.** Identify your policy revision, entry point and access requirements.
3. **Reproduction.** Describe dependencies, hardware, inference settings, prompt usage, image preprocessing, action mapping and external tools.

**GitHub issues are public.** Use your GitHub handle and share public information only. Keep credentials, private URLs, contact details, confidential prompts, weights and raw logs out of the form. Describe restricted access requirements and coordinate privately with a verified maintainer after review.

## After you apply

The team checks reproducibility and model access, including for API-backed models. Scheduling depends on runtime acceptance and available capacity. Registration does not start a run or guarantee a date or score.

The official evaluation runs **96 fresh episodes** across 12 scenes, four levels and two instruction types. This includes rerunning all 48 public episodes. Keep the model version, policy and robot fixed, clear memory between episodes and use only the permitted [observations and actions](protocol.md). Local results are optional context.

Only complete, reviewed official runs qualify for ranking. High-Level and Native have separate leaderboards. Both Native robots share a leaderboard with the model revision and robot shown. Task failures and timeouts count toward the denominator. Interruptions receive separate review.

[Scoring](results.md) · [Connect your model](policy-integration.md)
