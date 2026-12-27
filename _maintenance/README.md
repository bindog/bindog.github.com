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

## 模板、图标与交互

32 个文章链接以发布前 https://bindog.github.io/archive/ 列表为准。保留 6 页文章列表和各自的地址。归档年、分类名、旧标签以及校订前的 4 个章节锚点仍可访问。页面默认使用上海时区。站点采用 [Jekyll](https://jekyllrb.com/) 和内置 Liquid 模板，显示样式见 [DESIGN.md](../DESIGN.md)。

- 为 32 篇文章补上摘要和主题小图。[站点图标](../assets/images/ui.svg) 采用 16 格，[主题图标](../assets/images/topics.svg) 采用 32 格。小狗头像按格绘制，提供 [SVG](../assets/images/bindog.svg)、16px PNG、128px PNG、180px Apple 图标及多尺寸 [ICO](../favicon.ico)。参考了 [Cospan 中文文档](https://github.com/keli-wen/cospan/blob/master/README.zh-CN.md) 的像素图形与 [Claude 博文](https://claude.dev/blog/unhobbling-agent-harnesses/) 的阅读布局。
- 首页的天空、云、城市剪影和 404 数字用 SVG。键盘可触发小狗打招呼、导航和文章图标的反馈。部件遵循系统减少动态效果的设置。原文自带的 GIF 仍按图片自身的循环设置播放。
- [Issue #9](https://github.com/bindog/bindog.github.com/issues/9) 保存了 [首页插画 PNG 原图](https://github.com/user-attachments/assets/1ab67d59-dbe0-495c-9aff-6588a4fa4b7b)、[网页用 WebP](https://github.com/user-attachments/assets/d4c76c0b-5943-4619-b365-76646b5af99c) 和 [像素头像 PNG](https://github.com/user-attachments/assets/60e44e7d-cf6f-4c41-b608-5b3f63962a65)。已匿名下载，解码、核对文件哈希并结单。模板从本仓库直接提供静态资源。
- 中文、英文使用 [霞鹜文楷 Screen v1.530](https://github.com/lxgw/LxgwWenKai-Screen/releases/tag/v1.530)，代码用同版 Mono Screen。保留 [OFL 许可](../assets/fonts/OFL.txt)。只为网页传输做 WOFF2 子集，首页所需字符和其余正文分开下载。新增文章后如要补字，用 FontTools 和 Brotli 执行 `python3 _maintenance/fonts.py 原版字体目录`，脚本会核对两个原始 TTF 的 SHA-256。
- 14 篇含公式的页面按需加载 [KaTeX](https://katex.org/) 0.19.4 及其 WOFF2 字体。Kramdown 的 `math_engine: mathjax` 只生成 TeX 分隔符，客户端使用本地 KaTeX 渲染。共 613 处公式，540 处行内，73 处行间。调整了 19 处较长的等式和推导。
- 《算法可视化》独立使用 [D3](https://d3js.org/) 7.9.2、Canvas、SVG 与 Web Worker。保留 23 个演示的原始锚点，19 个能播放、暂停和重播。4 种迷宫生成器共用同一组绘图和连通性检查。迷宫、分布和排序会随随机种子变化。
- 移除了 jQuery、Bootstrap、Flash 播放器及旧主题演示库。2017 年已下线的赛题演示原地址保留说明和题解链接。站内的讨论入口链接至 [原讨论仓库](https://github.com/bindog/gitalk-comment/issues)，已知的 5 个话题仍然链接至原帖。站点无需访问 GitHub API 或嵌入 OAuth 凭据即可阅读。

<details>
<summary>首页插画的生成提示词</summary>

参照 [037](../assets/images/posts/037.png) 中的小狗生成透明底插画，保留原图，网站使用等尺寸 WebP。像素头像和其余图标为单独绘制的矢量图。

> Use case: illustration-story, a web masthead sprite. Create one new original pixel-art illustration on TRANSPARENT background, extra wide landscape 2.35:1 sprite composition. The provided image is a character reference ONLY for the floppy-eared black-and-tan pup and teal goggles, discard everything else. Show a different scene: the little cheerful hacker puppy wears the same oversized round turquoise and mint goggles with two individually visible expressive dark eyes and golden eyebrow spots, relaxed happy mouth, one small pink tongue. It sits at a retro computer desk typing on a real pixel keyboard with two small tan paws, its head very large, looking slightly right to its ivory CRT monitor. A purposeful desktop still-life. Arrange from left to right along one narrow honey maple shelf: a stack of three programming books (cobalt blue, mint, sunflower), a tiny potted sprout perched on it, big pup center-left as hero, angled beige desktop computer CRT and keyboard center-right with luminous mint terminal screen and a few cyan code bars and a block cursor, blue mug with small curling white steam on far right and a slim vertical navy floppy disk. Desk edge visible, no legs. A couple of tiny four-point gold pixel sparkles and three loose cyan pixels; use nearly all of the width, full group completely inside frame including the shelf ends, minimal transparent margin, no empty bottom half. One short grounded subject, NOT a card or poster. Very clean, coherent hand-placed chunky pixels, hard square stair-step contours, strong uniform dark navy outlines and cel shading in 2-3 flat colours on each shape, pixel clusters reminiscent of a beautifully art-directed late 90s 16-bit game sprite at about 208 x 88 pixel grid enlarged, clearly legible at 460 x 200 CSS px. Palette deep ink navy, warm gold/tan, tangerine, seafoam, turquoise, cornflower, cream. Bright daylight, calm but playful mood, designed to sit on near-white pale sky surrounding. NO wall, no floor, no room, no scene background, no ground shadow, no coloured halo, no enclosing frame, NO text, numbers or logo. No soap, no bubble, no paper template. No blur, fine lines, gradients, photo detail, 3D, or glossy rendering.

</details>

### 本地验收

GitHub Pages 直接从 `master` 根目录构建。本次本机验证使用 Ruby 3.4.5、Jekyll 3.10.0、jekyll-paginate 1.1.0、Kramdown 2.4.0、kramdown-parser-gfm 1.1.0、Liquid 4.0.4 和 Rouge 3.30.0。使用装有这些依赖的环境，在仓库根目录运行以下命令。

```sh
JEKYLL_ENV=production jekyll build
python3 _maintenance/check.py _site
node --experimental-default-type=module _maintenance/maze.test.mjs
jekyll serve --host 127.0.0.1
```

静态检查读取实际构建文件，核对文章数量、配图清单、图片尺寸、文件哈希、站内链接、锚点、SVG 引用和 RSS。迷宫检查用单格、单行、单列、小矩形和 79 × 41 五种网格，分别验证预览和正式生成的每条边，要求从起点可以到达每个格子且没有回路。

本机 Chromium 用 agent-browser 在 1440 和 390 像素逐页打开并保存整页截图，在 320 像素复查。另在 320 至 1920 像素的 21 种宽度检查首页、目录、长文等代表页面。手动复核了插画、文章长标题、目录定位、公式编号、宽代码、手机页脚、键盘导航和减少动态效果。启用减少动态效果后，19 个交互动画都等待用户启动。
