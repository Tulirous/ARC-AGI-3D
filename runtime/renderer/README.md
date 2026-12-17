# Robot camera rendering · 本地自测画面

[v0.1.0a5 downloads](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5) · [安装和动作测试 / Quickstart](../../docs/quickstart.md) · [SHA-256](../preview.json)

以下是新旧运行包通过 SDK 返回的原始 PNG。每一行来自同一机器人、同一相机、同一任务的第一个观测，普通英文指令，种子 42。画面中的文字保留场景原有语言。G1/F 保留 16∶9 视野和上下黑边。

These are original 320 × 240 PNGs returned by the SDK. Each row shows the first observation with the same camera, scene, level, standard instruction and seed 42. The black bars preserve the G1/F camera's aspect ratio.

| Camera · 相机 | 0.1.0a4 | 0.1.0a5 |
|---|---|---|
| G1/F · RF10-L1 · d435-color | ![G1/F original](samples/g1-a4.png) | ![G1/F live](samples/g1-a5.png) |
| AlohaMini2 · RF08-L1 · forward | ![AlohaMini2 original](samples/mini2-a4.png) | ![AlohaMini2 live](samples/mini2-a5.png) |
| Quanta X1 Pro/G · RF02-L1 · head | ![Quanta original](samples/quanta-a4.png) | ![Quanta live](samples/quanta-a5.png) |

## What the policy sees

The Linux runtimes render the robot cameras locally at observation time. The same visual pipeline serves standard and abstract instructions at each of the 24 public levels. The policy receives the images through the usual SDK observation. The renderer's internal geometry and state are outside the policy input contract. See the [protocol](../../docs/protocol.md).

- `arc_live.py` obtains the camera projections and poses, launches an isolated local browser and returns RGB frames. Missing browser, HDR or scene data causes an error. A new episode starts with a fresh renderer.
- `arc_robot.py` and `live/robot.js` draw the visible robot geometry at the current joint poses. `live/sync.js` updates scene objects, furniture, devices and selected event effects.
- `live/render.js` applies the web demo's `live/look.js` lighting and depth pass to each camera. The implementation builds on [juyi404's scene rendering](https://github.com/Tulirous/ARC-AGI-3D/commit/d65075c) and [Three.js r180](../../site/vendor/THIRD_PARTY_NOTICES.txt).
- Both archives include the [Three.js bundle](../../site/vendor/scene-three.js), six [light atlases](../../site/assets/light/) and six compressed visual files, one per public scene. Each visual file contains four level layouts. These files ship in the release archives. The [manifest](../preview.json) pins the same 20 renderer files for both packages.

Materials, shadow resolution and some event effects differ from the web demo. The local renderer omits some cues such as changes in liquid appearance in RF08, extinguisher spray in RF02 and weather in RF12. The observations do not guarantee that a policy can solve the task using a particular visual cue.

## Rebuild the lighting pass

The release already includes the compiled pass. To verify its source from the repository root, use Node.js and a temporary directory. This builds only the shader bundle. It requires no simulation assets.

```sh
out=$(mktemp -d)
npm install --prefix "$out" --no-save three@0.180.0 esbuild@0.24.2
node runtime/renderer/build.mjs "$out/node_modules" "$out/look.js"
cmp "$out/look.js" runtime/renderer/live/look.js
```
