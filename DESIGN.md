---
name: bindog study
description: 宾狗的学习笔记，浅色像素风的中文技术博客
colors:
  primary: "#036b73"
  hover: "#164cba"
  ink: "#132946"
  text: "#273e56"
  muted: "#51687b"
  paper: "#fcfeff"
  line: "#d8e5ee"
  sky: "#e7f7ff"
  soft: "#f2f8fc"
  mint: "#65e5c9"
typography:
  display:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.02em"
  title:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 600
    lineHeight: 1.45
  section:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 600
    lineHeight: 1.55
  heading:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "1.34rem"
    fontWeight: 600
    lineHeight: 1.55
  summary:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "1.04rem"
    fontWeight: 400
    lineHeight: 1.74
  meta:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "0.94rem"
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "Inter, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.9
  code:
    fontFamily: "JetBrains Mono, PingFang SC, Noto Sans SC, Noto Sans SC Text, Microsoft YaHei, monospace"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: "1.625rem"
rounded:
  inline-code: "3px"
spacing:
  icon-gap: "0.5rem"
  entry-gap: "1.5rem"
  columns: "3.5rem"
components:
  masthead:
    backgroundColor: "{colors.sky}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
  article:
    textColor: "{colors.text}"
    typography: "{typography.body}"
  directory-link:
    backgroundColor: "#e6f5fa"
    textColor: "#105a70"
    padding: "0.27rem 0.65rem"
  directory-link-hover:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
  page-active:
    backgroundColor: "{colors.ink}"
    textColor: "#ffffff"
  toc-active:
    backgroundColor: "#e3f6f4"
    textColor: "{colors.primary}"
    padding: "0.4rem 0.6rem"
  demo-button:
    backgroundColor: "#ffffff"
    textColor: "{colors.primary}"
---

# bindog study

## Overview

宾狗的像素技术小报。戴蓝框眼镜的柯基、旧电脑、像素云和街道组成刊头，第一篇文章的标题和摘要紧跟在下方。

进入长文后，保留站标、导航和一张主题小图。正文、图表和推导占据主要空间，原文保留写作日期和叙述口吻。确有必要交代的版本变化放在脚注中。

## Colors

纸白底配墨蓝标题和蓝灰正文。深青色表示可访问的链接，焦点使用亮蓝外框。薄荷绿用于刊头下划线、图标灯光和当前章节标记。金色、珊瑚红和亮青色用于小面积像素细节。

## Typography

中文优先使用系统苹方，其余设备使用本站提供的 Noto Sans SC。首页与正文的汉字分开加载。拉丁字母与数字使用 Inter，代码使用 JetBrains Mono，公式保留 KaTeX 原生字形。桌面正文为 1.125rem，行高 1.9。紧凑屏幕的正文为 1.06rem，行高 1.86。公式在推导步骤处折行，为编号留出空间。

## Layout

页面最大宽度 68rem，首页文章列表为 61.5rem，正文约 46rem。宽屏把目录放在正文右边。58rem 以下改用折叠目录。51rem 以下将导航放到下一行，文章日期移到摘要下方。40rem 以下刊头上下排列，导航图标在字的上方。

## Shapes

导航图标用 16 × 16 方格，主题插图和柯基头像用 32 × 32 方格。像素台阶、纯色块和细分隔线保持轮廓清楚。内联代码有 3px 圆角。文章配图保留比例和原始色彩。

## Components

- 首页书桌支持点击和键盘操作。云和终端光标在进入时短暂移动。柯基打招呼时出现爱心。
- 列表整行可选，悬停或键盘聚焦时图标短跳并点亮细节。文章目录标示当前章节，长目录会跟随阅读位置。桌面上柯基沿进度条走动，窄屏和减少动态效果时只显示细线。
- 代码块可以折叠，复制时保留源码缩进，略去行号。脚注在悬停或键盘聚焦时显示预览，点击可跳转到文末。
- 点击正文配图打开大图，再点一次放大局部。关闭后焦点回到原图。
- 归档按年跳转，标签和分类显示相应的文章数。链接和分页使用原生锚点。
- 《算法可视化》的图题与播放按钮并排，控件放在图外。离开可视区后暂停。减少动态效果时由读者主动播放。

## Do's and Don'ts

- 新文章应选取与主题相符的小图标，摘要直接说明读者会了解的内容。
- 优先将订正融入原文。配图的来源、重绘方法和存档信息写入维护记录，保留旧链接和锚点。
- 不在正文背后铺设纹理，不用循环装饰动画干扰阅读。
- 不将长代码、公式或图像裁掉，不让它们撑宽整页。
