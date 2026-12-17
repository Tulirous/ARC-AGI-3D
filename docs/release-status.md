# Public release status

**17 December 2026 · SDK 0.1.0a5 preview · Official certification pending**

| Resource | Availability |
|---|---|
| [Project website](https://tulirous.github.io/ARC-AGI-3D/) and [evaluation guide](https://tulirous.github.io/ARC-AGI-3D/guide.html) | Historical results, scene previews, rollouts and interactive play are demonstrations outside official evaluation. |
| [Public SDK and local testing](quickstart.md) | Install the client and inspect a 48-episode plan for `g1-f`, `mini2-sdk` or `quanta-x1`. Check the quickstart for current package and platform availability. |
| [v0.1.0a5 release assets](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) | Ubuntu 24.04 x86_64 with CPython 3.12. The packages include Node.js 22.18.0. Install Chrome or Chromium separately. |
| [Evaluation requests](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) | Registration is open. Local testing is optional. Runs await reproducibility review and runtime acceptance. Neither leaderboard has certified scores. |
| [Official runtime manifest](../runtime/release.json) | Preparing. No certified Docker image is available for the image launcher. |
| Paper and citation | The manuscript is in preparation for arXiv. The paper URL and citation await author confirmation. |

The team runs all 96 episodes independently for each approved model and robot, including a fresh run of the 48 public episodes. Semantic and Native are separate leaderboards. AlohaMini2 and Quanta X1 Pro/G share the Native board. See [how to apply](submissions.md) and [what the counts mean](protocol.md).

## Which evidence applies?

[Camera comparison](../runtime/renderer/README.md) · Both v0.1.0a5 packages require a local sandboxed browser for `arc-live-20261217`. The renderer uses SwiftShader on the CPU for 320 × 240 RGB observations from one G1/F camera, five AlohaMini2 cameras or seven Quanta cameras. The [previous release](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a4) used a different renderer. Its interface checks apply only to that build. See the [quickstart](quickstart.md) for the visual differences and limitations.

On one Ubuntu 24.04 host with Chrome for Testing 153, all 48 public conditions per robot returned 320 × 240 PNGs and accepted a short action. All 624 camera views changed after motion. Across the three interfaces, 1,872 sampled PNGs differed from the previous renderer. Physics times and action increments agreed. The two G1/F RF02-L4 runs showed initial game clock differences below 1 ms. Repeating the previous version also produced this variation. No full-task success was tested.

- **G1/F Semantic.** The local preview uses MuJoCo 3.3.7 and `arc-g1-headless-v1`. The [frozen G1/F study](../site/paper-results.json) uses 96 independent conditions plus 24 transfer-target L3 scoring units. G1/Puppeteer remains the paper reference. Rendering, polling, the second scene view and the simulation clock require equivalence checks.
- **AlohaMini2 Native.** The local preview uses MuJoCo 3.3.7 and `arc-mini2-headless-v1`. Python policies and the optional XPolicyLab integration use robot-specific commands.
- **Quanta X1 Pro/G Native.** A separate local package uses MuJoCo 4.1.0 and `arc-quanta-x1-headless-v1`. The development service also has other robots and a whole-body inverse kinematics interface. Check the selected package's action contract before assuming that a development feature is available.
- **Presentation materials.** The website already shows all twelve scene families. The odd-numbered scenes' official evaluation instances remain separate from those demonstrations and outside public runtime packages. A replay with simulator ground truth is not evidence of autonomous policy performance.

### MuJoCo 4.1.0 replay

The [RF03 clip](../site/assets/engine/rf03.mp4) shows AlohaMini2 manipulating a T-shirt from a position beside the rack. The video uses recorded rigid-body and cloth states with blue highlighting for the garment. Each 20 ms command spans eight 2.5 ms physics steps in RF03. The replay samples the trajectory every 100 ms of simulation time and plays at 2× by default. The demonstration covers a manipulation skill only. Full-task acceptance requires independent evidence.

## Required release evidence

The following gates remain subject to review. Preserve the original failures alongside later fixes. Only update public status from recorded acceptance evidence.

| Gate | Required evidence |
|---|---|
| Frozen versions | Source, asset, dependency, protocol and runtime manifests for both control levels and every supported robot |
| Robot and protocol scope | Bind each claimed result to the simulated robot, control schema, sensor configuration, environment build, physics, renderer, clock, task rules, seed and budgets. Validate each supported robot against its declared scope before extending coverage. |
| Closed-source package | Exclude private source, generated C source, source maps, credentials and residual build layers from the distributed package. |
| Independent installation | Clean Linux x86_64 installation, startup, observation, legal action, termination and report |
| Browser independence | The original acceptance target requires all twelve scenes to generate worlds, produce RGB observations, execute actions and judge tasks without a browser. The v0.1.0a5 preview requires a browser for RGB and leaves this target open. |
| G1/F fidelity | Rule, clock, action-feedback and scoring equivalence to the chosen paper version, including verification of the rendering and observation path |
| Full task scope by robot | All 48 configurations with both instructions, legal-action completion evidence and failure, timeout, reset and L4 event checks |
| Official rerun | Reproduction materials, maintainer execution of all 96 trials and independent review of the result. A local report is optional. |
| Distribution | Confirmed third-party asset and dependency notices and distribution permission |
| Publication metadata | Working repository and runtime links, plus author-confirmed paper and citation metadata |

## Website publication

The site links directly to the quickstart and the public request form. [Website metadata](../site/release.json) keeps certified release links separate. Leave unavailable fields `null` and ignore `repository_candidate` for live links. The v1 keys `g1` and `mini2` represent the Semantic and Native boards respectively. Every verified entry requires a model, numeric score, protocol, report URL and `verified: true`. Native rows also require `robot` set to `AlohaMini2` or `Quanta X1 Pro/G`. Keep historical paper figures and denominators outside the official boards.

Use [English](https://tulirous.github.io/ARC-AGI-3D/?lang=en) or [中文](https://tulirous.github.io/ARC-AGI-3D/?lang=zh) on the homepage and guide. Switching languages updates the URL and preserves the selection across navigation and refresh.

From the repository root, run the checks used by the manually dispatched [Pages workflow](../.github/workflows/pages.yml).

```bash
python3 scripts/check_public_tree.py
node site/check.mjs
```

Publishing the site does not require changing the benchmark or track statuses to `published`. Leave them at `preparing` until the relevant evidence has been reviewed. The separate `node site/check.mjs --release` command checks publication metadata and is expected to fail while the release is in preparation. The underlying runtime and protocol acceptance still require the evidence above.

## 中文要点

[下载与自测指南](quickstart.md)列出当前可用的 Linux x86_64 开发包。公开自测为 6 个偶数场景、24 关、48 局。G1/F 与 AlohaMini2 预览版使用 MuJoCo 3.3.7，Quanta X1 Pro/G 独立包使用 MuJoCo 4.1.0。网页中的布料演示来自独立的开发环境。

v0.1.0a5 使用本机 Chrome 或 Chromium 的沙箱和 SwiftShader，在 CPU 上按机位生成 320 × 240 RGB 观测。旧版接口检查记录仅对应旧版。正式验收中脱离浏览器生成观测的原定要求仍未满足。

[官方代测申请](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml)开放登记，提交前无需自测。申请内容公开，请勿附带凭据。通过复现核对和运行环境验收后，官方重新运行全部 96 局。Semantic 和 Native 分榜，Native 两款机器人共榜。正式成绩尚未认证。

论文保留冻结的 G1/F 协议。网页演示、公开自测与官方验收分别记录。发布预览版时保留 `preparing` 状态。
