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
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "3.25rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.02em"
  title:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 600
    lineHeight: 1.45
  section:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 600
    lineHeight: 1.55
  heading:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "1.34rem"
    fontWeight: 600
    lineHeight: 1.55
  summary:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "1.04rem"
    fontWeight: 400
    lineHeight: 1.74
  meta:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "0.94rem"
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "IBM Plex Sans, Bindog Sans SC, Bindog Sans SC Extended, Arial, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 450
    lineHeight: 1.9
  code:
    fontFamily: "Maple Mono Normal NL NF CN, monospace"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: "1.625rem"
  academic-body:
    fontFamily: "STIX Two Text, Noto Serif SC, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.9
  academic-title:
    fontFamily: "Inter, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, Arial, system-ui, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 600
    lineHeight: 1.45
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

宾狗的像素技术小报。窗边的小耳朵柯基戴着棕色圆框眼镜，正在用 MacBook 写代码。刊头下方紧接第一篇文章的标题和摘要。

进入长文后，保留站标、导航和一张主题小图。正文、图表和推导占据主要空间，原文保留写作日期和叙述口吻。确有必要交代的版本变化放在脚注中。

## Colors

纸白底配墨蓝标题和蓝灰正文。深青色表示可访问的链接，焦点使用亮蓝外框。薄荷绿用于刊头下划线、图标灯光和当前章节标记。金色、珊瑚红和亮青色用于小面积像素细节。

## Typography

首页、工程文章和随笔使用 IBM Plex Sans 与 IBM Plex Sans SC，正文字重 450。正式定义、定理、引理、证明和论文摘录切换到 IBM Plex Serif 与 Noto Serif SC。

理论和学术文章的正文用 STIX Two Text 与 Noto Serif SC。标题、目录、表格、图注和提示框用 Inter 与 HarmonyOS Sans SC。

两套样式的代码块和行内代码共用 Maple Mono Normal NL NF CN，禁用连字。中文注释中的一个汉字占两个西文字符。行内代码用 0.9em 的墨蓝字，两侧各留 0.11em，不加色块。ArcFace 等方法名用正文加粗。

公式保留 KaTeX 原生字形。桌面正文 1.125rem，行高 1.9。紧凑屏幕正文 1.06rem，行高 1.86。文章标题在桌面、平板、手机上分别为 2.3rem、2.1rem、1.6rem。长公式在推导步骤处折行，为编号留出空间。

## Layout

页面最大宽度 68rem，首页文章列表为 61.5rem，正文约 46rem。宽屏把目录放在正文右边。58rem 以下改用折叠目录。51rem 以下将导航放到下一行，文章日期移到摘要下方。40rem 以下刊头上下排列，导航图标在字的上方。

## Shapes

导航和操作图标按 16 × 16 方格绘制，文章主题图按 32 × 32 方格绘制。归档用金色档案抽屉，分类用橙、蓝、紫三块积木。目录页标题与导航复用同一个图形。像素台阶、纯色块和细分隔线保持轮廓清楚。

正文配图居中保留原比例和完整边缘。宽图适应正文栏，高图在当前屏幕内留出上下文，小图限制放大幅度。用一像素淡蓝边线和轻微的底部阴影分开白底图与页面，悬停和键盘聚焦时边线变为青色。

## Components

- 首页书桌支持点击和键盘操作。入场时云层短暂平移，星星闪烁。柯基打招呼时出现爱心。
- 列表整行可选，悬停或键盘聚焦时图标短跳并点亮细节。文章目录标示当前章节，长目录会跟随阅读位置。宽屏上柯基沿进度条奔跑。沿用原动画的 30 帧，每帧 100 毫秒，收起目录时暂停。窄屏和开启减少动态效果时只显示细线。
- 代码默认换行，续行对齐缩进。点击行号或代码可切换整行高亮。每块可单独关闭换行、折叠和复制，复制时保留原始行和缩进。脚注在悬停或键盘聚焦时显示预览，点击可跳转到文末。
- 点击正文配图进入大图视图，支持双击、双指缩放、滑动和键盘操作。窄屏切图箭头移到顶部，避开图中的文字。关闭后焦点和阅读位置回到原图。
- 原文有打赏邀请时，在正文栏内居中显示一张像素小票。左侧用咖啡或奶茶图标搭配原文，右侧显示带白边的方形收款码。票宽不超过 32rem，23.25rem 及以下改为上下排。点击收款码打开完整原图。
- 归档按年跳转，标签和分类显示相应的文章数。文末相关文章按共同标签查找，优先匹配具体主题。链接和分页使用原生锚点。
- 《算法可视化》的图题与播放按钮并排，控件放在图外。离开可视区后暂停。减少动态效果时由读者主动播放。

## Do's and Don'ts

- 新文章应选取与主题相符的小图标，摘要直接说明读者会了解的内容。
- 优先将订正融入原文。配图的来源、重绘方法和存档信息写入维护记录，保留旧链接和锚点。
- 保持正文背景素净。循环动画限于目录进度条、读者可控的演示和原有动图。
- 不将长代码、公式或图像裁掉，不让它们撑宽整页。
