# Changelog

## [0.1.0a5](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) — local robot camera rendering · 本地机器人相机渲染 — 2026-12-17

- Use `arc-live-20261217` for all 48 public episodes per interface. The runtime combines static visual exports from six scenes and 24 levels with current object and camera poses. The new `look.js` provides lighting and post-processing. Materials, event effects and resolution can differ from the website.
- Return 320 × 240 RGB images at each observation step. G1/F keeps one letterboxed 16:9 view. AlohaMini2 has five views and Quanta X1 Pro/G has seven.
- Install the matching [SDK and Linux runtime](docs/quickstart.md) plus a recent local Google Chrome or Chromium. Use a non-root account with a working browser sandbox. SwiftShader renders on the CPU without external network calls. If the browser is missing, rendering fails instead of reverting to the simplified renderer from 0.1.0a4.
- Keep the official evaluation at 96 independent episodes per model and robot, including a fresh run of all public tasks. Certification remains pending.

三个接口的 48 局公开自测均按实时物体位姿和机器人机位生成 320 × 240 RGB 图像。G1/F 保留 16∶9 视野和上下黑边，AlohaMini2 与 Quanta X1 Pro/G 分别提供 5 路和 7 路。新版使用 6 场景 24 关的视觉资源和 `look.js` 光照与后处理，材质、事件特效及分辨率可能与网页不同。

请按[快速开始](docs/quickstart.md)配套安装 SDK、Linux 运行包和近期版本的 Chrome 或 Chromium。使用能正常开启浏览器沙箱的非 root 账户，SwiftShader 在本机用 CPU 渲染。缺少浏览器会报错，不会回退到旧版画面。官方代测仍独立重跑全部 96 局，正式认证待完成。

## [0.1.0a4](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a4) — public self-test preview — 2026-12-16

- Limit public runs, default matrices and offline suite checks to `public-even-v1`. Six even-numbered scenes × four levels × two instruction types give 48 independent episodes per robot. The G1/F paper-transfer flag only reconstructs the historical schedule.
- Add `quanta-x1` alongside `g1-f` and `mini2-sdk`. The [quickstart](docs/quickstart.md) lists Linux preview packages and their current availability. G1/F and AlohaMini2 use MuJoCo 3.3.7. Quanta X1 Pro/G uses a separate MuJoCo 4.1.0 package.
- Ship the idle policy with the SDK. Preserve the 0.1.0a3 trajectory, terminal outcome and runtime consistency checks. The new suite format requires 48 public records from the matching SDK.
- Open [evaluation requests](https://github.com/Tulirous/ARC-AGI-3D/issues/new?template=evaluation.yml) for registration. Local testing is optional. Official evaluation covers all 96 episodes, including a fresh run of the public tasks. Both Native robots share one leaderboard. Semantic has its own.
- Keep runtime certification and official scores pending. The web demo, engineering rollouts and frozen paper results remain separate.

## 0.1.0a3 — local SDK candidate — 2026-12-14

- Check runtime selection fields, observation flags, response JSON and action chunk shape before accepting local results.
- Bind the report to the recorded trajectory bytes and validate large traces one line at a time. Keep consistent SDK 0.1.0a1 and 0.1.0a2 records compatible.
- Count changes in declared runtime builds or protocols as incomplete suite attempts. Preserve each original episode report.
- Add `arc-eval verify-suite` to check all 96 local trials offline against the matrix, release protocols, build identifiers and recorded summary. A successful check leaves verification local.
- Keep the paper protocol, task physics and official release status unchanged.

## 0.1.0a2 — evaluation record integrity (local candidate) — 2026-12-07

- Reject missing/unknown observation states and inconsistent terminal results instead of treating them as completed episodes.
- Check manifest, call count, trajectory order and terminal outcome agreement before packaging; checksums remain local consistency evidence, not official verification.
- Preserve policy trial setup failures and explicit interruptions in episode/suite records and denominators. Client call limits remain incomplete rather than runtime task timeouts.
- This SDK candidate does not change task physics, scoring predicates, published runtime packages or historical paper results.

## Independent homepage publication — 2026-12-04

- Allow the project website to be published after public-boundary and site checks while retaining the separate full-benchmark release gate.
- Keep runtime and paper availability truthful; distinguish benchmark preparation from website publication.

## Native evaluation flow — 2026-12-04

- Replaced the paper pipeline image with a responsive, bilingual episode flow: goal, initial plan, observation/action loop, and outcome scoring.
- Summarized the paper’s T/U/C metrics in native text styled consistently with the homepage.

## Action-space overview — 2026-12-04

- Removed the standalone twelve-scene montage section and the paper teaser below the hero; the task-first hero video remains.
- Replaced the two-robot introduction and camera screenshot with a bilingual comparison of high-level actions and native robot control. Available controls are defined per robot.
- Removed the retired UI dependencies while keeping source media and historical evaluation protocols intact.

## Task-first hero cut — 2026-12-04

- Moved the chair and cart operations to the beginning of the hero video.
- Extended each four-screen scene montage from two to six seconds of continuous footage at the original speed; the full video is now 62 seconds.
- Updated the opening poster and preserved the previous 50-second cut in the private archive.

## Task-operation footage without text overlays — 2026-12-04

- Removed added scene IDs and robot names from the hero footage and twelve-scene composite.
- Extended the hero with G1/F chair grip, movement and release, plus Mini2 contact pushing a cart. These are scripted simulation operations, not full-task completions or model-policy results.
- Kept the previous labeled renders and task-operation evidence in the private production archive.

## Multi-robot hero and appendix experiments — 2026-12-03

- Recut the hero background to include G1 and the three mobile Quanta embodiments alongside Mini2 scene footage. Removed its pause button; visibility and reduced-motion playback handling remain.
- Added bilingual appendix charts for episode outcomes, model calls and token use, and execution time, with metric selection and an outcome-count table.
- Preserved the paper's 120-unit outcome and 96-trial efficiency/timing denominators, missing CLI data, and undefined token-per-completion values. These remain historical G1/F results, separate from the new robot visuals.

## Website teaser and motion background — 2026-12-03

- Replaced the four-scene hero strip with the complete Figure 1 teaser from the author-provided paper, with extraction provenance.
- Used the existing twelve-scene montage as a muted, looping first-screen background with a bilingual pause/play button. Offscreen and hidden-page playback pauses; reduced-motion preferences disable automatic playback.
- Retained the complete 3 × 4 video player below the scene explorer; the background crops responsively to fill the screen.

## Website presentation and live demos — 2026-12-03

- Added self-hosted Inter, Inter Tight and JetBrains Mono fonts, larger typography, a floating navigation bar and more open spacing.
- Added one-time scroll reveals with reduced-motion, print and keyboard-focus fallbacks.
- Added bilingual G1/F L1 demo links for the library, industrial park and parcel station. Demos open the existing simulation service in a new tab; the static homepage does not run task rules or embed the HTTP service.
- Preserved paper result data, the interactive scene explorer and the twelve-scene motion montage.

## Website paper experiments — 2026-12-03

- Removed the homepage task directory and moved paper results ahead of scene previews.
- Added completion-metric switching, difficulty breakdowns and Astra-harness experience-transfer comparisons from the supplied paper, with counts and denominators preserved.
- Kept the human reference separate, retained the full results table, and added cross-table data and malformed-input checks.

## Website scene explorer — 2026-12-03

- Added bilingual, on-demand 3D scene previews with orbit, pan, zoom, top view, reset and full-screen controls.
- Retained the synchronized 3 × 4 robot-motion video. The scene explorer is a static visual preview, separate from benchmark execution and agent observations.
- Added a pinned local Three.js viewer, embedded scene resources, and checks for the public preview boundary.

## 0.1.0a1 — public release candidate preparation — 2026-12-02

- Added public client and single-episode evaluation tooling, with separate G1/F and Mini2 track identifiers.
- Added the Mini2 XPolicyLab adapter contract and pinned integration metadata.
- Added a bilingual static project site, 48-task catalog, separate official-result boards and release-aware links.
- Added installation, protocol, submission and distribution documentation and a manual GitHub Pages workflow.

This entry describes candidate materials. It does not announce a validated closed-source runtime, complete-suite/H0 execution, completed Mini2 48-task acceptance, paper publication or official benchmark scores.
