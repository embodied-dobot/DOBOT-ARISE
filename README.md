# DOBOT ARISE

[English](README.md) | [中文](README.zh.md)

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-ff9500?style=flat-square&logo=python)](https://www.python.org/)
[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C?style=flat-square&logo=cplusplus)](https://isocpp.org/)
[![Status](https://img.shields.io/badge/status-initializing-lightgrey?style=flat-square)](CHANGELOG.md)

> **Status:** repository scaffolded. Project scope, architecture and datasets are being defined.
> Section bodies marked with `TODO` are placeholders to be filled in by the owning team.

---

## Overview

**DOBOT ARISE** is developed by the Dobot Shanghai Engineering Team, which focuses on
**VLA (Vision-Language-Action)** models, **limb motion control**, and **imitation learning**
for next-generation robotic arms and humanoid platforms.

<!-- TODO: replace with a 2-4 sentence description of what this specific repository does. -->

---

## Features

<!-- TODO: list the actual capabilities once the first milestone lands. Suggested skeleton: -->

* **Motion control pipeline** — joint-space and Cartesian control, impedance/admittance regulation.
* **Manipulation skills** — grasp, insert, screw, hand-over primitives with force feedback.
* **Learning stack** — imitation learning (ACT / Diffusion Policy) and RL post-training.
* **Simulation** — Isaac Sim / MuJoCo environments with sim2real transfer utilities.
* **Data pipeline** — teleoperation capture, format conversion, dataset versioning.

---

## Repository layout

```text
.
├── docs/               # design notes, API references, tutorials
├── source/             # Python packages (training, control, data)
├── cpp/                # C++/ROS2 components (deploy, drivers)
├── scripts/            # entry points: train / eval / deploy / convert
├── configs/            # YAML configs for experiments and deployments
├── docker/             # container images and compose files
├── tests/              # unit and integration tests
├── .github/            # CI workflows, issue and PR templates
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

<!-- TODO: create the directories above (or adjust the tree) to match the real layout. -->

---

## Installation

### Prerequisites

| Component | Version |
| --- | --- |
| Python | 3.10+ |
| CUDA | 12.x (recommended) |
| CMake | 3.22+ |
| ROS 2 | Humble / Jazzy (only for `cpp/` components) |

### Python environment

```bash
conda create -n arise python=3.10 -y
conda activate arise
pip install -r requirements.txt
```

### C++ / ROS 2 build

```bash
colcon build --symlink-install
source install/setup.bash
```

---

## Quick start

```bash
# TODO: replace with the real entry point
python scripts/train.py --config configs/example.yaml
```

---

## Development workflow

```bash
pre-commit install          # enable hooks once per clone
pre-commit run --all-files  # format and lint everything
pytest -q                   # run the test suite
```

Coding conventions, commit message format and review rules are documented in
[CONTRIBUTING.md](CONTRIBUTING.md).

---

## Data and checkpoints

Large files are **not** committed directly. The repository ships with
[`.gitattributes`](.gitattributes) so that weights, datasets and media go through
**Git LFS**. Storage locations and access instructions:

<!-- TODO: document where datasets/checkpoints live (NAS / OSS / Hugging Face / LFS). -->

---

## Contributing

1. Branch from `main`: `git switch -c feat/<short-description>`
2. Keep commits focused; follow the `type(scope): subject` convention.
3. Run `pre-commit run --all-files` and `pytest -q` before pushing.
4. Open a pull request and fill in the template.

---

## License

Licensed under the [Apache License 2.0](LICENSE).

---

## Contact

* Dobot Shanghai Engineering Team — embodied@dobot-robots.com
* Issues and feature requests: use the repository issue templates.
