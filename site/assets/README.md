# 网站素材与授权 · Website assets and rights

## 中文

网站图片和视频来自 ARC-AGI-3D 项目的仿真记录及经作者授权的论文素材。网页演示不计入模型成绩，也不能证明真机表现或完整任务通关。项目标志为 `mark.svg`。

- [首页影片](hero-motion/manifest.json)以 Three.js r180 和新版光照重绘记录的机器人位姿。62 秒影片包含脚本控制的局部操作和 12 场景拼图。[AlohaMini2 片段](motion/manifest.json)和[十二格合辑](motion/grid-manifest.json)另作存档。
- [任务回放](rollouts/manifest.json)包含 12 个场景的 48 条 Quanta X1 Pro/G 演示和 60 秒合辑。控制器读取了仿真真值。各片以片名所述的操作目标为准。RF03 的[布料演示](engine/rf03.json)单独展示 AlohaMini2 抓取技能。
- [三维预览](scenes/scene-manifest.json)使用 L1 的静态剖面，配合 `light/` 中的光照贴图。部分屋顶和远景已省略。场景预览图和试玩截图分别在 `scene-stills/` 与 `action-stills/`。预览没有物理更新、判定或策略接口。
- [论文插图来源](paper-provenance.json)记录作者提供的 `3DARC-11.pdf` 和图 1、2、10 的提取信息。历史数据见[主结果](../paper-results.json)、[难度与迁移分析](../paper-analysis.json)和[附录](../paper-appendix.json)。[四项实验](../study-data.json)标明修订稿来源，主动观察示例使用 [RF03 轨迹图](paper/rf03-trajectories.jpg)。
- [字体清单](fonts/font-manifest.json)列出来自 Google Fonts 的 Inter、Inter Tight 和 JetBrains Mono。各字体保留原始 SIL Open Font License。中文使用系统字体。Three.js 和 meshoptimizer 的许可见[第三方声明](../vendor/THIRD_PARTY_NOTICES.txt)。

SDK 的代码许可不包含论文、模型、纹理、字体或视频的再分发权。使用素材时请遵守各自的授权条件，保留版权和许可声明。

## English

ARC-AGI-3D uses project simulation recordings and manuscript figures authorized by the authors. The project mark is `mark.svg`. Demonstrations carry no evaluation score and establish no physical-robot or full-task performance.

- The [62-second hero film](hero-motion/manifest.json) renders recorded poses with Three.js r180 lighting. It shows scripted operations and twelve-scene mosaics. The [AlohaMini2 clips](motion/manifest.json) and [3 × 4 composite](motion/grid-manifest.json) are archived separately.
- The [rollout collection](rollouts/manifest.json) includes 48 Quanta X1 Pro/G examples and a 60-second preview across 12 scenes. The controller used simulator ground truth. Each title identifies the demonstrated operation. The [RF03 cloth clip](engine/rf03.json) separately illustrates an AlohaMini2 grasp.
- [3D previews](scenes/scene-manifest.json) use static L1 cutaways and the lighting atlases in `light/`. Selected roofs and distant scenery are omitted. The viewer and play selector use stills from `scene-stills/` and `action-stills/` respectively. Previews have no live physics, scoring or policy interface.
- [Figure provenance](paper-provenance.json) identifies the author-supplied `3DARC-11.pdf` and extractions from Figures 1, 2 and 10. See [paper results](../paper-results.json), [difficulty and transfer analysis](../paper-analysis.json) and [appendix data](../paper-appendix.json). The [four experiments](../study-data.json) identify the revised manuscript. The active observation example uses the [RF03 trajectory figure](paper/rf03-trajectories.jpg).
- The [font manifest](fonts/font-manifest.json) records Inter, Inter Tight and JetBrains Mono from Google Fonts. Each family retains its SIL Open Font License. Chinese text uses system fonts. See [third-party notices](../vendor/THIRD_PARTY_NOTICES.txt) for Three.js and meshoptimizer.

The SDK code license grants no redistribution rights for the paper, models, textures, fonts or videos. Follow each asset's terms and preserve copyright and license notices.
