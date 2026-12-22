# 网站素材与授权

[![English](../../docs/assets/en.svg)](README.md)

网站图片和视频来自 ARC-AGI-3D 项目的仿真记录及经作者授权的论文素材。网页演示不计入模型成绩，也不能证明真机表现或完整任务通关。项目标志为 `mark.svg`。

- [人机交互预览](hri/)含 12 张实机仿真截图。RF08 采用厨房监控机位，其余 11 张来自机器人第一视角。L5 与 L6 按场景共用预览。角色与动作来自 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)，由 [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) 转换。试玩站保留两套 MIT 许可和署名。
- [首页影片](hero-motion/manifest.json)以 Three.js r180 和新版光照重绘记录的机器人位姿。62 秒影片包含脚本控制的局部操作和 12 场景拼图。[AlohaMini2 片段](motion/manifest.json)和[十二格合辑](motion/grid-manifest.json)另作存档。
- [任务回放](rollouts/manifest.json)包含 12 个场景的 48 条 Quanta X1 Pro/G 演示和 60 秒合辑。控制器读取了仿真真值。各片以片名所述的操作目标为准。RF03 的[布料演示](engine/rf03.json)单独展示 AlohaMini2 抓取技能。
- [三维预览](scenes/scene-manifest.json)使用 L1 的静态剖面，配合 `light/` 中的光照贴图。部分屋顶和远景已省略。场景预览图和试玩截图分别在 `scene-stills/` 与 `action-stills/`。预览没有物理更新、判定或策略接口。
- [论文插图来源](paper-provenance.json)记录作者提供的 `3DARC-11.pdf` 和图 1、2、10 的提取信息。历史数据见[主结果](../paper-results.json)、[难度与迁移分析](../paper-analysis.json)和[附录](../paper-appendix.json)。[四项实验](../study-data.json)标明修订稿来源，主动观察示例使用 [RF03 轨迹图](paper/rf03-trajectories.jpg)。
- [字体清单](fonts/font-manifest.json)列出来自 Google Fonts 的 Inter、Inter Tight 和 JetBrains Mono。各字体保留原始 SIL Open Font License。中文使用系统字体。Three.js 和 meshoptimizer 的许可见[第三方声明](../vendor/THIRD_PARTY_NOTICES.txt)。

SDK 的代码许可不包含论文、模型、纹理、字体或视频的再分发权。使用素材时请遵守各自的授权条件，保留版权和许可声明。
