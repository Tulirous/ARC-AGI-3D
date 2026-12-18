# 机器人相机

[![English](../../docs/assets/en.svg)](README.md)

[下载与自测](../../docs/quickstart.zh-CN.md) · [模型接口](../../docs/policy-integration.zh-CN.md)

相机渲染器已随运行包提供。以下图片是固定种子 42 的首帧原图。运行 `python3.12 start.py --track g1-f --output first-look` 即可查看图书馆里的动作前后画面和 `probe.json`，无需自行构建渲染器。

| Unitree G1 · RF10-L1 | AlohaMini2 · RF08-L1 | Quanta X1 Pro/G · RF02-L1 |
|---|---|---|
| ![网球场](samples/g1-a5.png) | ![前向相机](samples/mini2-a5.png) | ![图书馆](samples/quanta-a5.png) |

模型收到的是 320 × 240 RGB PNG。Unitree G1 的上下黑边用于保留相机视野。场景标牌保留原文。部分液体、喷粉和天气特效与网页演示有差异。模型只使用 SDK 提供的观测。

画面采用 [juyi404 的光照和后处理](https://github.com/Tulirous/ARC-AGI-3D/commit/d65075c)与 [Three.js r180](../../site/vendor/THIRD_PARTY_NOTICES.txt)。两个运行包使用同一组[渲染文件](../preview.json)。

## 无头 GPU 加速

`arc_live.py` 无需 X11 或 Xvfb 即可在无头服务器上渲染正式 Three.js 画面。默认配置（`ARC_CHROME_GL=auto`）优先启用 GPU ANGLE-EGL（`--use-gl=angle --use-angle=gl-egl`），在无 GPU 或 WebGL 2 上下文失效时自动回退到 CPU SwiftShader。可通过 `ARC_CHROME_GL=swiftshader` 强制 CPU 渲染，或设置 `ARC_CHROME_GL=egl` 强制 GPU EGL。已发布的 `v0.1.0a5` 预编译二进制归档保留原 SwiftShader 副本，直至下次二进制发版更新。
