# Website assets and rights

[![中文](../../docs/assets/zh-CN.svg)](README.zh-CN.md)

ARC-AGI-3D uses project simulation recordings and manuscript figures authorized by the authors. The project mark is `mark.svg`. Demonstrations carry no evaluation score and establish no physical-robot or full-task performance.

- The [62-second hero film](hero-motion/manifest.json) renders recorded poses with Three.js r180 lighting. It shows scripted operations and twelve-scene mosaics. The [AlohaMini2 clips](motion/manifest.json) and [3 × 4 composite](motion/grid-manifest.json) are archived separately.
- The [rollout collection](rollouts/manifest.json) includes 48 Quanta X1 Pro/G examples and a 60-second preview across 12 scenes. The controller used simulator ground truth. Each title identifies the demonstrated operation. The [RF03 cloth clip](engine/rf03.json) separately illustrates an AlohaMini2 grasp.
- The [human–robot interaction previews](hri/) show one in-game view per scene, shared by L5 and L6. RF08 uses the kitchen monitor. The other eleven images use the robot’s camera. Characters and motions come from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), converted by [rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs). The playable site includes both MIT licenses and credits.
- [3D previews](scenes/scene-manifest.json) use static L1 cutaways and the lighting atlases in `light/`. Selected roofs and distant scenery are omitted. The viewer and play selector use stills from `scene-stills/` and `action-stills/` respectively. Previews have no live physics, scoring or policy interface.
- [Figure provenance](paper-provenance.json) identifies the author-supplied `3DARC-11.pdf` and extractions from Figures 1, 2 and 10. See [paper results](../paper-results.json), [difficulty and transfer analysis](../paper-analysis.json) and [appendix data](../paper-appendix.json). The [four experiments](../study-data.json) identify the revised manuscript. The active observation example uses the [RF03 trajectory figure](paper/rf03-trajectories.jpg).
- The [font manifest](fonts/font-manifest.json) records Inter, Inter Tight and JetBrains Mono from Google Fonts. Each family retains its SIL Open Font License. Chinese text uses system fonts. See [third-party notices](../vendor/THIRD_PARTY_NOTICES.txt) for Three.js and meshoptimizer.

The SDK code license grants no redistribution rights for the paper, models, textures, fonts or videos. Follow each asset's terms and preserve copyright and license notices.
