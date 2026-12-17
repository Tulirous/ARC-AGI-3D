# Distribution boundary

The public repository contains interfaces, evaluation-client tooling, examples and documentation. Private scene implementations, task state machines, authoritative judgments and environment build sources are maintained outside it.

## Preview packages

The [quickstart](quickstart.md) lists the current [v0.1.0a5 release assets](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a5), prerequisites and startup commands. Check availability for the robot you intend to test. A Git clone or GitHub source archive contains the client and support files. Obtain the matching runtime separately.

The development packages target Ubuntu 24.04 x86_64 with system CPython 3.12. They include Node.js 22.18.0. G1/F and AlohaMini2 use MuJoCo 3.3.7. Quanta X1 Pro/G uses a separate MuJoCo 4.1.0 package. Follow each package's instructions and retain its notices. The Docker launcher in `scripts/runtime.py` has a separate manifest for a certified image and remains gated pending acceptance.

Both v0.1.0a5 packages include the `arc-live-20261217` renderer and visual assets for 24 public levels. Install a recent Google Chrome or Chromium separately and run as a non-root user with a working browser sandbox. SwiftShader renders each observation locally on the CPU. The renderer does not fetch assets from the website or call external services. A missing browser stops rendering. The [previous package](https://github.com/Tulirous/ARC-AGI-3D/releases/tag/v0.1.0a4) used simplified physics geometry without a browser.

Only the six even-numbered scenes are in scope for a public self-test. The preview keeps official instances of the remaining six scenes outside the download. Public site demonstrations include all twelve scene families.

## Official evaluation

A local user can inspect runtime assets, binary code and state. Public scores require an independent maintainer run across all 96 episodes in a fixed environment. Local reports are optional. [Register a request](submissions.md) without sharing credentials.

## Asset provenance

Third-party models, textures, meshes, libraries and robot definitions keep their original distribution conditions. Runtime packaging must include an inventory, provenance, notices and the applicable permissions. Inclusion in this source tree or a simulation screenshot is not a blanket grant for third-party redistribution.

The `site/assets/` captures are archived project simulation images used to illustrate the environment. Their provenance is recorded in `site/assets/README.md`. They are not photographs of physical robots, current release screenshots or proof of task completion.
