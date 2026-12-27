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
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "3.45rem"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.02em"
  title:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 700
    lineHeight: 1.45
  section:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 700
    lineHeight: 1.55
  heading:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "1.34rem"
    fontWeight: 700
    lineHeight: 1.4
  summary:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "1.08rem"
    fontWeight: 400
    lineHeight: 1.7
  meta:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "0.94rem"
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "LXGW WenKai Screen, WenKai Articles, KaiTi, Kaiti SC, sans-serif"
    fontSize: "1.16rem"
    fontWeight: 400
    lineHeight: 1.94
  code:
    fontFamily: "LXGW WenKai Mono Screen, WenKai Articles, LXGW WenKai Screen, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.66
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

宾狗的像素技术小报。小狗、旧电脑、像素云和街道组成刊头，第一篇文章的标题和摘要紧跟在下方。

进入长文后，保留站标、导航和一张主题小图。正文、图表和推导占据主要空间，日期、来源和校订记录帮助读者辨认时代背景。

## Colors

纸白底配墨蓝标题和蓝灰正文。深青色表示可访问的链接，焦点使用亮蓝外框。薄荷绿用于刊头下划线、图标灯光和当前章节标记。金色、珊瑚红和亮青色用于小面积像素细节。

## Typography

刊头、中文和西文正文使用霞鹜文楷 Screen。常用字和文章补充字分开加载，代码优先使用 Mono Screen。数学内容用 KaTeX 自带字形。紧凑屏幕的正文为 1.08rem，行高 1.86。公式在推导步骤处折行，为编号留出空间。

## Layout

页面最大宽度 68rem，首页文章列表为 61.5rem，正文约 46rem。宽屏把目录放在正文右边。58rem 以下改用折叠目录。51rem 以下将导航放到下一行，文章日期移到摘要下方。40rem 以下刊头上下排列，导航图标在字的上方。

## Shapes

导航图标用 16 × 16 方格，主题插图和小狗头像用 32 × 32 方格。像素台阶、纯色块和细分隔线保持轮廓清楚。内联代码有 3px 圆角。文章配图保留比例和原始色彩。

## Components

- 首页书桌支持点击和键盘操作。云和终端光标在进入时短暂移动。小狗打招呼时出现爱心。
- 列表整行可选，悬停或键盘聚焦时图标短跳并点亮细节。文章目录标示当前章节，长目录会跟随阅读位置。
- 归档按年跳转，标签和分类显示相应的文章数。链接和分页使用原生锚点。
- 《算法可视化》的图题与播放按钮并排，控件放在图外。离开可视区后暂停。减少动态效果时由读者主动播放。

## Do's and Don'ts

- 新文章应选取与主题相符的小图标，摘要直接说明读者会了解的内容。
- 为重绘和模拟结果补上必要的来源或说明，保留旧链接和锚点。
- 不在正文背后铺设纹理，不用循环装饰动画干扰阅读。
- 不将长代码、公式或图像裁掉，不让它们撑宽整页。
