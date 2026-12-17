# Asset provenance

## Archived screenshots

These unmodified images are copied from ARC project QA captures dated 2026-11-26:

| Public file | Source capture |
|---|---|
| `parcel-station.png` | robot-cameras QA, browser-matrix-final-v3, alohamini2-RF12-en-standard, before-chest.png |
| `industrial-yard.png` | robot-cameras QA, public-4215-mini2-v1, alohamini2-RF01-zh-standard, before-chest.png |
| `mini2-cameras.png` (archived; not displayed on the homepage) | robot-cameras QA, browser-matrix-final-v3, alohamini2-RF12-en-standard, before-full.png |

They illustrate archived simulation views, not task completion or physical-robot validation. The webpage uses CSS to fit the two scene images; the image files are unchanged. `mark.svg` is a code-authored project mark created for this release candidate.

Confirm screenshot and depicted asset distribution rights as part of the overall release audit. No stock photography or generated scene image is presented as a benchmark result.

## Paper figures

The project owner authorized use of figures and table data from the supplied `3DARC-11.pdf` for this homepage on 2026-12-02.

- `paper/teaser.png` renders the complete Figure 1 teaser (physical page 1) at 300 dpi, excluding the caption and page furniture. All figure panels, English labels and historical G1/F result values remain unchanged.
- `paper/rf01-cutaway.png` through `paper/rf12-cutaway.png` are the original embedded raster images from Figure 10 (physical page 21). They show historical G1/F scenes with human reference routes.
- `paper/task-pipeline.png` renders the Figure 2 region (physical page 4), excluding the caption and page furniture. Its image labels retain the original English; the webpage provides translated captions and alternative text.
- `paper-provenance.json` records the supplied PDF hash, figure/page references and extraction bounds. The full review PDF is not included in this repository.
- `../paper-results.json` transcribes the published-in-manuscript counts and precision from Tables 2, 5 and 6. It is separate from the new official-rerun records in `../release.json`.
- `../paper-analysis.json` adds Table 2's L1–L4 counts and independent-L3 versus post-L2 target-L3 counts for all ten configurations, cross-checked against Table 5 and Figure 6(c). Each level and each side of the transfer comparison has 24 trials. The completion chart includes a level breakdown. The transfer experiment uses paired outcomes from `../study-data.json` with these totals as a cross-check. Each harness retains experience under its own protocol. L2 success is optional.
- Completion charts, difficulty plots and headline differences are calculated from these files. Human results remain a separate reference with 20 participants and 960 independent trials; model Overall uses 120 scoring units. The original paper PDF and private extraction/audit material are not included.

Paper figures remain project research material; the SDK code license does not grant rights to underlying third-party scene assets. These illustrations establish no Mini2 acceptance or new release rerun score.

## Robot-motion recordings

The motion gallery uses `motion/rf01-mini2-motion.mp4` through `motion/rf12-mini2-motion.mp4`, with a JPEG poster of the same basename for each scene. The recordings show AlohaMini2 moving in ARC's candidate simulation. Actual MuJoCo body and object poses are recorded first, then replayed with the scene's Three.js models and materials. The final videos use the complete scene presentation; the earlier MuJoCo gray-model previews are not these gallery assets.

Each clip presents ten seconds at 25 frames per second and 1× simulation speed, without audio or interpolated robot motion. The private capture retains the measured endpoint frame in addition to the 250 encoded frames. The source trajectories, world definitions, task states, renderer sources and detailed capture receipts stay outside this public repository.

[`motion/manifest.json`](motion/manifest.json) is the minimal public index. Its `arc-motion-gallery-v1` schema contains:

| Field | Meaning |
| --- | --- |
| `scope` | Candidate simulation movement demonstration, without a task-completion claim |
| `all_12_complete` | All twelve **media pairs** are present; this is not task or release acceptance |
| `clips[].scene`, `robot` | Scene ID and robot identity |
| `duration_seconds`, `fps`, `speed` | Presentation duration, frame rate and simulation playback speed |
| `actual_planar_displacement_m` | Measured base displacement in the recorded motion |
| `movie`, `poster` | Public filename, byte count and SHA-256 for each finished asset |

The archived `motion/arc-12-scenes-grid.mp4` and matching JPEG poster compose those same twelve recordings into three rows and four columns, ordered RF01–RF12 from left to right, then top to bottom. Each source is scaled to 640×360 without added scene or robot text; the 2560×1080 composite retains the original ten-second duration, 25 fps and 1× playback speed. [`motion/grid-manifest.json`](motion/grid-manifest.json), schema `arc-motion-grid-v1`, binds the ordered source filenames and hashes to the composite files. This layout adds no new simulation trajectory or task-completion evidence. The standalone montage section has been removed from the homepage; these files remain as archived media and source provenance for the hero footage.

The motion directory contains only the twelve MP4/JPEG pairs, the composite MP4/JPEG pair and the two public manifests. Do not copy private `.provenance.json` files, raw frames, `trajectory.json`, `initial.json`, actions, task state or WorldSpec data into it. These media are demonstrations of robot movement, not learned-policy baselines, successful task trajectories, official evaluation results or physical-robot validation.

Run `node site/check.mjs` from the repository root after copying the completed assets. It checks twelve-scene coverage, public metadata, file signatures and hashes, including poster paths and the composite's ordered source bindings. The check intentionally fails while the gallery is incomplete. It does not decode every video frame or prove visual fidelity; the capture/decode review and browser playback checks remain separate evidence.

The same asset-distribution boundary applies to videos as to screenshots: the SDK code license does not grant redistribution rights to underlying third-party models. English and Chinese scene labels, descriptions and playback controls are supplied by the webpage; the media do not embed private task instructions.

## Interactive scene previews

`scenes/rf01.glb` through `scenes/rf12.glb` are static visual exports for the homepage's interactive 3D viewer. They contain mesh geometry, transforms, materials and embedded textures. Scene generation, physics, task rules, device logic, judge state and source files remain private. These previews are downloadable by anyone who opens the page; they are not runnable ARC environments, action endpoints or protocol-authorized Agent observations.

Roofs and selected distant decorative backdrops are omitted to make the interior or main site visible. The scene layout and furnishings come from the project's L1 visual snapshots; lighting is provided by the web viewer. RF05 uses a static water-material approximation, so its reflections differ from the simulation's custom shader. These presentation choices do not modify the evaluation environment.

The viewer downloads one optional grayscale lighting atlas from `light/rf01.png` through `light/rf12.png` alongside the chosen model. Run `node scripts/bake_preview_light.mjs` from the repository root to rebuild them from the public GLBs. Each atlas stores floor and volume samples of sky visibility. Interior ceiling panels and the outdoor sky are generated in the browser.

[`scenes/scene-manifest.json`](scenes/scene-manifest.json), schema `arc-scene-preview-v1`, lists the twelve scene IDs in RF01–RF12 order with each public filename, byte count and SHA-256. Previews are limited to 8 MiB, with exact 16 MiB exceptions for `rf01.glb`, `rf03.glb`, `rf06.glb` and `rf10.glb` to retain the reviewed texture detail and all geometry. Only those twelve GLBs and the manifest belong in `scenes/`; raw exports and private capture inputs stay outside this repository. Exported object names, arbitrary metadata, animations, cameras, skeletons and external resource URLs are removed. Visual geometry and appearance do not establish collision fidelity, task completion or runtime acceptance.

`node site/check.mjs` uses the Python 3 standard-library parser in `scripts/check_public_tree.py` to check GLB structure, the visual-data profile, embedded resources, file coverage and hashes. The public-tree check grants the model-file exception only to these exact twelve paths. New extensions or larger previews require an explicit update to that boundary. Underlying asset licensing remains separate from the SDK code license.

Preview delivery may use quantized geometry, embedded WebP textures and meshopt compression. The approved format extensions describe visual materials and storage, not simulator behavior. The site check also decodes compressed geometry with the same bundled decoder used by the viewer. During preparation, `python3 scripts/check_public_tree.py --scene-preview-candidate /path/to/preview.glb` checks one candidate under the same size/content limit; it does not approve a partial manifest or replace the final twelve-scene checks.

## Website fonts and demo images

The site uses Inter (body), Inter Tight (headings) and JetBrains Mono (chart labels and code), matching the typography families used by [SuperMimic](https://supermimic.github.io/). These unmodified Latin-subset WOFF2 files are served locally; Chinese glyphs use system fonts. `fonts/font-manifest.json` records the official Google Fonts URLs, byte counts and SHA-256 values. Each family retains its own complete SIL Open Font License in `fonts/OFL-*.txt`. ARC text, research data and scene assets are independent of the reference site.

The idle homepage selector shows five stills from the task replays. Its main image follows the selected scene (RF01–RF12). RF03 uses the AlohaMini2 cloth demo and the other scenes use the corresponding rollout masters. These stills illustrate the environments and do not depict the selected G1/F run. The separate 3D viewer retains its original cutaways. Start playing opens the original G1/F MuJoCo player on the project’s HTTP server in the current tab. The link carries the language, instruction type, scene and difficulty. Each of the 48 tasks has Standard and Abstract instructions in Chinese and English. Play sessions are unscored. GitHub Pages hosts the selection interface and preview images. The live simulation runs on the project server.

## Multi-robot hero video

`hero-motion/` contains a 62-second, 1280×720, 25 fps muted video without added scene IDs or robot names. It opens with legacy G1/F chair grip, movement and release (16 seconds), followed by Mini2 SDK contact pushing a cart (four seconds). Four SDK-commanded simulation clips then show Unitree G1, Quanta X1 Pro, X2 Lite and X2 Pro (six seconds each). Three six-second Mini2 mosaics retain all twelve scenes; each uses a continuous six-second source interval at 1× speed. G1/Quanta frames use sampled body poses with original visual models and materials, rendered offline in Blender EEVEE with different lighting. The chair uses the recorded G1/F planar object pose; this is not a physical grasp by the newer G1 SDK. Mini2 frames reuse the existing motion gallery. These are scripted simulation operations, not full-task completions, WALL policy inference, real hardware or new benchmark results. The poster/hash manifest includes source clip identities as metadata only. Private traces, scene rules, source assets and render inputs are excluded.

The paper teaser is retained as an archived paper asset; it is no longer displayed below the homepage hero.

The paper task-pipeline image is also archived. The homepage now describes the episode flow and paper metrics using bilingual HTML and CSS.

## Native task rollouts

The December 16, 2026 Quanta X1 Pro/G recordings cover all 12 scenes at L1–L4. Each rollout starts at the normal starting pose and ends with a 0.8-second hold after the robot reaches the goal in the task title. RF02-L1 uses seed 44. The others use seed 42.

The engineering controller reads simulator ground truth. Third-person views follow recorded poses and device states, with foreground cutaways and simplified display meshes. These demonstrations are excluded from autonomous model evaluation. The 60-second preview contains one five-second excerpt per scene. The site transcodes the silent H.264 movies at 25 fps, preserving frame counts and default 5× simulation speed. The posters are stills from the supplied recordings. Only viewing copies, JPEG posters, bilingual labels, timing and file integrity metadata belong in `rollouts/`.

### Experiments on the homepage

The four panels in `../study.js` use the revised manuscript identified by the SHA-256 in `../study-data.json`. The ten configuration IDs and task totals match the original results above. The new data include only aggregates.

- Figure 3 covers R1–R150 and a separate endpoint including R151 when available. Coverage is measured on 452 pairs with task-specific public text in both trials. Terminal goals and paired task outcomes use all 480 pairs.
- Figures 4–5 compare camera use on 96 independent trials per Astra harness. `paper/rf03-trajectories.jpg` reproduces the four paths for one RF03-L3 example.
- Table 3 counts paired L3 changes, then estimates cost only on initially unmet goals achieved in both trials. Missing savings stay null. Table 4 and Appendix A separate prevention, reporting, action, resolution and whole-task success.
