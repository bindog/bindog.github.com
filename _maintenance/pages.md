# bindog study 逐页验收

2026 年 12 月 27 日核对[发布版本 dd84058](https://github.com/bindog/bindog.github.com/commit/dd8405846eef73ce5469d3a1e0be5b72e8c92085)。线上 45 个页面包含 32 篇文章、6 页文章列表以及归档、分类、标签、收藏、关于、错误页和旧演示入口。

[博客首页](https://bindog.github.io/) · [桌面截图](home-desktop.png) · [手机截图](home-mobile.png) · [长文与代码](article.png) · [图片与校订记录](README.md)

## 访问和资源

- 正式站为 [bindog.github.io](https://bindog.github.io/)。检查时，直连 `bindog.github.com` 无法解析域名，经代理访问则在 TLS 握手时失败。首次检查正确域名时已能访问，仓库沿用原名。启用[强制 HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https) 后，首页、归档和一条历史文章的 HTTP 请求均返回 301，跳至原路径的 HTTPS 地址后返回 200。直接访问 `/404.html` 为 200，随机不存在的路径返回自定义页面和 404 状态。
- 逐个请求构建清单里的 296 个公开文件。45 页的标题、主要文字、规范网址和配图路径与构建结果一致。静态文件逐一比对 SHA-256。构建检查遍历了 3,187 个链接和资源引用，检查站内目标和锚点，RSS 含最新 10 篇。
- 两个归档 Issue 与清单一致。匿名读取 209 个附件并比对文件哈希，包括 [#8](https://github.com/bindog/bindog.github.com/issues/8) 的 126 个、[#9](https://github.com/bindog/bindog.github.com/issues/9) 的 7 个和原有 76 个。8 个动图逐帧解码。浏览器显示图片、字体与前端脚本时均从站内读取。

## 排版与交互

- 用 agent-browser 在 Chromium 的 390 × 844 和 1440 × 960 视口逐页打开正式站，分别检查首屏、整页和文章中段及页尾。未发现整页横向溢出、图标缺失、公式编号重叠、图片解码失败或脚本异常。
- 本地构建在 Chromium 逐页检查 22 种宽度，共 990 次。宽度为 320、360、375、390、412、430、640、641、768、816、817、844、900、928、929、960、1024、1088、1089、1280、1440、1920 像素。Firefox 146.0.1 和 WebKitGTK 2.52.5 分别在 320、390、1440 像素再查 135 次。三种引擎都检查了标题、目录锚点、图像、公式和代码区。
- 31 篇有目录，291 个章节链接可定位。正文 540 处行内与 73 处独立公式均成功渲染，目录中另有一处公式。宽代码和表格在自身区域内横向滚动。
- Linux Chromium 在空缓存下访问首页，390 和 1440 像素两次测试得到相同结果。对比 MiSans 版本，字体响应体总计从 1,004,404 字节降到 281,368 字节，减少约 72%。系统已有苹方时所需资源会不同。
- 两种线上视口各验证了 198 张正文图的放大、缩小、关闭和焦点返回。核对 129 个代码块共 2,234 行的行号、折叠状态和复制内容。测试在浏览器内拦截剪贴板接口，逐字比较源码和复制结果，并模拟无写入权限。9 处脚注检查悬停预览、Esc 关闭、跳转与返回。
- [算法可视化](https://bindog.github.io/blog/2014/08/09/visualizing-algorithms/) 有 23 个演示，其中 19 个可播放。复测了暂停、继续、重播和减少动态效果。4 种迷宫生成器还通过连通性与无环检查。
- 以 axe-core 4.14.1 在 320、390、1440 像素复测全站。修复页尾链接辨识和脚注角色后，135 次扫描均无自动判定的违规项。另核对了公式、回跳箭头、键盘路径与对比度。代码行号与底色约 4.76∶1，注释约 5.57∶1。测试使用 Linux 浏览器和模拟视口，未覆盖实机、所有字体环境或读屏软件。

## 页面明细

每行对应一个线上地址。状态为手机与桌面共同的 HTTP 结果。配图列统计可放大的正文图，不含 31 处共用的打赏二维码。公式列不含目录中的重复项。

| 页面 | 状态 | 配图 | 公式 | 代码块 | 代码行 | 目录项 | 脚注 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [宾狗的学习笔记](https://bindog.github.io/) | 200 | – | – | – | – | – | – |
| [404 页面](https://bindog.github.io/404.html) | 200 | – | – | – | – | – | – |
| [关于](https://bindog.github.io/about/) | 200 | – | – | – | – | – | – |
| [文章归档](https://bindog.github.io/archive/) | 200 | – | – | – | – | – | – |
| [写在前面](https://bindog.github.io/blog/2014/06/30/pre-write/) | 200 | – | – | – | – | – | – |
| [RSA周边——大素数是怎样生成的？](https://bindog.github.io/blog/2014/07/19/how-to-generate-big-primes/) | 200 | – | 55 | 9 | 93 | 11 | – |
| [算法可视化](https://bindog.github.io/blog/2014/08/09/visualizing-algorithms/) | 200 | 14 | – | 6 | 75 | 11 | – |
| [用对称思想优化拼写校正算法](https://bindog.github.io/blog/2014/09/02/spelling-correction-algorithm-optimization/) | 200 | – | 1 | – | – | 7 | – |
| [管道与Unix哲学](https://bindog.github.io/blog/2014/09/25/pipes-and-filters/) | 200 | 3 | – | 20 | 169 | 9 | – |
| [小技巧绕过Sina Visitor System(新浪访客系统)](https://bindog.github.io/blog/2014/10/15/set-the-ua-to-bypass-sina-visitor-system/) | 200 | 3 | – | 3 | 149 | 4 | – |
| [HTTP Referer安全与反反盗链](https://bindog.github.io/blog/2014/11/18/http-referer-security-and-anti-anti-hotlink/) | 200 | 4 | – | 1 | 7 | 5 | 1 |
| [一个例子搞懂编码问题](https://bindog.github.io/blog/2014/12/16/python-coding/) | 200 | 8 | – | 9 | 205 | 6 | 1 |
| [如何科学的计数？](https://bindog.github.io/blog/2015/02/14/cardinality-counting/) | 200 | 8 | 81 | 2 | 17 | 10 | – |
| [游戏中的网络同步机制——Lockstep](https://bindog.github.io/blog/2015/03/10/synchronization-in-multiplayer-networked-game-lockstep/) | 200 | 7 | – | 1 | 18 | 12 | – |
| [形式化方法的逆袭——如何找出Timsort算法和玉兔月球车中的Bug？](https://bindog.github.io/blog/2015/03/30/use-formal-method-to-find-the-bug-in-timsort-and-lunar-rover/) | 200 | 15 | 3 | 7 | 136 | 8 | 1 |
| [另类新浪微博基本数据采集方法](https://bindog.github.io/blog/2015/04/20/other-way-to-collect-sina-data/) | 200 | 3 | – | 2 | 97 | 8 | – |
| [花式生成正态分布](https://bindog.github.io/blog/2015/05/20/different-method-to-generate-normal-distribution/) | 200 | 13 | 111 | 6 | 125 | 14 | – |
| [利用机器学习进行恶意代码分类](https://bindog.github.io/blog/2015/08/20/microsoft-malware-classification/) | 200 | 12 | – | 4 | 94 | 24 | – |
| [再谈MCMC方法](https://bindog.github.io/blog/2015/10/15/revisit-mcmc-method/) | 200 | 7 | 33 | 3 | 204 | 8 | – |
| [从SNE到t-SNE再到LargeVis](https://bindog.github.io/blog/2016/06/04/from-sne-to-tsne-to-largevis/) | 200 | 26 | 224 | 1 | 21 | 29 | – |
| [利用硬件防御ROP：HA-CFI技术浅析](https://bindog.github.io/blog/2016/10/11/ha-cfi/) | 200 | 4 | – | – | – | 9 | 1 |
| [安全领域中机器学习的对抗和博弈](https://bindog.github.io/blog/2016/11/13/game-playing-with-ml-in-security/) | 200 | 9 | – | 1 | 1 | 9 | – |
| [与前端工程师的较量——Chrome调试工具进阶技巧](https://bindog.github.io/blog/2017/02/02/battle-with-front-end-engineer/) | 200 | 2 | – | 4 | 90 | 8 | – |
| [编码的妙用——GCTF2017中The X Sanitizer题解](https://bindog.github.io/blog/2017/06/10/gctf2017-the-x-sanitizer/) | 200 | 9 | – | 19 | 206 | 8 | 1 |
| [复杂网络大师赛第四名技术分享（篇一：思路与分析）](https://bindog.github.io/blog/2017/12/28/master-complex-network/) | 200 | 3 | 16 | – | – | 7 | – |
| [复杂网络大师赛第四名技术分享（篇二：工程技巧的胜利、附代码）](https://bindog.github.io/blog/2017/12/29/master-complex-network-2/) | 200 | 7 | 6 | – | – | 11 | – |
| [凭什么相信你，我的CNN模型？（篇一：CAM和Grad-CAM)](https://bindog.github.io/blog/2018/02/10/model-explanation/) | 200 | 10 | 17 | – | – | 7 | – |
| [凭什么相信你，我的CNN模型？（篇二：万金油LIME)](https://bindog.github.io/blog/2018/02/11/model-explanation-2/) | 200 | 5 | – | – | – | 4 | – |
| [t-SNE使用过程中的一些坑](https://bindog.github.io/blog/2018/07/31/t-sne-tips/) | 200 | 7 | 6 | – | – | 10 | – |
| [在TVM中实现Instance Normalization层](https://bindog.github.io/blog/2018/11/27/add-instance-norm-in-TVM/) | 200 | 2 | – | 10 | 150 | 8 | – |
| [Kaldi内存泄漏问题排查](https://bindog.github.io/blog/2019/08/05/kaldi-memory-leak/) | 200 | 2 | – | 7 | 57 | 8 | – |
| [如何支撑上亿类别的人脸训练？——显存均衡的模型并行(PyTorch实现)](https://bindog.github.io/blog/2019/09/05/gpu-memory-balanced-model-parallel/) | 200 | 2 | 4 | 5 | 152 | 8 | 1 |
| [为什么triplet loss有效？](https://bindog.github.io/blog/2019/10/23/why-triplet-loss-works/) | 200 | 3 | 44 | – | – | 4 | – |
| [深度学习模型转换与部署那些事(含ONNX格式详细分析)](https://bindog.github.io/blog/2020/03/13/deep-learning-model-convert-and-depoly/) | 200 | 2 | – | 5 | 104 | 10 | 1 |
| [混合精度训练与模型并行适配](https://bindog.github.io/blog/2020/04/12/model-parallel-with-apex/) | 200 | 4 | – | 1 | 9 | 8 | 1 |
| [训练时显存优化技术——OP合并与gradient checkpoint](https://bindog.github.io/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/) | 200 | 4 | 12 | 3 | 55 | 6 | 1 |
| [文章分类](https://bindog.github.io/category/) | 200 | – | – | – | – | – | – |
| [收藏](https://bindog.github.io/collection/) | 200 | – | – | – | – | – | – |
| [往期文章 · 第 2 页](https://bindog.github.io/page2/) | 200 | – | – | – | – | – | – |
| [往期文章 · 第 3 页](https://bindog.github.io/page3/) | 200 | – | – | – | – | – | – |
| [往期文章 · 第 4 页](https://bindog.github.io/page4/) | 200 | – | – | – | – | – | – |
| [往期文章 · 第 5 页](https://bindog.github.io/page5/) | 200 | – | – | – | – | – | – |
| [往期文章 · 第 6 页](https://bindog.github.io/page6/) | 200 | – | – | – | – | – | – |
| [文章标签](https://bindog.github.io/tag/) | 200 | – | – | – | – | – | – |
| [The X Sanitizer](https://bindog.github.io/txs/the_x_sanitizer.html) | 200 | – | – | – | – | – | – |
| **合计** | **45 页** | **198** | **613** | **129** | **2,234** | **291** | **9** |
