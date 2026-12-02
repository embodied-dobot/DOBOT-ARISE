# DOBOT ARISE

[English](README.md) | [中文](README.zh.md)

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-ff9500?style=flat-square&logo=python)](https://www.python.org/)
[![C++17](https://img.shields.io/badge/C%2B%2B-17-00599C?style=flat-square&logo=cplusplus)](https://isocpp.org/)
[![Status](https://img.shields.io/badge/status-initializing-lightgrey?style=flat-square)](CHANGELOG.md)

> **当前状态：** 仓库脚手架已搭建，项目定位、架构与数据集正在确定中。
> 标注 `TODO` 的段落为占位内容，由对应团队补充。

---

## 项目简介

**DOBOT ARISE** 由越疆科技上海工程团队开发。团队聚焦 **VLA（视觉-语言-动作）模型**、
**肢体运动控制** 与 **模仿学习**，面向新一代机械臂与人形机器人平台。

<!-- TODO: 替换为对本仓库具体职责的 2–4 句描述。 -->

---

## 功能特性

<!-- TODO: 首个里程碑完成后补充实际能力清单。参考骨架： -->

* **运动控制管线** —— 关节空间与笛卡尔空间控制，阻抗/导纳调节。
* **操作技能集** —— 抓取、插入、拧紧、交接等带力觉反馈的原子技能。
* **学习栈** —— 模仿学习（ACT / Diffusion Policy）与强化学习后训练。
* **仿真环境** —— Isaac Sim / MuJoCo，配套 sim2real 迁移工具。
* **数据管线** —— 遥操作采集、格式转换、数据集版本管理。

---

## 目录结构

```text
.
├── docs/               # 设计文档、API 说明、教程
├── source/             # Python 包（训练、控制、数据）
├── cpp/                # C++/ROS2 组件（部署、驱动）
├── scripts/            # 入口脚本：训练 / 评测 / 部署 / 转换
├── configs/            # 实验与部署用的 YAML 配置
├── docker/             # 容器镜像与编排文件
├── tests/              # 单元与集成测试
├── .github/            # CI 工作流、Issue 与 PR 模板
├── CHANGELOG.md
├── CONTRIBUTING.md
└── LICENSE
```

<!-- TODO: 按真实目录结构创建或调整上面的树。 -->

---

## 环境安装

### 依赖要求

| 组件 | 版本 |
| --- | --- |
| Python | 3.10+ |
| CUDA | 12.x（推荐） |
| CMake | 3.22+ |
| ROS 2 | Humble / Jazzy（仅 `cpp/` 组件需要） |

### Python 环境

```bash
conda create -n arise python=3.10 -y
conda activate arise
pip install -r requirements.txt
```

### C++ / ROS 2 构建

```bash
colcon build --symlink-install
source install/setup.bash
```

---

## 快速开始

```bash
# TODO: 替换为真实入口
python scripts/train.py --config configs/example.yaml
```

---

## 开发流程

```bash
pre-commit install          # 每个克隆执行一次即可
pre-commit run --all-files  # 全量格式化与检查
pytest -q                   # 运行测试
```

编码规范、提交信息格式与评审规则见 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 数据与权重

大文件**不直接提交**。仓库已内置 [`.gitattributes`](.gitattributes)，权重、数据集与
媒体文件通过 **Git LFS** 管理。存储位置与访问方式：

<!-- TODO: 说明数据集/权重存放位置（NAS / OSS / Hugging Face / LFS）。 -->

---

## 参与贡献

1. 从 `main` 切分支：`git switch -c feat/<简要描述>`
2. 提交保持原子性，遵循 `type(scope): subject` 格式。
3. 推送前执行 `pre-commit run --all-files` 与 `pytest -q`。
4. 发起 Pull Request 并按模板填写说明。

---

## 许可证

本项目采用 [Apache License 2.0](LICENSE) 许可协议。

---

## 联系方式

* 越疆科技上海工程团队 —— embodied@dobot-robots.com
* 问题与需求：请使用仓库的 Issue 模板提交。
