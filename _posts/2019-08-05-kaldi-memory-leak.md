---
author: 宾狗
date: 2019-08-05 11:20+08:00
layout: post
title: "Kaldi内存泄漏问题排查"
description: "语音识别服务跑得越久，内存占用越高。用 Massif 和 GDB 分清内存保留与泄漏。"
illustration: terminal
categories:
- 工程
tags:
- Kaldi
- 内存泄漏
---

* content
{:toc}

<!--end-toc-->

最近在做Kaldi相关开发的过程中，遇到了一个非常棘手的内存问题，现将整个排查解决过程梳理一下，希望对有类似问题的同学有帮助。

## 0x00 情况概述

Kaldi是一个语音识别的C++开发框架，集成了非常多的工具和模块。由于项目需要，希望能够将CVTE开源的[模型](https://kaldi-asr.org/models/m2)部署到内部线上测试使用，且能够充分利用GPU加速，而网上的教程大多都是基于`offline`模式，使用的是`nnet3`和`nnet3bin`下面的模块和程序。





当然其中`nnet3bin`也有一个使用了GPU显卡的示例程序`nnet3-latgen-faster-batch`，但它并不是一个充分利用GPU计算的实现，整体还是比较低效的。NVIDIA的工程师在今年`GTC19`上开源了他们的[实现](https://github.com/kaldi-asr/kaldi/pull/3114)，但是想要将CVTE模型在这个版本的实现上跑起来，需要定制化的做一些开发，具体的hacking过程就按下不表，我们的主题是排查内存的泄漏问题。程序运行起来之后，一个很显著的问题是内存占用太高了，在原来的`nnet3-latgen-faster-batch`下占用内存差不多在17G左右，不会超过20G，而在使用了NVIDIA这个版本后，内存占用一度超过了35G，峰值甚至在40G以上，而且随着需要识别音频不断被输入进来，内存占用还在缓慢的上升。所以，非常有必要解决其中隐藏的内存问题。

## 0x01 排查过程

经过一番搜索，在Linux下常用的内存分析工具是`valgrind`，这是一个非常强大的工具，光说明使用手册就有400多页。

比较傻瓜的使用方式是直接使用`valgrind`下面的`memcheck`工具，当然这个工具并不是万能的，在Kaldi这种比较复杂庞大的工程下面，想要定位出问题所在并不容易；所以我所使用的工具是`massif`，它能够在程序执行的过程中截取快照，记录每个快照当中，程序内存的详细使用情况，精确到哪个模块的哪一行代码申请占用了内存。

### valgrind的简单使用

下面用 Valgrind 的 [Massif](https://valgrind.org/docs/manual/ms-manual.html) 看堆内存随时间的变化。它能帮我们找到内存用在哪儿，判断是否泄漏还得看对象的生命周期。

执行命令

```bash
# 说明
# ./后面可以跟你需要tracking内存的程序及其参数
# 默认按堆分配统计，--pages-as-heap=yes 改为跟踪映射的内存页，--stacks=yes 可在默认模式下统计栈
# --threshold 指定在详细快照中单独列出分配调用位置的最低占比，低于阈值的条目会合并显示
# time-unit是一个比较迷的参数，影响的是最后画出内存变化趋势图，可选单位的有时间(ms)、指令数(默认)、内存量(B)
# massif-out-file指定输出的文件名
valgrind --tool=massif --threshold=0.0 --time-unit=ms --massif-out-file=memory_footprint ./batched-wav-nnet3-cuda config.yaml

# valgrind提供了一个命令行版的可视化工具，可以简单查看刚才的tracking结果文件
# 如果使用的是带可视化界面的Linux，可以使用相应的图形化工具
# 这里我们把结果输出到一个文本文件里面，以便后续分析
ms_print memory_footprint > vis.txt
```

基本的情况如下所示，可以看到堆内存随时间的变化情况，下面还有详细的每个snapshot内部的内存分部情况

![Kaldi 内存排查时的进程统计](https://github.com/user-attachments/assets/c689a15a-fec4-43d2-85d2-f0589fa77aae)

一个详细的snapshot内存记录如下所示：

![Kaldi 进程的内存分布](https://github.com/user-attachments/assets/0efa31b4-693f-44f4-939d-a6128129f8b0)

编译时带上 `-g` 并保留调试信息，更容易把调用栈对应到源码。比如图里有几处 `resize`，可以顺着调用栈看看哪些容器申请了这些内存。

### 正确释放STL当中vector的内存

在这个工具的帮助下，我很快定位到了一类比较常见的问题。只需重点关注`std::vector`的`reserve`和`resize`这两个函数，如果某行代码通过这种方式申请了内存，在后续的稳定运行过程中又没有用到，且在程序快结束的时候依然占用着，那么这就是一个可以改进的点了。

这类问题网上一搜就能找到很多，主要是vector的STL实现当中函数名太有误导性了

```cpp
std::vector<obj> test = ...;
...
test.clear();
```

调用 `clear()` 会销毁元素，把 `size()` 变成 0。原来为元素预留的容量还在，元素自己管理的资源则可能已经释放。若容器还要长期存在而缓冲区不再使用，使用默认分配器时可以与一个临时空容器交换。

```cpp
std::vector<obj>().swap(test);
```

C++11 里还可以请求收缩容量。

```cpp
test.clear();
test.shrink_to_fit();
```

> **2026 年校订**　[`shrink_to_fit()`](https://eel.is/c++draft/vector.capacity) 只是请求，实现可以忽略它。即使内存已经交还给分配器，进程的常驻内存也未必立即下降。

在NVIDIA工程师的实现当中，有好几处类似这种没有正确释放vector内存的情况，一一更正之后内存占用下降到了30G左右。由于这部分不是本文的重点，具体的截图就不贴出来了。

### 堆内存碎片无法释放

接下来的这个问题就非常诡异了，为了说清楚情况，我先简单介绍一下NVIDIA这个GPU实现和原来的相比有什么区别改进。

语音识别的流程大体上可以分为三个步骤(本人非专家，可能不严谨，只是从代码的角度叙述)，第一步是计算抽取声学特征(features)，第二步是根据声学特征inference(NBatchCompute)，第三步是解码过程(decode)，这个过程比较复杂也是最耗时耗内存的部分。在解码的时候有用到一个非常大的文件`HCLG.fst`，可以把它理解为一个非常庞大的状态转移图，解码的过程就是在这个状态图当中搜索的过程。

在原来的非GPU版本中，kaldi使用了`openfst`来读取并存储这个状态转移图；而在NVIDIA实现的GPU版本中，依然是先用`openfst`读取并存储这个状态转移图，但是随后会转换成自己实现的一个`cudafst`，用于在GPU上进行高效的解码。显然，在后者的解码过程当中，`openfst`那部分所占用的内存应该是完全不需要的，然而从htop中观察到的内存占用情况却晰的表明，在代码中显示的使用`delete xxx`(`xxx`为`openfst`对象)并没有产生任何效果，也就是说相应的内存并没有被释放掉？于是我又使用`valgrind`再跑了一次，诡异的事情发生了，**在`valgrind`的结果里面显示，`openfst`那部分内存是被释放掉了，可同时在htop里面观察到的结果依然是内存占用居高不下**，这个矛盾的结果让我卡了很久。

折腾了很久之后，我瞎折腾把`openfst`对象里面的状态转移图简单log了一下，于是发现了一个很有意思的事情：所谓的状态转移图在代码层面，**是一个有长度为1亿多的`std::vector`，里面存储的是对象指针，每个对象指针指向的对象又包含着一个小`std::vector`，每个大小不固定，徘徊在2~60之间**

但是这个发现并没有直接帮助我解决问题，我在瞎折腾时尝试了另一种方法，**delete掉`openfst`之后，再次创建一个同样的`openfst`对象，并观察htop中的内存占用情况**，在这个情况下，delete之后，内存占用没有减少，而创建一个新的`openfst`对象，内存几乎没有发现变化，因此这个尝试告诉我们：**内存并非没有释放，而是由于某种原因没有返还给操作系统，依然由程序自身占用并管理着**

于是，我又有针对性的在网上做了一番搜索，找到了解决方案。相关的资料我列在这里供大家参考：

- https://stackoverflow.com/questions/10943907/linux-allocator-does-not-release-small-chunks-of-memory
- https://www.cnblogs.com/lookof/archive/2013/03/26/2981768.html

这次用的 glibc 分配器可以保留空闲空间，留待下次分配复用。一个页里如果还夹着活跃对象，空出来的部分未必能马上交还给操作系统。

在这个程序里，我加了 `malloc_trim(0)`（需要 `<malloc.h>`），常驻内存就降下来了。[手册](https://man7.org/linux/man-pages/man3/malloc_trim.3.html)说它会尝试释放合适的空闲页，能释放多少要看内存布局。它无法替程序回收还被容器持有的对象。

### 多线程中的陷阱

还有一个问题，程序跑着跑着，内存就涨了。默认的 Massif 统计没能解释我看到的全部增量，仅凭这个现象也没法断定增长发生在栈上，只好深入代码逐步调试。

具体的方法其实难度不大，但是对耐心要求较高……这里我所使用的方法是`gdb`外加`watch`监视内存变化。

```bash
# 先启动gdb
gdb --args ./batched-wav-nnet3-cuda config.yaml
# 打开另外一个shell 可以利用tmux的panel，这样在同一个界面里比较容易观察
# 先把 pid 换成被调试进程的实际 PID
watch -n 0.1 -d cat /proc/$pid/statm
# 数值以页为单位，乘以 getconf PAGESIZE 的结果才是字节数
# size       (1) total program size
#            (same as VmSize in /proc/[pid]/status)
# resident   (2) resident set size
#            (same as VmRSS in /proc/[pid]/status)
# share      (3) shared pages (i.e., backed by a file)
# text       (4) text (code)
# lib        (5) library (unused in Linux 2.6)
# data       (6) data + stack
# dt         (7) dirty pages (unused in Linux 2.6)

# 上面的几个结果，我们重点关注第二项resident即可
```

[`statm`](https://man7.org/linux/man-pages/man5/proc_pid_statm.5.html) 里的 resident 是进程级的近似值，用来观察趋势还不错。即便是单线程，也很难仅凭它断言某行代码分配了多少内存。

我们的程序又是多线程的，单步时看到的变化还可能来自其他线程。可以用 [GDB 的调度锁定](https://sourceware.org/gdb/current/onlinedocs/gdb.html/All_002dStop-Mode.html)缩小排查范围。

```bash
show scheduler-locking
set scheduler-locking step
# step 在单步时锁定其他线程，继续运行时解除
# on 只允许当前线程运行
# off 解除锁定
```

但是这个方案并不完美，我们面对的这个多线程程序涉及到多个队列，如果锁死了其他线程，某些前置的任务没有放进队列，当前调试的线程也会卡住不动。总之，需要来回切换，非常折磨耐心，在一番折腾之后总算是定位到了问题所在，问题还是出在和STL相关的地方，`std::unordered_map`里面存储的任务状态未被释放引起的。

更多`gdb`调试的tips可以参考下面这个文章

- https://coolshell.cn/articles/3643.html

## 0x02 更进一步？

当然，如果我们仅仅满足于解决几个小问题是远远不够的，我们希望的是掌握一套方法论，在面对同样甚至更复杂问题时能够有条理和步骤的各个击破。现在问题来了，`valgrind`的`massif`工具是自己决定在程序的哪个阶段做snapshot，这个粒度是非常粗线条的。而单独使用`gdb`的话又不能充分利用`valgrind`的优势，只能单步慢慢分析，还要面对多线程的难题，效率低下。有没有一种方法，能够像外科手术一样精确，比如执行到某行代码时停住，然后用`valgrind`做snapshot，并用于后续对比分析？

这个时候如果仔细阅读一下`valgrind`的说明文档，就会发现这个工具的强大远远超出你的想像。`valgrind`集成了一个`vgdb`工具，能够很好的和`gdb`配合起来，在调试程序的过程中，利用`gdb`步进到需要snapshot的位置，利用内置的命令即可snapshot，具体操作方式如下所示：

```bash
# 基本命令和刚才类似，使用vgdb需要加入--vgdb=yes和--vgdb-error=0选项
valgrind --tool=massif --pages-as-heap=yes --threshold=0.0 --time-unit=ms --vgdb=yes --vgdb-error=0 --massif-out-file=memory_footprint ./batched-wav-nnet3-cuda config.yaml
# 执行以上命令后，会启动vgdb，同时出现一行提示信息，类似
# target remote | /path/to/your/vgdb --pid=xxxxx
# 这个命令等下需要用到

# 启动另一个shell，执行
gdb ./batched-wav-nnet3-cuda
# 然后再执行刚才的命令
target remote | /path/to/your/vgdb --pid=xxxxx
# 然后就可以像调试正常程序一样下断点、步进、步过等等
# ……

# 当我们到达需要做snapshot的位置时
# 在gdb的shell里面输入
monitor detailed_snapshot [file_name]
# 就可以将当前状态下的内存快照保存下来
```

当我们有了几个需要重点关注的状态的内存`snapshot`以后，即可通过`diff`命令找出发生变化的地方，再进行具体的分析。

有了这样一套强大的分析工具和流程，我觉得在面对大多数内存泄漏问题时，只要有足够的耐心， 一定能够准确定位到有问题的代码部分~

如果觉得本文对您有帮助，欢迎打赏我一杯咖啡钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)


## 参考资料
- https://stackoverflow.com/questions/10943907/linux-allocator-does-not-release-small-chunks-of-memory
- https://www.cnblogs.com/lookof/archive/2013/03/26/2981768.html
- https://coolshell.cn/articles/3643.html
