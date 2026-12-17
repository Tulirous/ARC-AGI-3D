# ARC-AGI-3D

**在三维仿真环境中评测从抽象目标到任务执行的能力**

[项目主页](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) · [English](README.md) · [快速开始](docs/quickstart.md) · [评测协议](docs/protocol.md) · [发布状态](docs/release-status.md)

ARC-AGI-3D 评测智能体如何在三维仿真场景中理解指令、观察环境并完成多步骤任务。每关分别用普通指令（Standard）和抽象指令（Abstract）独立评测。

| 参与方式 | 每个模型与机器人组合的评测范围 |
|---|---|
| [下载与自测指南](docs/quickstart.md) · [v0.1.0a5 预览版](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) | **48 局**。6 个偶数编号场景 × 4 级 × 2 种指令。自测可选。 |
| [申请官方代测](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) · [申请说明](docs/submissions.md) | **96 局**。官方从头运行全部 12 个场景，公开部分也会重测。榜单只采用经审核的官方实测成绩。 |

现可登记代测申请。团队先核对复现材料，待复现检查和运行环境验收通过后再安排评测。**GitHub 申请内容公开**，请勿填写密钥、令牌、密码或附上私有文件。

## 选择控制层级

| 榜单 | 机器人 | SDK 参数 | 本地预览版 |
|---|---|---|---|
| Semantic 语义控制 | G1/F | `g1-f` | 高层动作与 F 上下文交互，MuJoCo 3.3.7 |
| Native 原生控制 | AlohaMini2 | `mini2-sdk` | 机器人控制指令，可选 [XPolicyLab 适配器](docs/policy-integration.md)，MuJoCo 3.3.7 |
| Native 原生控制 | Quanta X1 Pro/G | `quanta-x1` | 机器人专用控制指令，独立 MuJoCo 4.1.0 运行包 |

每份申请选择一个控制层级和一款机器人。两款原生机器人共用 Native 榜，每条成绩注明所用机器人。请分别保留机器人配置、模型版本及[回合记录](docs/results.md)。

## v0.1.0a5 本地自测画面

[Linux 自测包](docs/quickstart.md)的三个接口各 48 局均使用 `arc-live-20261217`。每次观测按机器人当前机位生成 320 × 240 RGB 图像。G1/F 为 1 路，保留 16∶9 视野和上下黑边。AlohaMini2 为 5 路，Quanta X1 Pro/G 为 7 路。

运行包使用从 24 关导出的场景资源，按仿真状态实时更新物体位置和朝向，再用新版 `look.js` 处理光照和画面。材质、突发事件特效及分辨率可能与网页不同。请在 Ubuntu 24.04 x86_64 上安装近期版本的 Google Chrome 或 Chromium，使用能正常开启浏览器沙箱的非 root 账户运行。SwiftShader 在本机使用 CPU 渲染，无需 GPU 或外部服务。

## 在浏览器中预览场景

在仓库根目录运行 `py -3 -m http.server 8000 --bind 127.0.0.1 --directory site`，打开[本地三维预览](http://127.0.0.1:8000/?lang=zh#explore)，点击“探索三维场景”。左上角菜单可以切换场景和画质。浏览器只加载所选的静态模型。原有“开始试玩”仍会打开远程仿真页面。详见[渲染和资源预算](docs/browser-rendering.md)。

## 无需仿真器即可试用 SDK

在仓库根目录使用 Python 3.10 或更新版本执行下列命令。检查环境与生成计划无需 Docker 或模型。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e .
arc-eval doctor
arc-eval matrix --track g1-f
arc-eval matrix --track mini2-sdk
arc-eval matrix --track quanta-x1
```

未指定端点时，`doctor` 检查本机依赖，`runtime_verified` 保持 false。每条 `matrix` 命令列出 48 局自测计划。实际运行策略还需要配套仿真器。开发包面向 Linux x86_64、CPython 3.12 和 Node.js 22.18.0，当前可用包、依赖和启动命令以[快速开始](docs/quickstart.md)为准。

配套运行环境启动后，`arc-eval suite` 可运行公开自测集。`arc-eval verify-suite` 在本地离线核对 48 条记录。预览版尚未完成整关验收，本地记录不能直接入榜。

## 公开演示和论文结果

可在主页[探索三维场景](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#explore)、[试玩 G1/F](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#demo)或[观看 Quanta 回放](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#rollouts)。主页使用展示版本，6 个奇数场景的正式评测实例由官方另行封存。网页试玩地址无法用作 SDK 端点。

[布料回放](site/assets/engine/rf03.mp4)展示 AlohaMini2 在独立 MuJoCo 4.1.0 开发环境中的单次抓取技能。Quanta 演示使用了仿真真值。两类演示均不计入模型自主评测成绩。

[论文历史结果](https://tulirous.github.io/ARC-AGI-3D/?lang=zh#leaderboard)沿用冻结的 G1/F 协议。`arc-eval matrix --track g1-f --paper-transfer` 仅列出论文的 144 个执行阶段和 120 个计分单元。本地自测与官方代测均不执行论文的 24 条迁移链。论文链接和引用信息待确认。

## 仓库导航

| 位置 | 内容 |
|---|---|
| [src/arc_agi3d](src/arc_agi3d/) | 客户端、回合执行器、报告与策略接入 |
| `XPolicyLab/` | 可选的固定版本上游 Git 子模块 |
| [policy](policy/) 与 [scripts](scripts/) | 策略服务示例、评测和运行包入口 |
| [env_cfg/eval](env_cfg/eval/) | 单任务与独立套件配置 |
| [runtime](runtime/) | 运行包发布信息 |
| [submissions](submissions/) | 机器可读的复现材料模板 |
| [examples](examples/) | 最小策略示例 |
| [protocols](protocols/) | 版本化协议与 XPolicyLab 依赖锁定文件 |
| [docs](docs/) | 安装、协议、提交和发布状态 |
| [site](site/) | 静态主页与公开发布信息 |

## 分发范围

Git 源码树不包含私有关卡源码与运行包二进制文件。SDK 的许可范围不包括未发布的环境或第三方资产。使用运行包与依赖时须保留随附许可，详见[分发说明](docs/distribution.md)与[仓库边界](docs/repository-boundary.md)。
