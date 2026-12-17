# 机器人相机 · Robot cameras

[下载与自测 / Quickstart](../../docs/quickstart.md) · [模型接口 / Policy interface](../../docs/policy-integration.md)

相机渲染器已随运行包提供。以下图片是固定种子 42 的首帧原图。运行 `python3.12 start.py --track g1-f --output first-look` 即可查看图书馆里的动作前后画面和 `probe.json`，无需自行构建渲染器。

Both runtimes include the renderer. These are first observations at seed 42. Run `python3.12 start.py --track g1-f --output first-look` to get before and after images in the library and a `probe.json` report.

| G1/F · RF10-L1 | AlohaMini2 · RF08-L1 | Quanta X1 Pro/G · RF02-L1 |
|---|---|---|
| ![网球场 / Tennis court](samples/g1-a5.png) | ![前向相机 / Forward camera](samples/mini2-a5.png) | ![图书馆 / Library](samples/quanta-a5.png) |

模型收到的是 320 × 240 RGB PNG。G1/F 的上下黑边用于保留相机视野。场景标牌保留原文。部分液体、喷粉和天气特效与网页演示有差异。模型只使用 SDK 提供的观测。

The model receives 320 × 240 RGB PNGs. Black bars preserve the G1/F field of view. Signs keep their original language. Some liquid, extinguisher and weather effects differ from the website. Policies may use only SDK observations.

画面采用 [juyi404 的光照和后处理](https://github.com/Tulirous/ARC-AGI-3D/commit/d65075c)与 [Three.js r180](../../site/vendor/THIRD_PARTY_NOTICES.txt)。两个运行包使用同一组[渲染文件](../preview.json)。

Both runtimes use the same [renderer files](../preview.json) with [juyi404’s lighting and post-processing](https://github.com/Tulirous/ARC-AGI-3D/commit/d65075c) and [Three.js r180](../../site/vendor/THIRD_PARTY_NOTICES.txt).
