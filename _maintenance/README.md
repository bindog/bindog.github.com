# 博客修复记录

[逐页验收](pages.md) · [配图清单](../_data/images.csv) · [像素图标总览](https://github.com/user-attachments/assets/2e8afc4c-ec0c-4ef5-abfd-1da7b52c05bf)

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
- 023、024 是旧地址返回的叶蓓和王菲专辑封面。025、026 按当年文章描述的现象绘制。037 是投针段落里的柯基插画。
- 035、038 为重新模拟的动画，041 替代已经无法播放的投针视频，042 固定 10,000 位按空位期望重算。093、094 只有第 4、5 号岛的种类数来自正文，其他数值用来说明算法。097、098 是配合来信的两张插画。107 不引述遗失的推文。
- 111、115–116、121、124–125 分别取自 [SNE](https://www.cs.toronto.edu/~hinton/absps/sne.pdf)、[t-SNE](https://www.jmlr.org/papers/volume9/vandermaaten08a/vandermaaten08a.pdf) 和 [LargeVis](https://arxiv.org/abs/1602.00370)。117 使用 MNIST 测试集前 800 张图像，困惑度 30，随机种子 20160604，迭代 500 次。
- 126、128、129 取自 [Black Hat USA 2016 讲义](https://blackhat.com/docs/us-16/materials/us-16-Pierce-Capturing-0days-With-PERFectly-Placed-Hardware-Traps.pdf) 第 39、67、71 页。2017 年竞赛界面以示意图保留，未恢复原始请求或答案。
- 150–159 参考 [作者的比赛实现](https://github.com/bindog/master-complex-network-competition)。以 23 个节点重算 PageRank 和删除后的最大分量。名次据原文标记。190 按 [AdaptiveFace](https://openaccess.thecvf.com/content_CVPR_2019/papers/Liu_AdaptiveFace_Adaptive_Margin_and_Sampling_for_Face_Recognition_CVPR_2019_paper.pdf) 重绘二分类简例。

<details>
<summary>037 蒲丰投针插画的生成提示词</summary>

[图片文件](../assets/images/posts/037.png)

> Edit image #1 (the wide illustration about the flying pink bar of soap) in one very specific way. Replace ONLY its little dark floppy-eared pup with the cheerful golden orange-and-white Pembroke Welsh corgi in image #2. Continue to show the original humorous action in image #1: the corgi is at the far left and has just tossed the bar of pink soap, one white paw raised toward the arc, eyes smiling shut and happy tongue out. It wears the same vivid blue round eyeglass frames with clear lenses, has two prominent upright triangular orange corgi ears with pink insides, white blaze forehead and muzzle, white paws and chest as the dog in reference #2. Fit both ears inside the image with some clearance to the upper edge. Preserve the rest of image #1: the white dotted arc connecting paw to flying pink soap, bubbles, the bright sky blue backdrop, golden tabletop, towel & empty soap dish, the large sheet with five straight dark parallel lines and a single small silver needle on it. No additional props from #2, no computer, no words or additional letters. Keep the same very wide 2.38:1 horizontal format, chunky 16-bit pixel art, graphic limited colors, navy stair-step pixel outlines with solid colors.

</details>

### 归档验收

[Issue #8](https://github.com/bindog/bindog.github.com/issues/8) 于 2026 年 12 月归档，状态为已完成。共 25 组，126 张附件，其中 122 张回填到正文，另有草稿 1 张和旧主题 3 张。公开读取 Issue 正文逐项比对了链接。未登录下载 126 个文件，逐个解码并核对 SHA-256。原有的 76 个 GitHub 地址也分别下载验证过。

使用 Jekyll 3.10.0 构建后，将每篇文章中实际生成的图片元素集中到一个临时页面，浏览器解码 229 次，失败 0 次，请求外部图床 0 次。生成清单时对 8 个动画文件逐帧解码。上线后又对照正式站下载的副本，核对了所有正文配图。

## 文章校订

在配图提交 [df43329](https://github.com/bindog/bindog.github.com/commit/df43329) 之后单独校订 27 篇文章，保留日期和原有标题。[再审稿](https://github.com/bindog/bindog.github.com/commit/964867a) 将可直接更正的事实和笔误融进原文，撤下 33 处独立提示。9 处需要区分历史环境和现行版本的内容用角标连到文末。另精简 19 张图内的文字。配图的取回、迁移与绘制记录仅保存在仓库和 Issue。正文链接给出论文、项目源码和手册。抽查的 11 个已返回 404 的非图片引用也已更新或移去死链。

- 2014–2015 年的例子涉及洗牌、拼写距离、管道读写与容量、编码、基数估计、锁步同步、TimSort、正态采样和 MCMC。标记了早期第三方网页和浏览器行为的时代背景。
- 2016–2018 年重点核对了 SNE、t-SNE、LargeVis、复杂网络比赛实现、CAM 和 LIME。旧赛题按历史资料保留。
- 2019–2020 年核对了 Kaldi 内存分析、三元组损失、模型并行、ONNX、自动混合精度和激活检查点。没有在原作者当年的硬件上复测 GPU 性能。

### 交叉验证

1. 穷举 30 组小位图的全部落点组合，核对空位期望。按正文的投针函数模拟一百万次，得到 3.143952。分别运行指数、中心极限定理、逆分布函数和 Box–Muller 示例，检查 0、奇数和偶数样本数及分布矩。
2. 用中心差分核对 SNE、对称 SNE、t-SNE、带缩放交叉熵、SiLU、批归一化的一阶梯度，绝对误差均小于 2 × 10⁻⁹。另核对了 LargeVis 似然的乘积与对数和，以及 9 组均衡类别数据中全部三元组的上界。
3. 枚举拼写示例中的删除结果，复算 TimSort 栈长度，编译执行 C++11 的 vector 容量示例。对照比赛源码重算 40 万节点的成员存储预留量，合计 10,513,272 个位置。
4. 构建前后核对 32 篇文章的元数据和配图集合，所有文件一致。新版还核对了所有标题、代码原文、日期、图片顺序与脚注往返。

## 模板、图标与交互

32 个文章链接沿用发布前的[归档列表](https://bindog.github.io/archive/)。保留 6 页文章列表和各自的地址。归档年、分类名、旧标签以及校订前的 4 个章节锚点仍可访问。页面默认使用上海时区。站点采用 [Jekyll](https://jekyllrb.com/) 和内置 Liquid 模板，显示样式见 [DESIGN.md](../DESIGN.md)。

- 为 32 篇文章补上摘要和主题小图。[站点图标](../assets/images/ui.svg) 采用 16 格，[主题图标](../assets/images/topics.svg) 采用 32 格。戴蓝框眼镜的柯基头像按格绘制，提供 [SVG](../assets/images/bindog.svg)、16px PNG、128px PNG、180px Apple 图标及多尺寸 [ICO](../favicon.ico)。参考了 [Cospan 中文文档](https://github.com/keli-wen/cospan/blob/master/README.zh-CN.md) 的像素图形与 [Claude 博文](https://claude.dev/blog/unhobbling-agent-harnesses/) 的阅读布局。
- 首页的天空、云、城市剪影和 404 数字用 SVG。键盘可触发柯基打招呼、导航和文章图标的反馈。部件遵循系统减少动态效果的设置。原文自带的 GIF 仍按图片自身的循环设置播放。
- [Issue #9](https://github.com/bindog/bindog.github.com/issues/9) 保存了 [首页 PNG](https://github.com/user-attachments/assets/5f2027ec-5c73-4d4e-8094-59b14fe7afdb)、[网页用 WebP](https://github.com/user-attachments/assets/36b8de35-6a6a-403d-9a00-065109387334)、[像素头像](https://github.com/user-attachments/assets/fc477715-dceb-48f4-ac39-fe0292c52498) 和[图标总览](https://github.com/user-attachments/assets/2e8afc4c-ec0c-4ef5-abfd-1da7b52c05bf)。总览包含 21 个界面图标、12 个主题图标和[步态的两帧](../assets/images/reader.svg)。初版三张图折叠保留。
- 31 篇带目录的文章用细线显示进度。宽屏上柯基跟随阅读位置迈步，窄屏或开启减少动态效果时只留进度线。参考了 [Josh Comeau 的精灵动画](https://www.joshwcomeau.com/blog/whimsical-animations/) 和 [Emil Kowalski 的交互反馈](https://emilkowal.ski/ui/7-practical-animation-tips)。
- 脚注支持悬停或键盘聚焦预览，触屏可点到文末再返回。点击图片打开原图，再点可放大细节。可用 Esc 关闭。参考了 [Gwern 的旁注](https://gwern.net/sidenote) 和 [Medium Zoom](https://medium-zoom.francoischalifour.com/)。本站用原生 JavaScript、CSS 和 HTML 对话框实现。
- 23 篇文章里的 129 个代码块共有 2,234 行。语法着色由 Rouge 在构建时生成。行号与源码分离，手动折叠后仍可复制。浏览器拒绝剪贴板写入时展开并选中源码，方便手动复制。
- 14 篇含公式的页面按需加载 [KaTeX 0.19.4](https://github.com/KaTeX/KaTeX/releases/tag/v0.19.4) 及其 WOFF2 字体。Kramdown 的 `math_engine: mathjax` 只生成 TeX 分隔符，客户端使用本地 KaTeX 渲染。共 613 处公式，540 处行内，73 处行间。调整了 19 处较长的等式和推导。
- 《算法可视化》独立使用 [D3 7.9.2](https://github.com/d3/d3/releases/tag/v7.9.2)、Canvas、SVG 与 Web Worker。保留 23 个演示的原始锚点，19 个能播放、暂停和重播。4 种迷宫生成器共用同一组绘图和连通性检查。迷宫、分布和排序会随随机种子变化。
- 移除了 jQuery、Bootstrap、Flash 播放器及旧主题演示库。2017 年已下线的赛题演示原地址保留说明和题解链接。站内的讨论入口链接至 [原讨论仓库](https://github.com/bindog/gitalk-comment/issues)，已知的 5 个话题仍然链接至原帖。站点无需访问 GitHub API 或嵌入 OAuth 凭据即可阅读。

<details>
<summary>首页插画的生成提示词</summary>

在初版透明底书桌插画的基础上更换角色。柯基造型也用于 [037](../assets/images/posts/037.png)。保留 PNG 原图，网站使用等尺寸 WebP。像素头像和其余图标为单独绘制的矢量图。

> Edit the provided transparent pixel-art website masthead sprite. Make a surgical mascot change only. Keep this composition and all the accessories around the dog. Replace the dark floppy-eared dog with ONE lovable young orange-and-white Pembroke Welsh CORGI typing on the keyboard with both stubby white front paws. Two unmistakable large, upright, widely-set, triangle-shaped corgi ears with salmon-pink insides and slightly rounded tips, golden ginger fur, wide white central blaze from forehead down to snowy muzzle, chubby white cheeks, white fluffy chest, little corgi legs, black nose, open smile with little pink tongue. Keep both eyes wide open, friendly and gleaming, looking to the right as before. The dog is wearing distinct, chunky, round VIVID BLUE FRAMED eyeglasses, deep cornflower / royal cobalt blue (#2563eb) rims with light blue pixel highlights, solid blue bridge, clear lenses. No green or teal on the glasses. No headwear. Make the dog the star, head very large and expressive. Don't crop ears or shift the keyboard. Preserve the original arrangement and size of the other elements, left potted sprout on stacked books, a few pixel twinkles, the beige retro CRT with mint green terminal on the right, keyboard, steaming blue coffee mug and tiny floppy disk, on one short honey-wood shelf. Keep the same very wide 2.35:1 format, visible entire composition, edges and shelf fully inside the image. TRANSPARENT background and no background shadow. Crisp nostalgic retro 16-bit pixel art, solid pixel clusters with clean navy stair-step outlines, limited colors, no gradients, no soft paintbrush rendering or dithering. No visible text, watermark, extra objects or border.

</details>

### 字体与混排

参考 [V2EX 的中文字体讨论](https://www.v2ex.com/t/380721)、[LINUX DO 的字体搭配讨论](https://linux.do/t/topic/3035145) 和[长文排版实践](https://linux.do/t/topic/2811212)。这些讨论没有统一的投票排名。中文采用多次被提及的苹方和思源黑体系，配合 Inter 的英文与数字。正文启用浏览器支持的中西文自动间距，行内代码与公式保持自身间距。

- 有苹方的系统直接使用本机字体。其他设备从本站读取 [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto%2BSans%2BSC) 2.004 的简体中文子集。首页所需字符与其余正文字符分开下载。
- 拉丁字母和数字用 [Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1)，代码用 [JetBrains Mono 2.304](https://github.com/JetBrains/JetBrainsMono/releases/tag/v2.304)。公式由 KaTeX 自带的数学字体排版。[字体目录](../assets/fonts/) 含三份 OFL 许可。苹方仅通过系统字体名调用。
- 更新文章后如需补字，在站外目录准备 [Noto Sans SC 可变字体](https://github.com/google/fonts/blob/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf)，文件名改为 `NotoSansSC.ttf`。从 Inter 4.1 发布包的 `web` 目录取出 `InterVariable.woff2` 和 `InterVariable-Italic.woff2`，放在同一目录。安装 FontTools 和 Brotli 后运行 `python3 _maintenance/fonts.py 原版字体目录`。[脚本](fonts.py) 校验源文件 SHA-256、字形覆盖和可变字重。此次在干净目录重建，四个输出文件与线上包逐字节相同。

### 本地验收

GitHub Pages 直接从 `master` 根目录构建。本次本机验证使用 Ruby 3.4.5、Jekyll 3.10.0、jekyll-paginate 1.1.0、Kramdown 2.4.0、kramdown-parser-gfm 1.1.0、Liquid 4.0.4 和 Rouge 3.30.0。使用装有这些依赖的环境，在仓库根目录运行以下命令。

```sh
JEKYLL_ENV=production jekyll build
python3 _maintenance/check.py _site
node --experimental-default-type=module _maintenance/maze.test.mjs
jekyll serve --host 127.0.0.1
```

静态检查读取实际构建文件，核对文章数量、配图清单、图片尺寸、文件哈希、站内链接、锚点、SVG 引用和 RSS。迷宫检查用单格、单行、单列、小矩形和 79 × 41 五种网格，分别验证预览和正式生成的每条边，要求从起点可以到达每个格子且没有回路。

在 agent-browser 中打开文章后，运行 `agent-browser eval "$(cat _maintenance/check-page.js)"` 复查代码行号、折叠、脚注回链、点击看图、图标和公式。全站检查范围和各页面数据见[逐页验收](pages.md)。
