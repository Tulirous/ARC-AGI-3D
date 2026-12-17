# 查看自测结果

[![English](assets/en.svg)](results.md)

启动器默认将每次运行的结果写到 `.arc-agi3d/runs/` 下的新目录。若使用了 `--output`，请打开指定的目录。

| 要查看的内容 | 文件 |
|---|---|
| 无策略试跑的摘要与相机图片 | `probe.json`、`before-*.png`、`after-*.png` |
| 单局结果、已完成的调用次数及错误 | `report.json` |
| 模型、版本、任务、指令类别和预算 | `run.json` |
| 初始观测、动作、后续观测及 PNG | `trajectory.jsonl` |
| 整套 48 局的计划与汇总 | `suite.json`、`suite-report.json` |

## 单局

先查看 `report.json` 中的 `error` 和可选的 `cleanup_error`。若无错误，再核对 `result.status` 和 `result.success`。只有状态为 `success` 且成功标志为真才算成功。`failed` 和 `timeout` 都是有效终局，计入分母。

`client_call_limit` 表示用完策略调用预算时任务还在运行。连接出错、提前关闭或中断也可能导致记录不完整。保留原记录，排查后另建目录复测。

## 整套

`suite-report.json` 在每局后更新。`attempted` 是已尝试局数，`completed` 是有效终局数，`successes` 是成功局数，`failures` 包含失败和任务超时。未尝试局数等于 `48 - attempted`。

| 统计范围 | 普通指令 | 抽象指令 | 总成功率 |
|---|---:|---:|---|
| 公开自测 | 24 | 24 | 成功局数 ÷ 48 |
| 官方代测 | 48 | 48 | 成功局数 ÷ 96 |

仅当整套完整时报告总成功率。例如，48 局都已终局，成功 12 局，成功率为 25%。若有一局中断，请先报告 47/48 局完成和中断原因。

## 核对记录

当 48 局都有有效终局时，启动器会自动核对整套记录。手动核对时，安装与运行时相同版本的 SDK，将示例路径换成实际目录。整套目录只保留 SDK 生成的文件，额外笔记、图片和检查输出放在目录外。

```bash
arc-eval report runs/one
arc-eval verify-suite runs/public
```

`verify-suite` 离线核对任务计划、模型、运行包、预算、轨迹与终局。本地结果仍标记为 `unverified-local`。轨迹包含相机画面，分享前请先检查内容。

[申请官方代测](submissions.zh-CN.md) · [动作与预算](protocol.zh-CN.md)
