# Public release status

Status recorded on **2026-12-04**: **website published; benchmark preparation / not a certified full benchmark release**.

The bilingual [project website](https://tulirous.github.io/ARC-AGI-3D/) is now hosted on GitHub Pages. Its publication does not change the runtime and protocol acceptance requirements below.

The public SDK and project website can be published while private runtime acceptance continues. A GitHub repository, public website or successful unit test does not imply that the runtime has been distributed or that all robot tasks are solved.

## Required release evidence

| Gate | Required evidence |
|---|---|
| Frozen versions | Source, asset, dependency, protocol and runtime manifests for both tracks |
| Closed-source package | No private source, generated C source, source maps, credentials or residual build layers in the distributed package |
| Independent installation | Clean Linux x86_64 installation, start, observation, legal action, termination and report |
| Browser independence | All twelve scenes generate worlds, produce RGB observations, execute actions and judge tasks without a browser; browser connections are optional viewers |
| G1/F fidelity | Rule, clock, action-feedback and scoring equivalence to the chosen paper version |
| Mini2 full task scope | All 48 configurations and both descriptions; complete legal-action trajectories plus failure, timeout, reset and L4 event checks |
| Official rerun | External setup → local test → submission → maintainer rerun → reviewed result |
| Distribution | Confirmed third-party asset/dependency notices and distribution permission |
| Publication metadata | Working repository/runtime links and author-confirmed paper/citation metadata |

These are acceptance requirements, not completed checks. Exact validation receipts are maintained with the release work; the public status must be updated only from those receipts. Preserve original failures when a later candidate fixes them.

## Publish website metadata

The static site reads `site/release.json`. Keep unreleased links `null`; the site hides their action buttons. `repository_candidate` is a proposed destination and is never used as a live download or repository link. Verified leaderboard entries require a model, numeric score, protocol, report URL and `verified: true`.

Historical paper figures and tables are available as preview content, with provenance and separate scoring denominators. They are independent of the release certification state. English and Chinese versions of the homepage and guide use `?lang=en` and `?lang=zh`; switching languages updates the URL and preserves the selected language across page navigation and refresh.

Do not change `status` to `published` or set a track to `published` just to publish the website. A published benchmark state must be backed by the acceptance evidence above. The manually dispatched Pages workflow checks the public repository boundary and static website, so the project homepage can be published independently with truthful preparation statuses and unavailable links hidden. `node site/check.mjs --release` retains the separate full benchmark publication checks.

## 中文要点

当前不是完整正式发行。主页可先独立公开，源码闭源打包、干净机器验证、G1 行为一致性、Mini2 48 任务与双描述的完整验收、官方复跑和分发许可仍是完整发行门槛。`site/release.json` 只记录有证据支持的状态；未发布链接保持 `null`，不能为了部署主页而改成已发布。
