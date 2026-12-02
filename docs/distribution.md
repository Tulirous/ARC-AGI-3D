# Distribution boundary

The public repository contains interfaces, evaluation-client tooling, examples and documentation. Private scene implementations, task state machines, authoritative judgments and environment build sources are maintained outside it.

The runtime is intended to be distributed as a Linux x86_64 container containing compiled implementation modules, required assets and dependency notices. The source-loading and browser-authority migrations must pass regression and package inspection before that distribution is released.

Compiled local execution does not make a user's machine a trusted evaluator. Runtime assets and state can be inspected, and compiled code can be analyzed. Official results therefore rely on maintainer-controlled reruns rather than a local success flag.

Third-party models, textures, meshes, libraries and robot definitions keep their original distribution conditions. Runtime packaging must include an inventory, provenance, notices and the applicable permissions. Inclusion in this source tree or a simulation screenshot is not a blanket grant for third-party redistribution.

The `site/assets/` captures are archived project simulation images used to illustrate the environment. Their provenance is recorded in `site/assets/README.md`. They are not photographs of physical robots, current release screenshots or proof of task completion.
