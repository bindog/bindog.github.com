---
author: 宾狗
date: 2014-11-18 12:35+08:00
layout: post
title: "HTTP Referer安全与反反盗链"
description: "从两张显示不出来的专辑封面说起，回看当年浏览器的来源信息与图片防盗链。"
illustration: shield
categories:
- 工程
tags:
- 网络
---

* content
{:toc}

<!--end-toc-->

## 0x00 前言

最近用`Python`非常多，确实感受到了`Python`的强大与便利。但同时我并没有相见恨晚的感觉，相反我很庆幸自己没有太早接触到`Python`，而是基本按着`C`→`C++`→`Java`→`Python`这条路学习下来的，因为过早使用太便利的方法有可能使你对底层细节一无所知。

现在我对HTTP协议的了解完全要归功于当初用`Java`写爬虫时遇到的各种问题，如果我很早就开始使用`Python`的`urllib2`或者`requests`，那么我现在对HTTP协议的认识可能依然非常肤浅。






好了，如果你对HTTP协议不太熟悉的话，强烈建议你先去看看相关知识，也可以看看[《图解HTTP》](http://book.douban.com/subject/25863515/)，会有一个更全面的了解。

## 0x01 Referer简介

浏览器发出请求时，可能在 `Referer` 这个 HTTP 请求头里告诉服务器，请求是从哪里发起的。网站可以据此粗略统计访问来源。它的拼法确实少了一个 r，而控制它的策略叫 `Referrer-Policy`。

> **2026 年校订**　现代浏览器通常默认采用 [strict-origin-when-cross-origin](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy)。同源请求通常会带上来源页面的路径和查询串，跨源的 HTTPS 请求通常只带来源的协议、主机和端口。从 HTTPS 降级到 HTTP 时通常不发送。具体还要看页面、元素和浏览器的策略。

当然Referer另一个用处就是防盗链了，主要是图片和网盘服务器使用的较多。盗链的危害不言而喻，侵犯了版权不说，增加了服务器的负荷，却没有给真正的服务提供者带来实际利益（广告点击什么的）

直接在地址栏输入网址或从书签打开，一般没有来源页面。使用 HTTPS 或由 JavaScript 发起跳转，本身都不能保证请求里没有 `Referer`。它可能缺失，也可能被伪造，不能单独拿来做身份认证。

## 0x02 Referer的安全问题

严格来说Referer并非一些安全问题的根源，只不过充当了一个帮凶。咱们以新浪微博曾经的一个漏洞（[新浪微博gsid劫持](http://www.wooyun.org/bugs/wooyun-2012-014221)）为例说明吧~

什么是gsid呢？

>gsid是一些网站移动版的认证方式，移动互联网之前较老的手机浏览器不支持cookie，为了能够识别用户身份（实现类似cookie的作用），就在用户的请求中加入了一个类似“sessionid”的字符串，通过GET方式传递，带有这个id的请求，就代表你的帐号发起的操作。后来又因用户多次认证体验不好，gsid的失效期是很长甚至永久有效的（即使改了密码也无用哦，这个问题在很多成熟的web产品上仍在发生）。也就是说，一旦攻击者获取到了这个gsid，就等同于长期拥有了你的身份权限，对你的帐号做任意操作。

当年的问题在于，能代表用户身份的参数出现在 URL 里，又可能随完整的来源地址一起泄露。即使今天浏览器的默认策略更严格，URL 仍可能出现在日志或历史记录里，敏感的会话凭据应当避开 URL。

当然防范这种攻击的方法很多，了解更多请戳[新浪微博gsid劫持](http://www.wooyun.org/bugs/wooyun-2012-014221)

## 0x03 反反盗链

反盗链的方法这里就不多说了，网上一搜一箩筐，不同平台有不同的实现方法。

当年我用百度音乐的两张专辑封面做过一个小实验。第一张直接放在博客里，浏览器显示的是防盗链提示。第二张用脚本插入，封面却能正常显示。

> **配图修复**　这两个旧地址现在都能返回专辑封面。下面留存的是迁移时取回的图片，已经取消外链和动态演示。后两张图按当年的观察重绘。

![原防盗链示例的链接现已返回专辑封面](https://github.com/user-attachments/assets/a08910b1-bfdc-4c48-bbc5-44bb48b0b784)

![另一链接返回的专辑封面](https://github.com/user-attachments/assets/d42b6019-a659-4373-aff7-4233901fe180)

当时两次请求有什么区别呢？来看看当年的抓包结果。

显示盗链的图片

![当年携带来源信息的请求示意](https://github.com/user-attachments/assets/0ce80408-f864-4470-a6c5-21328cfd2999)

正常显示的图片

![当年未携带来源信息的请求示意](https://github.com/user-attachments/assets/52187ff7-5685-49fa-b9b1-0e54a41267a7)

看到了吗？正常显示的那张图片的HTTP请求中没有Referer，所以我们得到了正常的结果

那么问题来了——Referer是怎么去除的呢？

当时我用到了 [referrer-killer](https://github.com/jpgerek/referrer-killer)。原来的写法如下，示例中的图片地址已换成归档链接。

{% highlight HTML %}

<script src="/assets/js/ReferrerKiller.js"></script>

<span id="noreferer"></span>

<script>
document.getElementById('noreferer').innerHTML = ReferrerKiller.imageHtml('https://github.com/user-attachments/assets/d42b6019-a659-4373-aff7-4233901fe180');
</script>

{% endhighlight %}

粗看referrer-killer的原理并不复杂，动态生成了一个iframe，并在这个iframe里面加入img标签来进行显示。

等等，如果仅仅是这样的话Referer依然会存在，要么是iframe父页面的地址，要么是iframe属性中src的地址，详情请戳[What is the HTTP Referer if the link is clicked in an \<iframe\>?](http://stackoverflow.com/questions/8468335/what-is-the-http-referer-if-the-link-is-clicked-in-an-iframe)，里面有详细解释。

再仔细看代码，发现iframe中src的值为`javascript:"<!doctype html>......"`，原来是把iframe中的HTML代码全部放到了src中，使用这种方法就可以去掉Referer。其实乌云早有大神给出了方法，只不过没有工具化罢了，详情请戳[json hijack如何丢掉referer](http://zone.wooyun.org/content/744)，注意看[@Sogili](http://zone.wooyun.org/user/Sogili)和[@gainover](http://zone.wooyun.org/user/gainover)同学的回复。

## 0x04 总结

本篇博客中的Referer和上一篇博客中涉及到的User-Agent都与HTTP协议有关。当遇到一些与底层协议相关的问题时，如果对其不了解，往往只能束手无策或者要浪费很多时间。

因此，即便`Python`提供了非常强大的功能，花时间去了解HTTP协议依然是十分必要的。

如果你觉得本文对你有帮助，欢迎打赏我一杯咖啡钱，支持我写出更多好文章~

![支持作者的打赏二维码](/assets/images/qrcode.png)