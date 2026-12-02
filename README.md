<div align="center">

# Anchored Residual Improvement from Successful Experience (ARISE)

English | [中文](README.zh-CN.md)

📄 Paper (arXiv, coming soon) &nbsp;|&nbsp; 🌐 Project Page (coming soon) &nbsp;|&nbsp; [🤗 T5 VLA (π0.5)](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05) &nbsp;|&nbsp; [🤗 WALL-OSS-1.0-lite](https://huggingface.co/x-square-robot/wall-oss-1.0-lite-robodojo) &nbsp;|&nbsp; [RLinf](https://github.com/RLinf/RLinf)

[![License](https://img.shields.io/badge/License-Apache%202.0-green)](LICENSE)
[![HF T5 VLA](https://img.shields.io/badge/%F0%9F%A4%97%20HF-T5%20VLA%20(%CF%800.5)-blue)](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05)

</div>

A training recipe that makes RL Token (RLT) training stable and effective in
practice, integrated as config-selectable techniques on top of
[RLinf](https://github.com/RLinf/RLinf)'s public RLT implementation
(RLInf-RLT). This repository is the code companion of the ARISE technical
report.

<div align="center">
<img src="assets/arise_method_overview.png" width="95%">
<p><em>The five techniques in ARISE: Split-Path Clipping, Critic LayerNorm, Residual Actor, Success Anchors, and Chunk-Level gSDE.</em></p>
</div>

## Contents

- [Why ARISE?](#why-arise)
- [Results](#results)
- [Techniques and config keys](#techniques-and-config-keys)
- [Notes and caveats](#notes-and-caveats)
- [Data and reference VLA](#data-and-reference-vla)
- [Environment setup](#environment-setup)
- [Quick start](#quick-start)
- [Citation](#citation)

<details>
<summary><b>Repository layout</b></summary>

```
ARISE/
├── RLinf/            # RLinf submodule (RLT worker/model code + ARISE techniques)
├── examples/         # Task configs: peg_insertion_side, t5_letter_ensemble,
│                     # robodojo_build_tower
└── assets/           # Figures from the technical report
```

</details>

## Why ARISE?

RLT keeps the VLA frozen and learns a small actor–critic over a compact token
readout of its features, but in our experiments on new tasks the stock
RLInf-RLT recipe can fail to learn at all. The report analyzes two failure
modes in controlled experiments:

- **Critic hacking.** The Actor maximizes Q in action regions where the Critic
  is never supervised, and TD bootstrapping amplifies the inflated estimates.
  During warm-up on T5 · Letter Ensemble, mean Q on a fixed batch climbs to
  2.18×10⁶ although episode returns are bounded by 1, the action-gradient norm
  reaches ~1.24×10⁵, and the Q term overwhelms the BC term by five orders of
  magnitude — post-warm-up test success collapses to 0%. Disabling the Q term
  keeps the same Critic stable throughout warm-up, isolating the cause. Critic
  LayerNorm keeps mean Q below 1 across all 30,000 warm-up updates and restores
  a balanced Q/BC loss ratio (0.081 vs. 0.076).
- **Failed capability inheritance.** Asking a lightweight MLP to reconstruct
  complete action chunks from compact features forces it to relearn what the
  VLA already knows. On RoboDojo Build Tower (1,050-step episodes), the Direct
  Actor never closes its right gripper, times out on all 20 matched layouts,
  and never succeeds in 20 training rounds — even though the frozen VLA
  completes 60% of the test layouts. The Residual Actor keeps that capability
  through a skip connection and learns only bounded corrections.

<div align="center">
<img src="assets/critic_layernorm_diagnostics.png" width="95%">
<p><em>Left: Critic dynamics during warm-up. RLInf-RLT's mean Q and TD error explode (dashed); disabling the Q term (dash-dotted, w_Q=0) keeps the same Critic stable, ruling out standalone TD divergence; Critic LayerNorm (solid) prevents the inflation. Right: post-warm-up test success and Actor diagnostics at 30k updates.</em></p>
</div>

## Results

<div align="center">
<img src="assets/t5_teaser.png" width="75%">
<p><em>T5 · Letter Ensemble: ARISE vs. RLInf-RLT + Critic LayerNorm. Stock RLInf-RLT stays at 0% after warm-up due to Critic hacking, so the LayerNorm-stabilized variant is shown.</em></p>
</div>

- **T5 · Letter Ensemble** (critical phase, 100 fixed test starts): ARISE
  reaches 78% test success with only 560 online episodes — less than half the
  1,200 episodes RLInf-RLT + Critic LayerNorm needs for a comparable rate — and
  86% at round 100. The frozen VLA completes 28%.
- **RoboDojo Build Tower** (full episode, 50 fixed test layouts): RLInf-RLT's
  Actor never succeeds in 20 training rounds, while ARISE preserves the frozen
  VLA's 60% after warm-up (66% at round 0) and raises it to 74% at round 15.
- **ManiSkill Side Peg Insertion** (critical phase, 100 fixed test starts): on
  RLInf-RLT's original benchmark both methods train stably; ARISE matches or
  exceeds the baseline at every checkpoint (92% at round 0, 99% at round 120,
  vs. the VLA's 86%), confirming its modifications do not degrade tasks where
  the baseline already works.

## Techniques and config keys

The default configuration is the full ARISE recipe: the first four techniques
below are enabled, and rollout exploration uses ordinary Gaussian noise, with
chunk-level gSDE enabled per task where it helps (Build Tower). Every technique
remains a config switch---set the key back to its stock RLInf-RLT value
(`false`, `direct`, `gaussian`) to recover the baseline behavior. Code-level
defaults inside the RLinf submodule still follow stock RLInf-RLT; the ARISE
defaults below come from this repository's configs.

| Technique | Config key | ARISE default | Notes |
|---|---|---|---|
| Split-Path Clipping | `algorithm.split_path_clipping` | `true` | Q evaluates `clip(u)`; BC fits pre-clip `u` against `clip(anchor)`; reference inputs clipped before conditioning. |
| Critic LayerNorm | `actor.model.critic_layernorm` | `true` | LN between hidden Linear and ReLU in both Q heads. New LN parameters require a fresh joint warm-up. |
| Residual Actor | `actor.model.actor_type: residual` | `residual` | `mu = clip(a_tilde) + scale*tanh(f(x, clip(a_tilde)))`, zero-init output layer; reference dropout is ignored. `actor.model.residual_scale` (scalar or per-coordinate). |
| Success Anchors | `algorithm.success_anchor` | `true` | Anchors BC to recorded executed actions on the executed prefix of successful episodes, VLA reference otherwise. |
| Chunk-level gSDE | `actor.model.exploration_type: gsde` | `gaussian` | Rollout-only exploration noise `W·phi`; matrix resampled every `actor.model.gsde_share_chunks` chunks; `actor.model.gsde_matrix_sigma` is the matrix entry std. Actor updates keep ordinary Gaussian noise; evaluation is noise-free. |

The recipe code paths are `RLTTD3FSDPPolicy` (`algorithm.loss_type: rlt_td3`)
with `RLTTD3MLPPolicy` (`actor.model.model_type: rlt_td3_mlp_policy`), plus the
shared `RLTACLossMixin` critic loss.

## Notes and caveats

- **Success Anchors data requirements**: replay rows need `success_flags`, derived
  on ingestion from rewards assuming a unit success return (`sum == 1.0`). Custom
  in-memory replay builders bypassing the ingestion hook must provide the field.
  It also requires `reference_dropout_prob == 0.0` (full reference) and `dones`
  in the batch; both are validated loudly.
- **Anchor step semantics**: on episodes that terminate early, only the executed
  prefix is anchored to the recorded action; unexecuted trailing steps keep the
  VLA reference.
- **Env slot identity**: gSDE per-slot streams use batch slot indices as env
  identities, which assumes a stable vectorized env layout. gSDE stream state is
  not yet wired into checkpoints.
- **Examples**: `peg_insertion_side.yaml` composes from the public
  `env/maniskill_rlt` env configs; `t5_letter_ensemble.yaml` and
  `robodojo_build_tower.yaml` carry complete algorithm/model sections and mark
  their env sections as TODO (the task env implementations are not part of
  upstream RLinf). The Peg config deliberately does not include the stock
  `rlt_policy_switch` expert-takeover section (VLA handoffs + autonomous
  rollouts + Success Anchors instead).
- **Action bounds** follow the stock RLinf convention: normalized actions in
  `[-1, 1]`.

## Data and reference VLA

- **ManiSkill Side Peg Insertion** (fully reproducible): the reference VLA is a
  π0.5-based model behavior-cloned on the public
  [`RLinf/rlt-maniskill-PegInsertionSide-v1-400-succ`](https://huggingface.co/datasets/RLinf/rlt-maniskill-PegInsertionSide-v1-400-succ)
  dataset (pre/post handoff trajectories at a 5:1 ratio for 5,000 steps). Initial
  warm-up replay is built from frozen-VLA rollouts on that dataset plus the 400
  official demonstrations.
- **T5 · Letter Ensemble**: the reference VLA is a π0.5 fine-tuned checkpoint
  hosted at [`Julian2002/ARISE-T5-VLA-PI05`](https://huggingface.co/Julian2002/ARISE-T5-VLA-PI05)
  on Hugging Face (86.5% qualified handoff rate, 173/200, retested on the full
  200-scenario development bank). The task env itself is not part of
  upstream RLinf and must be provided by the user (see the TODO section in
  `examples/t5_letter_ensemble.yaml`).
- **RoboDojo Build Tower**: the reference VLA is the publicly available
  WALL-OSS-1.0-lite model, hosted at
  [`x-square-robot/wall-oss-1.0-lite-robodojo`](https://huggingface.co/x-square-robot/wall-oss-1.0-lite-robodojo)
  on Hugging Face. The env implementation is likewise user-provided
  (see `examples/robodojo_build_tower.yaml`).

Warm-up initial replay must carry the standard RLT transition fields; when
`success_anchor` is enabled, rows also need `success_flags` (derived from rewards
assuming sparse unit success returns, or provided by your data builder).

## Environment setup

- Python ≥ 3.10 (3.11 recommended) and an NVIDIA GPU for training.
- Install RLinf's environment (deps, ManiSkill, simulator backends):

  ```bash
  cd RLinf
  bash requirements/install.sh embodied --env maniskill
  ```

- Configs are Hydra YAML resolved through the embodied searchpath. Point
  `EMBODIED_PATH` at the RLinf embodied examples when using the default
  searchpath:

  ```bash
  export EMBODIED_PATH=/path/to/ARISE/RLinf/examples/embodiment
  python RLinf/examples/embodiment/train_embodied_agent.py --config-name /path/to/ARISE/examples/peg_insertion_side.yaml
  ```

- Base version for reproduction: the RLinf submodule is pinned to upstream
  `c663d6f3` (2026-11-29) plus the ARISE technique commits on top.

## Quick start

```bash
cd RLinf && bash requirements/install.sh embodied --env maniskill
export EMBODIED_PATH=/path/to/ARISE/RLinf/examples/embodiment
python RLinf/examples/embodiment/train_embodied_agent.py --config-name /path/to/ARISE/examples/peg_insertion_side.yaml
```

The RLinf submodule is an unmodified upstream base (0 ahead) plus the ARISE
technique commits; sync it with `git -C RLinf fetch upstream` as needed.

## Citation

The ARISE technical report is in preparation; the arXiv link is coming soon.
If you use ARISE in your work, please cite:

```bibtex
@misc{lu2026arise,
  title  = {ARISE: Understanding Failure Modes and Improving the Performance of RLT in Practice},
  author = {Lu, Junyu and Liu, Jinwei and Weng, Shichao and Zhou, Yuhua and Qian, Cheng and Luo, Haojie and Zhang, Wantong and Wang, Zhiqiang and Feng, Zixuan and Wang, Rongfeng and Xiao, Chuan and Zheng, Shuyuan and Du, Jinwei and Feng, Tiancheng and Li, Xi},
  year   = {2026},
  note   = {Technical report, arXiv link coming soon},
}
```
