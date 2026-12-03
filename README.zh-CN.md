<p align="center"><img src="assets/dobot-logo-horizontal.png" width="156" alt="Dobot Robotics"></p>

<h1 align="center">Anchored Residual Improvement from Successful Experience</h1>
<p align="center"><strong>Understanding Failure Modes and Improving the Performance of RLT in Practice</strong></p>

<p align="center">Junyu Lu<sup>*</sup> · Jinwei Liu<sup>*</sup> · Shichao Weng<sup>*</sup> · Yuhua Zhou · Cheng Qian · Haojie Luo · Wantong Zhang<br>
Zhiqiang Wang · Zixuan Feng · Rongfeng Wang · Chuan Xiao · Shuyuan Zheng<br>
Jinwei Du<sup>†</sup> · Tiancheng Feng<sup>†</sup> · Guanwu Li<sup>‡</sup></p>
<p align="center"><sub>＊共同一作　 † 项目负责人　 ‡ 通讯作者</sub></p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b></p>
<p align="center"><a href="#news">动态</a> · <a href="#examples">示例</a> · <a href="#results">结果</a> · <a href="#method">方法</a> · <a href="#start">快速开始</a> · <a href="#release">资源</a> · <a href="#cite">引用</a> · <a href="#contact">联系</a></p>
<p align="center">
  <img src="https://img.shields.io/badge/Paper-Coming_soon-687585?style=flat-square" alt="Paper coming soon">
  <a href="https://embodied-dobot.github.io/DOBOT-ARISE/"><img src="https://img.shields.io/badge/Project_Page-ARISE-155a9a?style=flat-square" alt="ARISE 项目主页"></a>
</p>

ARISE 冻结视觉语言动作模型（VLA），只训练一个小型策略来修正 VLA 给出的动作。技术报告从 RL Token 训练中的两种失败入手：Critic 会给无效动作极高的 Q 值，Actor 也可能在预热后丢失 VLA 原本会做的动作。

在 **Letter Ensemble** 上，ARISE 用 **560 条在线轨迹**达到 **78% 测试成功率**，加入 Critic LayerNorm 的 RLInf-RLT 用 **1,200 条**达到同一水平。

<a id="news"></a>
## 项目动态

- **2026-12-02** · 我们发布了 ARISE 的算法实现 v0.1 版本。

<a id="examples"></a>
## 任务示例

点击任务可查看对应的 YAML 配置。

<table align="center"><tr>
<td align="center" width="33%"><a href="examples/letter_ensemble.yaml"><img src="assets/letter_ensemble.png" height="145" alt="夹爪将字母与槽口对齐"><br><b>Letter Ensemble</b></a><br><sub>RoboFineMani · 交接后插入</sub></td>
<td align="center" width="33%"><a href="examples/robodojo_build_tower.yaml"><img src="assets/robodojo_build_tower.png" height="145" alt="双臂协作完成搭塔"><br><b>搭塔</b></a><br><sub>RoboDojo · 双臂全程</sub></td>
<td align="center" width="33%"><a href="examples/peg_insertion_side.yaml"><img src="assets/peg_insertion.png" height="145" alt="机械臂将插销对准侧孔"><br><b>侧向插销</b></a><br><sub>ManiSkill · 交接后插入</sub></td>
</tr></table>

想看探索噪声的实现，可以对照使用高斯动作噪声的 [Letter Ensemble][letter-config] 和使用 gSDE 的[搭塔][tower-config]：搭塔中每个环境连续两个动作块复用同一噪声矩阵。想看两阶段训练流程，可以从 ManiSkill 插销的 [RL Token 训练配置][peg-stage1] 和 [TD3 训练配置][peg-stage2] 入手。

<a id="results"></a>
## 实验结果

<p align="center"><a href="assets/letter_ensemble_teaser.png"><img src="assets/letter_ensemble_teaser.png" width="520" alt="Letter Ensemble 训练与测试成功率随在线采样量的变化"></a></p>

| 任务 | 策略接管范围 | 冻结 VLA | ARISE 预热后 | ARISE 在线训练后 |
|:--|:--|--:|--:|:--|
| [Letter Ensemble][letter-config] | 交接后的字母插入阶段 · 100 个起点 | 28% | 35% | 第 100 轮 **86%** |
| [RoboDojo 搭塔][tower-config] | 双臂搭塔全程 · 50 个布局 | 60% | 66% | 第 15 轮 **74%**，第 20 轮 72% |
| [ManiSkill 侧向插销][peg-config] | 交接后的插入阶段 · 100 个起点 | 86% | 92% | 第 120 轮 **99%** |

表中均为关闭探索噪声后的闭环测试成功率。同一任务的各轮测评使用相同起点。Letter Ensemble 第 0–100 轮测试成功率曲线的归一化面积（nAUC）为 **70.78%**，RLInf-RLT + Critic LayerNorm 为 **63.27%**。

<a id="method"></a>
## 方法

Actor 接收 RL Token、机器人本体状态以及冻结 VLA 的参考动作块。残差输出层采用零初始化，初始策略因此能直接执行合法的 VLA 动作，再利用 Critic 的梯度学习修正量。

<p align="center"><img src="assets/arise_method_overview.png" width="900" alt="ARISE 五项技术示意图"></p>

| 技术 | 具体做法 | 配置项 |
|:--|:--|:--|
| 分路裁剪 | Critic 评估裁剪后的动作。模仿损失用裁剪前的 Actor 输出拟合合法锚点，动作越界时仍有梯度将其拉回。 | `algorithm.split_path_clipping` 和 `actor.model.split_path_clipping` |
| Critic LayerNorm | 在 Critic 每个隐藏层的 ReLU 前做 LayerNorm，稳定预热时的 Q 估计。 | `actor.model.critic_layernorm` |
| 残差 Actor | 在 VLA 参考动作上叠加有界修正量。 | `actor.model.actor_type: residual` 和同层的 `residual_scale` |
| 成功锚点 | 成功轨迹里已执行的步以实际动作为模仿目标，其余步使用当时保存的 VLA 参考动作。 | `algorithm.success_anchor` |
| Chunk 级 gSDE | 将 Actor 最后一个隐藏层的特征乘以噪声矩阵，一次生成整个动作块的扰动。每个环境每隔 *n* 个动作块重采矩阵。 | `actor.model.exploration_type: gsde` 和同层的 `gsde_share_chunks` |

报告中的 Letter Ensemble 和 Peg 使用高斯探索。搭塔示例采用 gSDE，`n=2`，矩阵元素标准差为 `0.1`。当前发布实现中的 gSDE 用于采样，Actor 更新沿用 TD3 配置中的高斯动作噪声。

<a id="critic-diagnostics"></a>
<details>
<summary><strong>Letter Ensemble 的 Critic 为何失稳？</strong></summary>

预热 30,000 次后，原版 Critic 在固定样本上的平均 Q 达到 218 万，而单条轨迹的回报上界为 1。将 Actor 的 Q 项权重置零后，同一个无 LayerNorm 的 Critic 保持稳定。加上 Critic LayerNorm 后，Actor 可以继续优化 Q，预热后的测试成功率由 0% 恢复到 29%。

<p align="center"><img src="assets/critic_layernorm_diagnostics.png" width="850" alt="三种 Letter Ensemble 预热设置的 Critic 动态与闭环测试"></p>

</details>

<a id="start"></a>
## 快速开始

三套任务配置位于 [examples/](examples/)。[Actor 与 Critic][policy] 和 [TD3 训练代码][worker] 位于固定版本的 RLinf 子模块中。

**用 CPU 查看三套配置。** 安装 Git 和 [uv](https://docs.astral.sh/uv/) 后，运行以下命令即可查看各任务的 Actor 类型与探索方式。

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

预期输出

```text
peg_insertion_side residual gaussian
robodojo_build_tower residual gsde
letter_ensemble residual gaussian
```

**安装 ManiSkill 训练环境。** 在配有 NVIDIA GPU 的 Linux 机器上，运行子模块内的安装器。OpenPI 安装器中对应的环境名为 `maniskill_libero`。

```bash
(cd RLinf && bash requirements/install.sh embodied --model openpi --env maniskill_libero)
source RLinf/.venv/bin/activate
```

运行 Peg 可从 RLinf 的 [Stage 1 Token 配置][peg-stage1]和 [Stage 2 TD3 配置][peg-stage2]入手。填写 VLA 和 Token checkpoint 路径，按硬件设置采样与环境参数，再接入 [ARISE 的 Peg 配置][peg-config]。报告使用的 π0.5 基座在 400 条示范上进行 5,000 步 BC，交接前每步的损失权重为交接后的 5 倍。Letter Ensemble 和搭塔已提供算法与模型配置，两个任务的训练和测试环境适配器待发布。

<details>
<summary><strong>Replay 数据与采样约定</strong></summary>

- 归一化动作范围为 `[-1, 1]`。每条 transition 保存当时的 VLA 参考动作。
- 成功锚点使用 `success_flags` 和 `dones`，并设置 `algorithm.reference_dropout_prob: 0.0`。对稀疏的单位成功奖励，数据接入时会推导整条轨迹的成功标记；自行构建 Replay 时也可以直接提供该字段。[Replay 数据接入][replay]
- gSDE 矩阵与向量化环境的槽位一一对应，跨动作块应保持槽位身份稳定。checkpoint 目前未保存各槽位的探索随机流状态。

</details>

<a id="release"></a>
## 开源资源

| 资源 | 获取方式 |
|:--|:--|
| 技术报告（PDF / arXiv） | Coming soon |
| 项目主页 | [ARISE](https://embodied-dobot.github.io/DOBOT-ARISE/) |
| 参考 VLA 权重 | [Letter Ensemble π0.5][letter-model] · [RoboDojo WALL-OSS-1.0-lite][wall-model] |
| ManiSkill Peg 示范数据 | [400 条 LeRobot 格式的成功轨迹][peg-demos] |
| ARISE 任务配置 | [Letter Ensemble][letter-config] · [搭塔][tower-config] · [Peg][peg-config] |

[Letter Ensemble 模型页][letter-model]提供 FP32 动作权重（`source19.npz`）及清单。**86.5%**（173/200）是 VLA 从完整场景到达合格交接状态的比例；结果表中的 **28%** 是从固定交接起点出发完成插入的成功率。

<a id="cite"></a>
## 引用

```bibtex
@misc{lu2026arise,
  title  = {ARISE: Understanding Failure Modes and Improving the Performance of RLT in Practice},
  author = {Lu, Junyu and Liu, Jinwei and Weng, Shichao and Zhou, Yuhua and Qian, Cheng and Luo, Haojie and Zhang, Wantong and Wang, Zhiqiang and Feng, Zixuan and Wang, Rongfeng and Xiao, Chuan and Zheng, Shuyuan and Du, Jinwei and Feng, Tiancheng and Li, Guanwu},
  year   = {2026},
  note   = {Technical report},
}
```

## 致谢

ARISE 建立在 [RL Token](https://arxiv.org/abs/2604.23073) 和 [RLinf](https://github.com/RLinf/RLinf) 的工作之上。RLinf 提供了本报告使用的训练框架和 RLT 基线实现。

[Apache 2.0 许可证](LICENSE)

<a id="contact"></a>
## 联系我们

- **论文与研究交流** · 
  - 第一作者 Junyu Lu：[jun_yu_lu@163.com](mailto:jun_yu_lu@163.com)
  - 通讯作者 Guanwu Li：[lixi@dobot-robots.com](mailto:lixi@dobot-robots.com)
- **项目咨询** · Dobot 上海工程团队，[embodied@dobot-robots.com](mailto:embodied@dobot-robots.com)
- **问题反馈与功能建议** · [GitHub Issues](https://github.com/embodied-dobot/DOBOT-ARISE/issues/new/choose)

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
