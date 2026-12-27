# 博客修复记录

## 图片归档

基线为 [5e981fe](https://github.com/bindog/bindog.github.com/tree/5e981feddf24862471b36c0ac3c9483e737b732d)。[逐图记录](../_data/images.csv) 中的 source 和 line 指向这次提交，编号不随编辑行号变化。uuid 对应 GitHub 附件地址末段。原来就在 GitHub 的链接保持不变，迁移的图片收在 [Issue #8](https://github.com/bindog/bindog.github.com/issues/8)。

- 32 篇文章共有 229 个图片位置。198 张不同的正文配图中，76 张已在 GitHub，122 张原在站外。另外 31 处共用一个本地打赏二维码。
- 正文中 103 个 LeanCloud 地址和 1 个 SM.MS 地址返回 404。16 张 SM.MS 原图和 2 张旧百度链接返回的封面按原文件迁移。旧演示的 HTTP 响应不能代表今天的浏览器行为。
- 通过 SM.MS 的图片路径找回一张草稿配图、一张旧主题背景和两张旧主题演示缩略图。草稿保持未发布。旧主题附带的 15 个其他示例网址从未在本站页面使用，逐条记录为 `unused-demo`。
- 文章中的 GitHub 链接保存在 Markdown 和网页图片的 `src`。构建时从清单补上宽高与 `srcset`，浏览器优先使用本仓库中的相同文件。无需依赖站外脚本或登录。归档并不能保证第三方地址永远可用。

### 104 个失效地址的处理

| 清单标记 | 数量 | 处理方式 |
| --- | ---: | --- |
| source | 20 | 在对应的文章、论文或讲义中找回插图 |
| source-data | 2 | 根据原作者的洗牌实验数据重画热力图 |
| recomputed | 22 | 按文中的算法、已知参数或注明的示例值重新计算 |
| diagram | 57 | 重画示意图、表格或旧版界面，避免把重建内容当成原始证据 |
| illustration | 3 | 趣味插画与来信插画 |

**出处与复算范围**

- 003–016 参考 [Mike Bostock 的 Visualizing Algorithms](https://bost.ocks.org/mike/algorithms/)。浏览器热力图沿用文章发布时的数据，Fisher–Yates 重新运行 10,000 次。017–019 来自 [Peter Sobot 的 Pipes and Filters](https://petersobot.com/blog/pipes-and-filters/)。
- 035、038 为重新模拟的动画，041 替代已经无法播放的投针视频，042 固定 10,000 位按空位期望重算。093、094 只有第 4、5 号岛的种类数来自正文，其他数值用来说明算法。097、098 为插画。107 不引述遗失的推文。
- 111、115–116、121、124–125 分别取自 [SNE](https://www.cs.toronto.edu/~hinton/absps/sne.pdf)、[t-SNE](https://www.jmlr.org/papers/volume9/vandermaaten08a/vandermaaten08a.pdf) 和 [LargeVis](https://arxiv.org/abs/1602.00370)。117 使用 MNIST 测试集前 800 张图像，困惑度 30，随机种子 20160604，迭代 500 次。
- 126、128、129 取自 [Black Hat USA 2016 讲义](https://blackhat.com/docs/us-16/materials/us-16-Pierce-Capturing-0days-With-PERFectly-Placed-Hardware-Traps.pdf) 第 39、67、71 页。2017 年竞赛界面以示意图保留，未恢复原始请求或答案。
- 150–159 参考 [作者的比赛实现](https://github.com/bindog/master-complex-network-competition)。以 23 个节点重算 PageRank 和删除后的最大分量。名次据原文标记。190 按 [AdaptiveFace](https://openaccess.thecvf.com/content_CVPR_2019/papers/Liu_AdaptiveFace_Adaptive_Margin_and_Sampling_for_Face_Recognition_CVPR_2019_paper.pdf) 重绘二分类简例。

<details>
<summary>037 蒲丰投针插画的生成提示词</summary>

[图片文件](../assets/images/posts/037.png)

> Use case: illustration-story. A single witty wide landscape editorial pixel art illustration for the interruption '扔肥皂' inside a Chinese mathematical blog post about Buffon's needle. In a small bright tabletop scene, a mischievous original black-and-tan floppy-eared pixel puppy wearing teal goggles has just tossed one pink bar of slippery soap instead of a needle across a creamy sheet of paper marked with several perfectly straight evenly spaced parallel dark blue lines. The puppy's paw raised in the far left, the single soap airborne on the right trailing a dotted arc and a few soap bubbles, one clear little silver sewing needle lies on the page toward the bottom edge as a visual counterpoint. The joke is easy to read and grounded in the experiment. Flat retro 16-bit video game manual illustration, crisp square pixels at uniform chunky resolution, minimal palette navy, sky blue, mint, pink, butter yellow and warm white, attractive deliberate clusters, no gradients. 2.4:1 panoramic horizontal composition with entire objects in frame. No text, lettering, symbols, watermarks, logos or border.

</details>

### 归档验收

[Issue #8](https://github.com/bindog/bindog.github.com/issues/8) 于 2026 年 12 月归档，状态为已完成。共 25 组，126 张附件，其中 122 张回填到正文，另有草稿 1 张和旧主题 3 张。公开读取 Issue 正文逐项比对了链接。未登录下载 126 个文件，逐个解码并核对 SHA-256。原有的 76 个 GitHub 地址也分别下载验证过。

使用 Jekyll 3.10.0 构建后，将每篇文章中实际生成的图片元素集中到一个临时页面，浏览器解码 229 次，失败 0 次，请求外部图床 0 次。生成清单时对 8 个动画文件逐帧解码。尚待完成正文校订、模板更换和发布验收。

## 文章校订

在配图提交 [df43329](https://github.com/bindog/bindog.github.com/commit/df43329) 之后单独校订 27 篇文章，保留日期和原有标题。用「2026 年校订」注明重要修正、版本边界和不能追溯的推断。正文链接给出论文、项目源码和手册。抽查的 11 个已返回 404 的非图片引用也已更新或移去死链。

- 2014–2015 年的例子涉及洗牌、拼写距离、管道读写与容量、编码、基数估计、锁步同步、TimSort、正态采样和 MCMC。标记了早期第三方网页和浏览器行为的时代背景。
- 2016–2018 年重点核对了 SNE、t-SNE、LargeVis、复杂网络比赛实现、CAM 和 LIME。旧赛题按历史资料保留。
- 2019–2020 年核对了 Kaldi 内存分析、三元组损失、模型并行、ONNX、自动混合精度和激活检查点。没有在原作者当年的硬件上复测 GPU 性能。

### 交叉验证

1. 穷举 30 组小位图的全部落点组合，核对空位期望。按正文的投针函数模拟一百万次，得到 3.143952。分别运行指数、中心极限定理、逆分布函数和 Box–Muller 示例，检查 0、奇数和偶数样本数及分布矩。
2. 用中心差分核对 SNE、对称 SNE、t-SNE、带缩放交叉熵、SiLU、批归一化的一阶梯度，绝对误差均小于 2 × 10⁻⁹。另核对了 LargeVis 似然的乘积与对数和，以及 9 组均衡类别数据中全部三元组的上界。
3. 枚举拼写示例中的删除结果，复算 TimSort 栈长度，编译执行 C++11 的 vector 容量示例。对照比赛源码重算 40 万节点的成员存储预留量，合计 10,513,272 个位置。
4. 构建前后核对 32 篇文章的元数据和配图集合，所有文件一致。下一步替换模板、排查站点访问和逐页复查。
