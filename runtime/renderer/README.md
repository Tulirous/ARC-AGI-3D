# Robot cameras

[![中文](../../docs/assets/zh-CN.svg)](README.zh-CN.md)

[Quickstart](../../docs/quickstart.md) · [Policy interface](../../docs/policy-integration.md)

Both runtimes include the renderer. These are first observations at seed 42. Run `python3.12 start.py --track g1-f --output first-look` to get before and after images in the library and a `probe.json` report.

| Unitree G1 · RF10-L1 | AlohaMini2 · RF08-L1 | Quanta X1 Pro/G · RF02-L1 |
|---|---|---|
| ![Tennis court](samples/g1-a5.png) | ![Forward camera](samples/mini2-a5.png) | ![Library](samples/quanta-a5.png) |

The model receives 320 × 240 RGB PNGs. Black bars preserve the Unitree G1 field of view. Signs keep their original language. Some liquid, extinguisher and weather effects differ from the website. Policies may use only SDK observations.

Both runtimes use the same [renderer files](../preview.json) with [juyi404’s lighting and post-processing](https://github.com/Tulirous/ARC-AGI-3D/commit/d65075c) and [Three.js r180](../../site/vendor/THIRD_PARTY_NOTICES.txt).
