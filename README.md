<p align="center"><img src="assets/dobot-logo-horizontal.png" width="156" alt="Dobot Robotics"></p>

<h1 align="center">Anchored Residual Improvement from Successful Experience</h1>
<p align="center"><strong>Understanding Failure Modes and Improving the Performance of RLT in Practice</strong></p>

<p align="center">Junyu Lu<sup>*</sup> · Jinwei Liu<sup>*</sup> · Shichao Weng<sup>*</sup> · Yuhua Zhou · Cheng Qian · Haojie Luo · Wantong Zhang<br>
Zhiqiang Wang · Zixuan Feng · Rongfeng Wang · Chuan Xiao · Shuyuan Zheng<br>
Jinwei Du<sup>†</sup> · Tiancheng Feng<sup>†</sup> · Guanwu Li<sup>‡</sup></p>
<p align="center"><sub>* Equal contribution &nbsp; · &nbsp; † Project leaders &nbsp; · &nbsp; ‡ Corresponding author</sub></p>

<p align="center"><b>English</b> · <a href="README.zh-CN.md">简体中文</a></p>
<p align="center"><a href="#news">News</a> · <a href="#examples">Examples</a> · <a href="#results">Results</a> · <a href="#method">Method</a> · <a href="#start">Quick start</a> · <a href="#release">Resources</a> · <a href="#cite">Citation</a> · <a href="#contact">Contact</a></p>
<p align="center">
  <a href="https://arxiv.org/pdf/2612.05720"><img src="https://img.shields.io/badge/arXiv-2612.05720-b31b1b" alt="Paper: arXiv 2612.05720"></a>
  <a href="https://embodied-dobot.github.io/DOBOT-ARISE/"><img src="https://img.shields.io/badge/Project_Page-ARISE-155a9a?style=flat-square" alt="ARISE project page"></a>
</p>

ARISE keeps the vision–language–action model (VLA) frozen and learns a small policy that corrects its proposed actions. The report follows two failures in RL Token training: a Critic that assigns enormous value to ineffective actions, and an Actor that loses a manipulation skill the VLA already has.

On **Letter Ensemble**, ARISE reaches **78% test success in 560 online episodes**. RLInf-RLT with Critic LayerNorm reaches the same score in **1,200 episodes**.

<a id="news"></a>
## What's NEW!

- **2026-12-02** · We released v0.1 of the ARISE algorithm implementation.

<a id="examples"></a>
## Examples

Select a task to open its YAML recipe.

<table align="center"><tr>
<td align="center" width="33%"><a href="examples/letter_ensemble.yaml"><img src="assets/letter_ensemble.png" height="145" alt="A gripper aligns a letter with its slot"><br><b>Letter Ensemble</b></a><br><sub>RoboFineMani · Post-handoff insertion</sub></td>
<td align="center" width="33%"><a href="examples/robodojo_build_tower.yaml"><img src="assets/robodojo_build_tower.png" height="145" alt="Two robot arms assemble a tower"><br><b>Build Tower</b></a><br><sub>RoboDojo · Bimanual rollout</sub></td>
<td align="center" width="33%"><a href="examples/peg_insertion_side.yaml"><img src="assets/peg_insertion.png" height="145" alt="A robot guides a peg into a side-facing hole"><br><b>Side Peg Insertion</b></a><br><sub>ManiSkill · Post-handoff insertion</sub></td>
</tr></table>

For an exploration example, compare [Letter Ensemble][letter-config], which uses Gaussian action noise, with [Build Tower][tower-config], where each environment reuses its gSDE matrix for two action chunks. For the two-stage RLT training workflow, see the ManiSkill Peg configurations for [RL Token training][peg-stage1] and [TD3 training][peg-stage2].

<a id="results"></a>
## Results

<p align="center"><a href="assets/letter_ensemble_teaser.png"><img src="assets/letter_ensemble_teaser.png" width="520" alt="Letter Ensemble training and test success versus online episodes"></a></p>

| Benchmark | What the policy controls | Frozen VLA | ARISE after warm-up | ARISE online |
|:--|:--|--:|--:|:--|
| [Letter Ensemble][letter-config] | Letter insertion after handoff · 100 starts | 28% | 35% | **86%** at round 100 |
| [RoboDojo Build Tower][tower-config] | Full bimanual episode · 50 layouts | 60% | 66% | **74%** at round 15, 72% at round 20 |
| [ManiSkill Side Peg Insertion][peg-config] | Peg insertion after handoff · 100 starts | 86% | 92% | **99%** at round 120 |

All scores are closed-loop test success with exploration disabled. Each task uses the same fixed starts across checkpoints. On Letter Ensemble, the normalized area under the test success curve over rounds 0–100 is **70.78%** for ARISE and **63.27%** for RLInf-RLT with Critic LayerNorm.

<a id="method"></a>
## Method

The Actor sees an RL Token, the robot state and the frozen VLA’s reference action chunk. Its output layer starts at zero, so the initial residual policy follows the legal VLA command. The Critic then supplies the gradient for learning corrections.

<p align="center"><img src="assets/arise_method_overview.png" width="900" alt="The five ARISE techniques from action clipping to chunk-level exploration"></p>

| Technique | What it changes | Configuration |
|:--|:--|:--|
| Split-Path Clipping | The Critic scores the clipped command. The imitation loss compares the raw Actor output with a legal target, preserving a gradient outside the action bounds. | `algorithm.split_path_clipping` and `actor.model.split_path_clipping` |
| Critic LayerNorm | Normalizes each hidden layer before ReLU to stabilize Q estimates during warm-up. | `actor.model.critic_layernorm` |
| Residual Actor | Adds a bounded correction to the VLA reference. | `actor.model.actor_type: residual` and `residual_scale` under `actor.model` |
| Success Anchors | Imitates the recorded action on executed steps of successful episodes. Other steps use the stored VLA reference. | `algorithm.success_anchor` |
| Chunk-Level gSDE | Multiplies the Actor’s last hidden features by a noise matrix to generate a perturbation for the whole chunk. Each environment resamples its matrix every *n* chunks. | `actor.model.exploration_type: gsde` and `gsde_share_chunks` under `actor.model` |

The report uses Gaussian exploration on Letter Ensemble and Peg. The Build Tower example uses gSDE with `n=2` and matrix-entry standard deviation `0.1`. In this release, gSDE affects rollout exploration. Actor updates retain the configured TD3 Gaussian action noise.

<a id="critic-diagnostics"></a>
<details>
<summary><strong>Inside the Letter Ensemble failure case</strong></summary>

After 30,000 warm-up updates, the original Critic assigns a mean Q of 2.18 million to a fixed probe batch. Episode returns are bounded by one. With the Actor’s Q weight set to zero, the same unnormalized Critic stays stable. Adding Critic LayerNorm lets the Actor optimize Q and restores post-warm-up test success from 0% to 29%.

<p align="center"><img src="assets/critic_layernorm_diagnostics.png" width="850" alt="Letter Ensemble Critic dynamics and closed-loop test success under three warm-up settings"></p>

</details>

<a id="start"></a>
## Quick start

The three task recipes live in [examples/](examples/). The pinned RLinf submodule contains the [Actor and Critic][policy] and the [TD3 training worker][worker].

**Inspect the three recipes on CPU.** With Git and [uv](https://docs.astral.sh/uv/) installed, run the following to print each task’s Actor and exploration type.

```bash
git clone --recurse-submodules https://github.com/embodied-dobot/DOBOT-ARISE.git
cd DOBOT-ARISE
export EMBODIED_PATH="$PWD/RLinf/examples/embodiment"
uv run --no-project --with hydra-core==1.3.2 python - <<'PYTHON'
from pathlib import Path
from hydra import compose, initialize_config_dir

with initialize_config_dir(config_dir=str(Path("examples").resolve()), version_base="1.1"):
    for path in sorted(Path("examples").glob("*.yaml")):
        model = compose(config_name=path.stem).actor.model
        print(path.stem, model.actor_type, model.exploration_type)
PYTHON
```

Expected output

```text
peg_insertion_side residual gaussian
robodojo_build_tower residual gsde
letter_ensemble residual gaussian
```

**Set up ManiSkill training.** On a Linux machine with an NVIDIA GPU, run the installer from the pinned submodule. The OpenPI installer’s environment name is `maniskill_libero`.

```bash
(cd RLinf && bash requirements/install.sh embodied --model openpi --env maniskill_libero)
source RLinf/.venv/bin/activate
```

For Peg, start with RLinf’s [Stage 1 token configuration][peg-stage1] and [Stage 2 TD3 configuration][peg-stage2]. Set the VLA and token checkpoint paths, select the rollout and environment settings for your hardware, and apply the [ARISE Peg recipe][peg-config]. The report’s π0.5 reference was trained on the 400 demonstrations for 5,000 BC steps, weighting pre-handoff action steps five times as heavily as post-handoff steps. Letter Ensemble and Build Tower include the algorithm and model settings; their task-specific training and test environment adapters are pending release.

<details>
<summary><strong>Replay and rollout conventions</strong></summary>

- Use normalized action coordinates in `[-1, 1]`. Store the original VLA reference with each transition.
- Success Anchors use `success_flags` and `dones`, with `algorithm.reference_dropout_prob: 0.0`. The ingestion hook derives episode success for sparse unit rewards. Custom replay builders can supply the flag directly. [Replay ingestion][replay]
- The gSDE matrix follows its vectorized environment slot. Keep slot identities stable across chunks. Checkpoints currently omit the per-slot exploration stream state.

</details>

<a id="release"></a>
## Release resources

| Resource | Availability |
|:--|:--|
| Technical report (PDF / arXiv) | [PDF](https://arxiv.org/pdf/2612.05720) |
| Project page | [ARISE](https://embodied-dobot.github.io/DOBOT-ARISE/) |
| Reference VLA checkpoints | [Letter Ensemble π0.5][letter-model] · [RoboDojo WALL-OSS-1.0-lite][wall-model] |
| ManiSkill Peg demonstrations | [400 successful episodes in LeRobot format][peg-demos] |
| ARISE task configurations | [Letter Ensemble][letter-config] · [Build Tower][tower-config] · [Peg][peg-config] |

The [Letter Ensemble model card][letter-model] lists the FP32 action weights (`source19.npz`) and manifest. Its **86.5%** qualified handoff rate (173/200 full scenarios) measures whether the VLA reaches an eligible start. The **28%** in the results table measures insertion success from fixed starts.

<a id="cite"></a>
## Citation

```bibtex
@misc{lu2026arise,
  title  = {ARISE: Understanding Failure Modes and Improving the Performance of RLT in Practice},
  author = {Lu, Junyu and Liu, Jinwei and Weng, Shichao and Zhou, Yuhua and Qian, Cheng and Luo, Haojie and Zhang, Wantong and Wang, Zhiqiang and Feng, Zixuan and Wang, Rongfeng and Xiao, Chuan and Zheng, Shuyuan and Du, Jinwei and Feng, Tiancheng and Li, Guanwu},
  year   = {2026},
  note   = {Technical report},
}
```

## Acknowledgments

ARISE builds on [RL Token](https://arxiv.org/abs/2604.23073) and [RLinf](https://github.com/RLinf/RLinf), whose implementation provides the training infrastructure and the RLT baseline used in this report.

[Apache 2.0 license](LICENSE)

<a id="contact"></a>
## Contact

- **Research questions** · 
  - Junyu Lu (first author): [jun_yu_lu@163.com](mailto:jun_yu_lu@163.com)
  - Guanwu Li (corresponding author): [lixi@dobot-robots.com](mailto:lixi@dobot-robots.com)
- **Project inquiries** · Dobot Shanghai Engineering Team, [embodied@dobot-robots.com](mailto:embodied@dobot-robots.com)
- **Bugs and feature requests** · [GitHub Issues](https://github.com/embodied-dobot/DOBOT-ARISE/issues/new/choose)

[letter-config]: examples/letter_ensemble.yaml
[tower-config]: examples/robodojo_build_tower.yaml
[peg-config]: examples/peg_insertion_side.yaml
[policy]: https://github.com/lu-jun-yu/RLinf/blob/905a48c3f9360d5041e76a5d2c85ef15584234a8/rlinf/models/embodiment/mlp_policy/rlt_td3_mlp_policy.py
[worker]: https://github.com/lu-jun-yu/RLinf/blob/905a48c3f9360d5041e76a5d2c85ef15584234a8/rlinf/workers/actor/fsdp_rlt_td3_policy_worker.py
[replay]: https://github.com/lu-jun-yu/RLinf/blob/905a48c3f9360d5041e76a5d2c85ef15584234a8/rlinf/workers/actor/fsdp_rlt_ac_policy_worker.py
[peg-stage1]: https://github.com/lu-jun-yu/RLinf/blob/905a48c3f9360d5041e76a5d2c85ef15584234a8/examples/sft/config/maniskill_rlt_stage1_sft_openpi_pi05.yaml
[peg-stage2]: https://github.com/lu-jun-yu/RLinf/blob/905a48c3f9360d5041e76a5d2c85ef15584234a8/examples/embodiment/config/maniskill_rlt_stage2_td3_mlp.yaml
[letter-model]: https://huggingface.co/Julian2002/ARISE-LetterEnsemble-VLA-PI05
[wall-model]: https://huggingface.co/x-square-robot/wall-oss-1.0-lite-robodojo
[peg-demos]: https://huggingface.co/datasets/RLinf/rlt-maniskill-PegInsertionSide-v1-400-succ
