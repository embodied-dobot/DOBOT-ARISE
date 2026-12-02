<div align="center">

# Anchored Residual Improvement from Successful Experience（ARISE，基于成功经验的锚定残差改进）

[English](README.md) | 中文

📄 论文（arXiv，coming soon） &nbsp;|&nbsp; 🌐 项目主页（coming soon） &nbsp;|&nbsp; [🤗 T5 VLA (π0.5)](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05) &nbsp;|&nbsp; [🤗 WALL-OSS-1.0-lite](https://huggingface.co/x-square-robot/wall-oss-1.0-lite-robodojo) &nbsp;|&nbsp; [RLinf](https://github.com/RLinf/RLinf)

[![License](https://img.shields.io/badge/License-Apache%202.0-green)](LICENSE)
[![HF T5 VLA](https://img.shields.io/badge/%F0%9F%A4%97%20HF-T5%20VLA%20(%CF%800.5)-blue)](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05)

</div>

一套让 RL Token（RLT）在实践中稳定、有效训练的训练方案，以可选配置的形式集成在 [RLinf](https://github.com/RLinf/RLinf) 的公开 RLT 实现（RLInf-RLT）之上。本仓库是 ARISE 技术报告的代码配套。

<div align="center">
<img src="assets/arise_method_overview.png" width="95%">
<p><em>ARISE 的五项技术：分路裁剪、Critic LayerNorm、残差 Actor、成功锚点、Chunk 级 gSDE。</em></p>
</div>

## 目录

- [为什么需要 ARISE？](#为什么需要-arise)
- [实验结果](#实验结果)
- [技术与配置键](#技术与配置键)
- [注意事项](#注意事项)
- [数据与参考 VLA](#数据与参考-vla)
- [环境搭建](#环境搭建)
- [快速开始](#快速开始)
- [引用](#引用)

<details>
<summary><b>仓库结构</b></summary>

```
ARISE/
├── RLinf/            # RLinf 子模块（RLT worker/model 代码 + ARISE 技术）
├── examples/         # 任务配置：peg_insertion_side、t5_letter_ensemble、
│                     # robodojo_build_tower
└── assets/           # 技术报告中的图
```

</details>

## 为什么需要 ARISE？

RLT 保持 VLA 冻结，在其特征的紧凑 token 读出上学习一个小型 actor–critic；但我们在新任务上的实验发现，stock RLInf-RLT 配方可能完全学不动。技术报告在对照实验中分析了两类失效模式：

- **Critic Hacking**。Actor 在 Critic 从未被监督的动作区域抬高 Q 值，TD 自举进一步放大膨胀的估计。在 T5 · Letter Ensemble 的预热中，固定 batch 上的 mean Q 一路升到 2.18×10⁶（回合回报上界为 1），动作梯度模长达到约 1.24×10⁵，Q 项以近五个数量级的优势压过 BC 项——预热后测试成功率掉到 0%。关掉 Actor 目标中的 Q 项后，同一个 Critic 全程稳定，锁定了成因。Critic LayerNorm 让 mean Q 在全部 30,000 次预热更新中保持在 1 以下，并恢复 Q/BC 两项的量级平衡（0.081 vs. 0.076）。
- **能力继承失败**。让轻量级 MLP 从紧凑特征重建完整的动作 chunk，等于逼它重新学会 VLA 已经会的东西。在 RoboDojo Build Tower（1,050 步回合）上，Direct Actor 的右夹爪从未闭合，20 个匹配 layout 全部超时，20 轮训练中从未成功——而冻结 VLA 本身能完成 60% 的测试 layout。残差 Actor 通过跳连接保留这份能力，只学有界的修正量。

<div align="center">
<img src="assets/critic_layernorm_diagnostics.png" width="95%">
<p><em>左：预热期 Critic 动态。RLInf-RLT 的 mean Q 与 TD 误差爆炸（虚线）；关闭 Q 项（点划线，w_Q=0）后同一 Critic 稳定，排除单纯 TD 自举发散；Critic LayerNorm（实线）阻止膨胀。右：预热后测试成功率与 30k 更新处的 Actor 诊断。</em></p>
</div>

## 实验结果

<div align="center">
<img src="assets/t5_teaser.png" width="75%">
<p><em>T5 · Letter Ensemble：ARISE vs. RLInf-RLT + Critic LayerNorm。stock RLInf-RLT 因 Critic Hacking 预热后成功率恒为 0%，故展示 LayerNorm 稳定后的版本。</em></p>
</div>

- **T5 · Letter Ensemble**（关键阶段，100 个固定测试起点）：ARISE 只用 560 条在线 episode 就达到 78% 的测试成功率——不到 RLInf-RLT + Critic LayerNorm 达到可比水平所需 1,200 条的一半——并在第 100 轮达到 86%。冻结 VLA 为 28%。
- **RoboDojo Build Tower**（完整回合，50 个固定测试 layout）：RLInf-RLT 的 Actor 在 20 轮训练中从未成功；ARISE 在预热后保住了冻结 VLA 的 60%（第 0 轮 66%），并在第 15 轮提升到 74%。
- **ManiSkill Side Peg Insertion**（关键阶段，100 个固定测试起点）：在 RLInf-RLT 的原始基准上两种方法都训练稳定；ARISE 在每个 checkpoint 持平或超过基线（第 0 轮 92%、第 120 轮 99%，VLA 为 86%），确认这些改动不会拖累基线本来就擅长的任务。

## 技术与配置键

默认配置即完整 ARISE 配方：下表前四项技术默认开启，rollout 探索默认使用普通高斯噪声，Chunk 级 gSDE 按任务开启（如搭塔）。每项技术仍是配置开关——把对应键设回 RLInf-RLT 原生取值（`false`、`direct`、`gaussian`）即可逐项回到基线行为。RLinf 子模块代码内的默认值仍保持 RLInf-RLT 原生行为；下表的 ARISE 默认值由本仓库的配置给出。

| 技术 | 配置键 | ARISE 默认 | 说明 |
|---|---|---|---|
| 分路裁剪（Split-Path Clipping） | `algorithm.split_path_clipping` | `true` | Q 项评估 `clip(u)`；BC 项用裁剪前的 `u` 拟合 `clip(anchor)`；参考输入在 conditioning 前先裁剪。 |
| Critic LayerNorm | `actor.model.critic_layernorm` | `true` | 两个 Q 头的隐藏 Linear 与 ReLU 之间插入 LN。新增 LN 参数需要全新的联合预热。 |
| 残差 Actor（Residual Actor） | `actor.model.actor_type: residual` | `residual` | `mu = clip(a_tilde) + scale*tanh(f(x, clip(a_tilde)))`，输出层零初始化；reference dropout 被忽略。`actor.model.residual_scale`（标量或逐坐标）。 |
| 成功锚点（Success Anchors） | `algorithm.success_anchor` | `true` | 成功 episode 的执行前缀锚定到记录的执行动作，其余锚定到 VLA 参考。 |
| Chunk 级 gSDE | `actor.model.exploration_type: gsde` | `gaussian` | 仅 rollout 使用的探索噪声 `W·phi`；矩阵每 `actor.model.gsde_share_chunks` 个 chunk 重采；`actor.model.gsde_matrix_sigma` 为矩阵元素标准差。Actor 更新保持普通高斯噪声；评估无噪声。 |

方案执行路径为 `RLTTD3FSDPPolicy`（`algorithm.loss_type: rlt_td3`）+
`RLTTD3MLPPolicy`（`actor.model.model_type: rlt_td3_mlp_policy`），以及共享的
`RLTACLossMixin` Critic 损失。

## 注意事项

- **成功锚点的数据要求**：replay 行需要 `success_flags` 字段，默认在接入时由奖励推导（假设单位成功回报 `sum == 1.0`）。绕过接入钩子的自定义内存 replay 构建器必须自行提供该字段。同时要求 `reference_dropout_prob == 0.0`（完整参考）和 batch 中有 `dones`；两项缺失都会明确报错。
- **锚点逐步语义**：提前终止的 episode 只对执行前缀锚定到记录动作；未执行的尾部步保持 VLA 参考。
- **Env slot 标识**：gSDE 的按 slot 流以 batch slot 索引作为 env 标识，假设向量化 env 布局稳定。gSDE 流式状态尚未接入 checkpoint。
- **示例**：`peg_insertion_side.yaml` 组合自公开的 `env/maniskill_rlt` env 配置；`t5_letter_ensemble.yaml` 与 `robodojo_build_tower.yaml` 的 algorithm/model 段完整，env 段标记为 TODO（任务 env 实现不在 upstream RLinf 中）。Peg 配置刻意未包含 stock 的 `rlt_policy_switch` 专家接管段（改用 VLA 交接 + 自主 rollout + 成功锚点）。
- **动作范围**遵循 stock RLinf 惯例：归一化动作 `[-1, 1]`。

## 数据与参考 VLA

- **ManiSkill Side Peg Insertion**（可完整复现）：参考 VLA 为基于 π0.5、在公开数据集
  [`RLinf/rlt-maniskill-PegInsertionSide-v1-400-succ`](https://huggingface.co/datasets/RLinf/rlt-maniskill-PegInsertionSide-v1-400-succ)
  上以 5:1 的前/后交接轨迹比例 BC 训练 5,000 步的模型。预热初始 replay 由该数据集上的冻结 VLA rollout 加 400 条官方演示构成。
- **T5 · Letter Ensemble**：参考 VLA 为 π0.5 微调 checkpoint，托管于 Hugging Face
  [`Julian2002/ARISE-T5-VLA-PI05`](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05)
  （合格交接率 86.5%，173/200，在完整 200 场景开发集上重测）。任务 env 不在 upstream RLinf 中，需用户自备（见 `examples/t5_letter_ensemble.yaml` 的 TODO 段）。
- **RoboDojo Build Tower**：参考 VLA 为公开模型 WALL-OSS-1.0-lite，托管于 Hugging Face
  [`x-square-robot/wall-oss-1.0-lite-robodojo`](https://huggingface.co/x-square-robot/wall-oss-1.0-lite-robodojo)
  （X Square Robot 的 RoboDojo checkpoint）。env 实现同样需用户自备（见
  `examples/robodojo_build_tower.yaml`）。

预热初始 replay 需要标准的 RLT transition 字段；开启 `success_anchor` 时，行还需要 `success_flags`（默认由奖励推导，或由你的数据构建器提供）。

## 环境搭建

- Python ≥ 3.10（推荐 3.11），训练需要 NVIDIA GPU。
- 安装 RLinf 环境（依赖、ManiSkill、仿真后端）：

  ```bash
  cd RLinf
  bash requirements/install.sh embodied --env maniskill
  ```

- 配置为 Hydra YAML，经 embodied searchpath 解析。使用默认 searchpath 时，把
  `EMBODIED_PATH` 指向 RLinf 的 embodied 示例目录：

  ```bash
  export EMBODIED_PATH=/path/to/ARISE/RLinf/examples/embodiment
  python RLinf/examples/embodiment/train_embodied_agent.py --config-name /path/to/ARISE/examples/peg_insertion_side.yaml
  ```

- 复现基座版本：RLinf 子模块钉在 upstream `c663d6f3`（2026-11-29）+ ARISE 技术提交。

## 快速开始

```bash
cd RLinf && bash requirements/install.sh embodied --env maniskill
export EMBODIED_PATH=/path/to/ARISE/RLinf/examples/embodiment
python RLinf/examples/embodiment/train_embodied_agent.py --config-name /path/to/ARISE/examples/peg_insertion_side.yaml
```

RLinf 子模块为未修改的 upstream 基座（0 ahead）+ ARISE 技术提交；需要时执行
`git -C RLinf fetch upstream` 同步。

## 引用

ARISE 技术报告正在筹备中，arXiv 链接 coming soon。如果你在研究中使用了 ARISE，请引用：

```bibtex
@misc{lu2026arise,
  title  = {ARISE: Understanding Failure Modes and Improving the Performance of RLT in Practice},
  author = {Lu, Junyu and Liu, Jinwei and Weng, Shichao and Zhou, Yuhua and Qian, Cheng and Luo, Haojie and Zhang, Wantong and Wang, Zhiqiang and Feng, Zixuan and Wang, Rongfeng and Xiao, Chuan and Zheng, Shuyuan and Du, Jinwei and Feng, Tiancheng and Li, Xi},
  year   = {2026},
  note   = {Technical report, arXiv link coming soon},
}
```
