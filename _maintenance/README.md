# 博客修复记录

[逐页验收](pages.md) · [配图清单](../_data/images.csv) · [像素图标总览](https://github.com/user-attachments/assets/c76488e9-b3f6-404d-8a24-1882f9ef41b5)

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

[图片文件](../assets/images/posts/037.png) · [公开附件](https://github.com/user-attachments/assets/fadc5640-69e5-4223-82e6-5f96d7a98bd4)

> Illustration for a moment of humor in a mathematics article on Buffon's needle. Using the FIRST image as a locked layout, replace its old bright blue-glasses mascot with THE EXACT CHARACTER in provided images TWO and THREE. Keep the same existing very wide 2.36:1 aspect ratio and composition of image 1. Keep only one corgi, left of frame with paw lifted, looking right, who has just thrown a single pink rectangular bar of soap in a short dashed WHITE ARC toward the right over a cream-colored sheet. Exact same warm orange and cream colored corgi as the face in image 2 and the 3/4 view in image 3: SMALL LOW rounded triangular upright ears of the new avatar, very short tips only slightly above the crown, little pink insides. Soft thick dark navy pixel outlines, fluffy cream chest, white vertical stripe, bright navy open eyes with tiny square highlights seen through perfectly ROUND dark CHOCOLATE BROWN eyeglass frames with warm amber transparent lenses and dark brown bridge and temples. Pink blushes and a happy smile, small navy nose, pink tongue. No blue frames. Use crisp square pixel-art style and shapes of images 2 and 3. No desk or office from the references, no avatar disk, just this one dog throwing a pink bar of soap, the entire animal and both small ears fully inside the frame with breathing room. Preserve the simple sky-blue background and golden tabletop, small mint-towel and green soap dish on bottom left, tiny soap bubbles around the flying bar, cream sheet on right with EXACTLY FIVE unbroken equally spaced horizontal parallel dark navy lines and ONE small silver sewing needle laid on the sheet below the lines from image 1. No writing, no labels, no typography, no extra objects, no border, no watermarks.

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

- 32 篇文章各有摘要和主题小图。[站点图标](../assets/images/ui.svg) 采用 16 × 16 方格，[主题图标](../assets/images/topics.svg) 采用 32 × 32 方格。归档是拉开的金色档案抽屉，分类是橙、蓝、紫三块积木。导航和目录页标题共用同一个 SVG 符号。像素图形只用整数坐标和水平、垂直线段。参考了 [Cospan 中文文档](https://github.com/keli-wen/cospan/blob/master/README.zh-CN.md) 的像素图形与 [Claude 博文](https://claude.dev/blog/unhobbling-agent-harnesses/) 的阅读布局。
- 首页的天空、云、城市剪影和 404 数字用 SVG。键盘可触发柯基打招呼、导航和文章图标的反馈。部件遵循系统减少动态效果的设置。原文自带的 GIF 仍按图片自身的循环设置播放。
- [Issue #9](https://github.com/bindog/bindog.github.com/issues/9) 保存了[窗边的 MacBook](https://github.com/user-attachments/assets/6baa9088-ba9d-47f9-929c-3c0b14870e5e)、[小耳朵柯基头像](https://github.com/user-attachments/assets/9f9c1e03-56aa-4108-881f-55b711ccaf64)、[奔跑动画](https://github.com/user-attachments/assets/a4daa4da-0b83-4485-907f-45fd0ec18269)和[图标总览](https://github.com/user-attachments/assets/c76488e9-b3f6-404d-8a24-1882f9ef41b5)等 21 个附件，含折叠保留的旧图。总览包含 24 个界面图标、12 个主题图标、咖啡和奶茶两种[饮品图标](../assets/images/drinks.svg)以及柯基跑步的几个动作。站标另有 [16px](../assets/images/favicon-16.png)、[128px](../assets/images/favicon-128.png)、[Apple 触屏图标](../assets/images/apple-touch-icon.png)及[多尺寸 ICO](../favicon.ico)。
- 31 篇带目录的文章用细线显示进度。宽屏上柯基跟随阅读位置奔跑。收起目录时暂停，窄屏或开启减少动态效果时只留进度线，不加载动画。参考了 [Josh Comeau 的精灵动画](https://www.joshwcomeau.com/blog/whimsical-animations/) 和 [Emil Kowalski 的交互反馈](https://emilkowal.ski/ui/7-practical-animation-tips)。
- [打赏小票](../_includes/support.html)沿用原文的邀请和支付宝图片。29 篇显示咖啡，另 2 篇显示奶茶。票面相对正文栏居中，在 372 像素及以下改为上下排。样式只展示原图中带白边的 192 × 192 像素区域，点击可打开完整图片。新文章沿用单独一段邀请文字（含“打赏”）和紧随其后的 `![支持作者的打赏二维码](/assets/images/qrcode.png)` 即可。
- 脚注支持悬停或键盘聚焦预览，触屏可点到文末再返回。参考了 [Gwern 的旁注](https://gwern.net/sidenote)。
- 配图按[响应式图片的做法](https://web.dev/learn/design/responsive-images)标明宽高，加载前预留位置。宽度受正文栏限制，高度上限是小视口高度的 70% 与 42rem 中较小者。小图最多放大 20%，两张专辑封面用 `{: .covers}` 并排。原图链接在禁用脚本时仍可用。
- 29 篇有正文配图的文章按需引入本地 [PhotoSwipe 5.4.4](https://github.com/dimsemenov/PhotoSwipe/releases/tag/v5.4.4) 样式。首次点图才下载[脚本](../assets/vendor/photoswipe/)，共用站内的关闭、切换、放大和缩小图标。左右键切换、Z 缩放、Esc 退出，触屏可双击、双指缩放或滑动。关闭后回到原图。
- 23 篇文章里的 129 个代码块共有 2,234 行。语法着色由 Rouge 在构建时生成。每块默认自动换行，可单独关闭。点击代码或行号会高亮整个逻辑行，再点一次或按 Esc 取消。行号支持方向键、空格与回车。复制时保留源码的制表符、缩进和原始换行，手动折叠后仍可复制。浏览器拒绝剪贴板写入时展开并选中源码，方便手动复制。
- 14 篇含公式的页面按需加载 [KaTeX 0.19.4](https://github.com/KaTeX/KaTeX/releases/tag/v0.19.4) 及其 WOFF2 字体。Kramdown 的 `math_engine: mathjax` 只生成 TeX 分隔符，客户端使用本地 KaTeX 渲染。共 613 处公式，540 处行内，73 处行间。调整了 19 处较长的等式和推导。
- 《算法可视化》独立使用 [D3 7.9.2](https://github.com/d3/d3/releases/tag/v7.9.2)、Canvas、SVG 与 Web Worker。保留 23 个演示的原始锚点，19 个能播放、暂停和重播。4 种迷宫生成器共用同一组绘图和连通性检查。迷宫、分布和排序会随随机种子变化。
- 移除了 jQuery、Bootstrap、Flash 播放器及旧主题演示库。2017 年已下线的赛题演示原地址保留说明和题解链接。站内的讨论入口链接至 [原讨论仓库](https://github.com/bindog/gitalk-comment/issues)，已知的 5 个话题仍然链接至原帖。站点无需访问 GitHub API 或嵌入 OAuth 凭据即可阅读。

沿用作者提供的柯基头像和 MacBook 场景做局部调整，缩小耳朵，保留棕色圆框眼镜。头像、桌面和插画 037 共用同一个形象。

目录动画直接取自作者提供的 GIF。去掉深色底，统一裁去空白，再把 30 帧按原顺序排成[纵向 WebP](../assets/images/corgi-run.webp)。每帧 144 × 120 像素，页面以一半尺寸显示。CSS 用 `steps(30, jump-none)` 每 100 毫秒换帧，3 秒循环一次。[动画预览](https://github.com/user-attachments/assets/a4daa4da-0b83-4485-907f-45fd0ec18269) · [精灵图存档](https://github.com/user-attachments/assets/8faf2ae8-b6b3-4aa9-9a8b-3eb71d2098b9)

<details>
<summary>头像的生成提示词</summary>

[网页头像](../assets/images/avatar.webp) · [原图](https://github.com/user-attachments/assets/2acfd0dc-3d39-4976-9ed3-553c4559d42e)

> Perform a surgical image edit of this exact 1024 by 1024 Chinese pixel-art blogger's avatar. Keep the original artwork as literally as possible. Change ONLY the two big orange ears. Make the two ears noticeably SMALLER, cute SHORT, upright, symmetrical rounded triangular corgi ears, about 70% as tall and 80% as wide as the originals. Keep bases attached, reduce the height ABOVE the top of the forehead from about 120 pixels to about 76 pixels, lower the tips and tuck the outer edges in a little. Match the original stepped pixel outlines, salmon pink inner ear, small inner notch and orange fur, patch exposed blue sky behind where ears were. Keep the same size of the rest of the head AND body, same face width, same three square eye highlights and deep navy eyes, exactly the same two ROUND dark chocolate brown spectacles with thick rims, white blaze, cream muzzle, smiling tongue, blush, chest, paws, colors, texture, pose, expression, centered placement, framing, 1:1 square ratio and pixel grid. Keep the pale blue square background with its round blue medallion, the little white cloud at the top, yellow pixel glint on right and seedling on the left exactly where they are. No restyling, no new objects, no writing, no watermark, no border. The goal is that the image looks exactly like the source except for the shorter more modest ears.

</details>

<details>
<summary>首页插画的生成提示词</summary>

[网页插画](../assets/images/macbook.webp) · [原图](https://github.com/user-attachments/assets/4e942693-b7ae-421e-9e46-29c6f530402b)

> Precise, faithful LOCAL EDIT of image 1. Output the same extra wide horizontal 16:9 pixel art scene as image 1, full bleed. Image 2 is ONLY a reference for the slightly smaller ear proportions. The first picture of a corgi working at a MacBook in the softly lit blue pixel office is perfect EXCEPT for the ears being too tall and large. Please make both orange ears of the corgi in image 1 about ONE THIRD SHORTER, and 15% narrower. Move the tips DOWN towards his forehead so the visible rise of each ear above the top of the head is only about half as high. Keep them small, upright, softly pointed triangular ears with the pixel-stepped dark navy outline, little pink interior and notch as in image 2. Reveal the original light wall and office chair where the big ears used to be. Do NOT make the head or body smaller. Preserve literally everything else from IMAGE 1: exact same smiling corgi face with white stripe, cream muzzle, round dark BROWN tortoiseshell eyeglasses, black glistening eyes looking at laptop, pink tongue and cheek blush; paws on laptop keyboard; same fluffy white chest, same orange fur, same size, pose and exact LOCATION. Preserve original 16:9 wide composition, all details and props in the exact same locations, dark office chair, right-facing silver MacBook laptop with plain bright white corgi head silhouette on lid, plant on stack of books, left partition pinned notes, wired mouse on dark mousepad, bright blue coffee mug steaming next to black desk lamp, notepad and pen, floppy disk, calendar and bone pinup, sunlit window with pixel clouds, gold and turquoise little glints and blueish office cubicle. Retain palette, chunky stepped crisp pixel geometry, warm wood and lighting, subtle original texture without adding roughness. No crop, no new objects or writing, no layout changes, no border, no text, no watermark. No circular avatar background nor front-facing pose from image 2, the result is the wide panoramic office scene of image 1.

</details>

<details>
<summary>旧版两帧动画的生成提示词</summary>

[旧版步态](https://github.com/user-attachments/assets/dcc82f87-8958-4264-98c7-891e670a97ce) · [原图](https://github.com/user-attachments/assets/85807d9a-d2a1-4500-9895-ce5013b56642)

> Asset: a production-ready two-frame pixel art sprite sheet on TRANSPARENT BACKGROUND, wide 2.50:1 canvas. Two copies of the SAME small cute pixel-art programmer corgi from the references, in two phases of a walking cycle, with EXACTLY the same size, color and face. One row of 2 equal cells. Each cell contains one whole corgi walking toward the RIGHT. Both face to the RIGHT, both are side view with head turned 3/4 toward the viewer just like image #2. Use the EXACT matching face and ears of the short-eared orange and cream corgi from images 1 and 2, chocolate brown round glasses, both shining navy eyes visible, white vertical stripe continuous with white muzzle, pink blush, small pink tongue and warm smile. Small upright low triangular pink-inside ears just barely above the crown, NOT giant ears. Cream chest, honey orange back, four short white paws, tiny raised white-tipped tail, long low corgi body like image 3, tail on the LEFT of each body. No arm gesture. Show the typical two key poses of a walking cycle: left cell near front paw straight ahead and near hind leg extended behind, far legs under middle, tail raised. Right cell: bring foreground paws together beneath tummy with farther legs extended fore and aft, tail slightly lowered. Both heads are identical and held at precisely the same height with four short legs on the same ground level. Big expressive face and thick unmistakable pixel details for a tiny 60px sprite. Dark blue-black stepped pixel outlines, limited color palette, flat solid large chunky square pixels, no blur, matching reference video game pixel art. Dog number one centered x=25% of canvas, number two centered x=75%. Keep even padding around the two frames, both paws on same baseline, BOTH COMPLETE and SEPARATE, no touching, exactly one corgi per half. No extras, no text, no marks, no shadows, no floor, no soap, no computer, no arrows, no labels, no frames, no background whatsoever. Transparent PNG.

</details>

### 分类与字体

读者按主题找文章。标题、摘要和日期保持原样，分类决定阅读样式。复核 32 篇，调整了 6 篇文章的分类和 22 篇文章的标签，保留 4 个分类。31 个标签中，原来的 `#python` 仍能跳到 Python，`#triplet` 和 `#loss` 都能找到 triplet loss。文末从全站匹配共同标签，优先匹配排在后面的具体主题。复杂网络和模型解释的上下篇现在都能相互找到。

| 分类 | 正文 | 标题、目录、表格和图注 | 代码块与行内代码 |
| --- | --- | --- | --- |
| 工程 18 篇、生活 1 篇 | IBM Plex Sans 与 IBM Plex Sans SC Text，450 | IBM Plex Sans 与 IBM Plex Sans SC | Maple Mono |
| 理论 6 篇、学术 7 篇 | STIX Two Text 与 Noto Serif SC，400 | Inter 与 HarmonyOS Sans SC | Maple Mono |

- 《管道与Unix哲学》、复杂网络工程篇和 TVM 实现归入工程。《花式生成正态分布》和《再谈MCMC方法》归入理论。《安全领域中机器学习的对抗和博弈》归入学术。
- [工程示例](https://bindog.github.io/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/) 的标题和正文字体与首页一致。工程文章的定义、定理、引理、证明和论文原文可以分别用 Kramdown 的 `{: .definition}`、`{: .theorem}`、`{: .lemma}`、`{: .proof}` 和 `{: .paper}` 标记，使用 IBM Plex Serif 和 Noto Serif SC。一般引语保持正文样式。
- [学术示例](https://bindog.github.io/blog/2019/10/23/why-triplet-loss-works/) 使用衬线正文。两套样式都用 KaTeX 自带的数学字体。ArcFace、CosFace 和 SphereFace 等方法名用正文加粗。行内代码使用 0.9em 字号和每侧 0.11em 的间距，链接保留原色。
- 代码统一使用 Maple Mono Normal NL NF CN，采用常规字形、禁用连字，汉字宽度是拉丁字母的两倍。拉丁字母与制表符号、常用中文字形和编码表扩展字形均出自同一份字体。Unicode 示例里缺少的少数字形由系统字库补足。
- 9 篇只需拉丁字库（27,192 字节），18 篇另需中文字库（合计 176,232 字节）。[编码文章](https://bindog.github.io/blog/2014/12/16/python-coding/) 在文头设有 `extended_code: true`，另外加载 560,632 字节的扩展字库。其余 4 篇没有代码。普通文章添加代码后重新制作字库即可，只有包含大段字符表的文章才需要这个标记。

### 本地字体与补字

[字体目录](../assets/fonts/) 保留各自许可。字体来源与文件名如下。

- [IBM Plex](https://github.com/IBM/plex) 的 `@ibm/plex-sans-variable` 1.0.0 和 `@ibm/plex-serif-variable` 2.0.0 使用发布包中的直体与斜体 WOFF2 文件。中文取 [@ibm/plex-sans-sc 1.1.0](https://www.npmjs.com/package/@ibm/plex-sans-sc/v/1.1.0) 中 `fonts/complete/woff2/hinted/` 的 `IBMPlexSansSC-Text.woff2` 和 `IBMPlexSansSC-SemiBold.woff2`。浏览器优先匹配本机原版，本站按界面和文章分开提供字形。子集按 [OFL 保留名称约定](https://openfontlicense.org/ofl-faq/) 改用 Bindog Sans SC 和 Bindog Sans SC Extended。
- [STIX Two Text](https://github.com/google/fonts/tree/main/ofl/stixtwotext) 使用 `STIXTwoText[wght].ttf` 和 `STIXTwoText-Italic[wght].ttf`。[Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 使用 `NotoSerifSC[wght].ttf`。从 [Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1) 的 `web` 目录取 `InterVariable.woff2` 与 `InterVariable-Italic.woff2`。
- [Maple Mono 7.9](https://github.com/subframe7536/maple-font/releases/tag/v7.9) 取 `MapleMonoNormalNL-NF-CN.zip` 中的 `MapleMonoNormalNL-NF-CN-Regular.ttf`，附带 [OFL 许可](../assets/fonts/Maple-OFL.txt)。
- [HarmonyOS Sans](https://developer.huawei.com/images/download/general/HarmonyOS-Sans.zip) 随站点保留原版 `HarmonyOS_Sans_SC_Medium.ttf` 和[许可](../assets/fonts/HarmonyOS-LICENSE.txt)。理论与学术页优先匹配本机字体，页面加载完成后才启用网页字库。浏览器开启并支持省流量标记时沿用系统字体。

更新文字时，先构建网页，便于从最终 HTML 收集代码字形。把中文 Plex 两个文件、STIX Two Text 两个文件、Noto Serif SC、Inter 两个文件和 Maple Mono 共八个文件放入站外目录。安装 FontTools 和 Brotli 后运行下列命令。[字体脚本](fonts.py) 会核对上游文件 SHA-256、字形、字重轴及 Maple Mono 的中英文宽度。

```sh
JEKYLL_ENV=production jekyll build
python3 _maintenance/fonts.py 原版字体目录 _site
JEKYLL_ENV=production jekyll build
python3 _maintenance/check.py _site
```

### 本地验收

GitHub Pages 直接从 `master` 根目录构建。本次本机验证使用 Ruby 3.4.5、Jekyll 3.10.0、jekyll-paginate 1.1.0、Kramdown 2.4.0、kramdown-parser-gfm 1.1.0、Liquid 4.0.4 和 Rouge 3.30.0。使用装有这些依赖的环境，在仓库根目录运行以下命令。

```sh
JEKYLL_ENV=production jekyll build
python3 _maintenance/check.py _site
node --experimental-default-type=module _maintenance/maze.test.mjs
jekyll serve --host 127.0.0.1
```

静态检查读取实际构建文件，核对文章数量、配图清单、图片尺寸、文件哈希、站内链接、锚点、SVG 引用和 RSS。迷宫检查用单格、单行、单列、小矩形和 79 × 41 五种网格，分别验证预览和正式生成的每条边，要求从起点可以到达每个格子且没有回路。

在 agent-browser 中打开文章后，运行 `agent-browser eval "$(cat _maintenance/check-page.js)"` 复查分类对应的字体、行内代码、代码行号、自动换行、点击高亮、折叠、脚注回链、原图链接、配图比例、打赏小票、图标及公式。全站检查范围和各页面数据见[逐页验收](pages.md)。
