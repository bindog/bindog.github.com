---
author: 宾狗
date: 2020-04-12 13:12+08:00
layout: post
title: "混合精度训练与模型并行适配"
description: "接入混合精度训练后，模型为什么不收敛？沿着反向传播找回漏掉的缩放因子。"
illustration: chip
discussion: 2
categories:
- 工程
tags:
- 深度学习
- 混合精度
- 模型并行
---

* content
{:toc}

<!--end-toc-->

## 背景

混合精度训练出现了有好几年的时间了，由于前东家的卡是老古董的GTX 1080 Ti，不支持FP16，一直没有时间真正用起来。刚好最近有朋友反馈混合精度训练在之前的[模型并行](https://github.com/bindog/pytorch-model-parallel)上有点问题，所以跟进研究了一下




当然，本文不仅是修复了一些小问题，同时也分析了混合精度训练中所使用的一些技巧原理

## 混合精度训练

当时我们的训练框架是 PyTorch，混合精度用的是 NVIDIA 的 [Apex](https://github.com/NVIDIA/apex)。下面记录这个版本的改造过程。

> **2026 年校订**　新项目可以直接用 [PyTorch AMP](https://docs.pytorch.org/docs/stable/amp.html)。CUDA 上以 FP16 训练时，常用 `torch.amp.autocast("cuda")` 包住前向和损失计算，在这个上下文外调用 `scaler.scale(loss).backward()`、`scaler.step(optimizer)` 和 `scaler.update()`。这里的 `scaler` 是 `torch.amp.GradScaler("cuda")` 的实例。下文的 `amp.initialize` 等是 Apex 的旧接口。

刚才提到混合精度训练中的trick，这篇[论文](https://arxiv.org/pdf/1710.03740.pdf)是必读文献，里面囊括了几个非常重要的trick：FP32 master  copy of weights和loss scaling等

其实本质都是一样的：因为半精度的数值表示范围比单精度要小很多，所以需要从各个方面来减小累积误差(FP32 master copy of weights)，充分利用FP16的表示范围(loss scaling)，必要时使用FP32来进行计算(尤其是一些极其容易溢出计算如exp)

- FP32 master copy of weights，这个方法起因是大数加小数会引起的误差，我们知道浮点数在计算机中的表示是指数和尾数的形式，在计算过程中包含对阶、尾数运算、规格化、舍入处理、溢出判断几个步骤，而在对阶过程中，若两数相差较大，很容易产生误差。FP32的表示范围较宽，而FP16表示范围较小，因此有一些在FP32表示范围下不会出现问题的加减运算，在FP16下就会出现误差，由此诞生了这样一个方法：即在前向传播和反向传播过程中，使用的均为FP16，而在`optimizer.step()`这一步中，将梯度转换为FP32，并与FP32 master copy of weight做运算更新权重，下一次前向计算时，再从FP32 master copy of weight中取值转换为FP16计算，重复上述过程。图示如下：

  ![混合精度训练中的 FP32 主权重](https://github.com/user-attachments/assets/a3f2ee58-0b0d-4ea2-a20f-83b16bea9bd6)

- loss scaling，这个方法是通过统计得出来的，据论文作者观察，大量梯度的值集中在如下的这个区间内，几乎浪费了FP16一半以上的表示范围，同时有大量值出现了下溢的情况，直接变为0。

  ![FP16 梯度下溢的分布示例](https://github.com/user-attachments/assets/ae488671-9a0a-4c25-9c42-3a259be1bb29)

  所以有必要人为的对梯度进行放大，充分利用FP16的表示空间，这正是loss scaling的目的，对最终的loss乘以一定的scale(可设置为一个常数，可根据实际情况统计得出，也可动态调整)，根据链式求导法则，我们实际上对计算链路中所有的梯度均做了放大。接下的步骤就是与第一个方法相结合，将scale后的FP16梯度复制成FP32再做unscale，最后与FP32 master copy of weights累加即可。整个过程如下所示：

  ![损失缩放与反向传播](https://github.com/user-attachments/assets/258954f8-9b91-4cc7-bb0b-1d9b435de4bf)

上述内容是对于底层实现原理层面的解释，在使用上apex封装的非常傻瓜了，使用样例如下所示：

```python
# Initialization
opt_level = 'O1'
model, optimizer = amp.initialize(model, optimizer, opt_level=opt_level)

# Train your model
...
with amp.scale_loss(loss, optimizer) as scaled_loss:
    scaled_loss.backward()
...
```

正常情况下，如果定义的模型没有引入一些第三方外部模块，都是常见的一些网络的话，那么使用起来是没有什么问题的。但如果使用了一些外部模块(CUDA实现的一些新算子等)不支持FP16，那么我们需要对相应的函数做一些标记注册`@amp.float_function`，典型的例子如这个DCN[实现](https://github.com/lbin/DCNv2/blob/master/dcn_v2.py)

至此，基本的混合精度训练就介绍完了，下面聊聊在改造模型并行程序适配混合精度训练中遇到的一些问题。

## 模型并行改造

对之前模型并行不熟悉的同学可参考这篇文章：[如何支撑上亿类别的人脸训练？——显存均衡的模型并行(PyTorch实现)](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)

改造过程主要涉及三部分，一是为了适配当时 PyTorch 推荐的`@staticmethod`形式的`torch.autograd.Function`，所以需要对之前所写的`ModelParallelCrossEntropy`进行重写，二是由于`ModelParallelCrossEntropy`所处的位置非常尴尬，它不属于深度学习网络的一部分，也不包括任何参数，是最后计算loss的模块，因此有些操作不能靠apex自动完成，需要手动加上；三是一个细节优化，在原来的实现中，`one-hot label`也是一个显存消耗大户，尤其是label数量到达百万级别后，这里我们使用`sparse tensor`对其进行优化。

### 重写@staticmethod

pytorch官方文档中有专门的一篇[教程](https://docs.pytorch.org/docs/stable/notes/extending.html)说明如何自定义一个新的`Function`，注意和原来实现的主要区别在于：

- 没有了初始化函数\__init__
- forward和backward函数均为`@staticmethod`
- forward和backward函数中原来的`self`由`ctx`替代，功能类似

像显卡数量、是否计算 loss 这些控制参数，可以通过 `apply` 传给 `forward`。[自定义 Function](https://docs.pytorch.org/docs/stable/notes/extending.html) 也可以接收布尔值等非张量参数。在 `backward` 的返回值中，这些不可求导的输入对应 `None`。

### backward中的问题修复

文章开始说的模型并行的问题主要是由于scale_loss引起的（如果不使用scale_loss是可以正常收敛的，但是最终效果会差一些），根据前面的原理讲解我们知道：scale_loss是通过链式求导法则将最后乘在loss上的scale反向传播到整个网络中的梯度中去的，而我之前那个版本实现的backward是有问题的，假定了loss是整个计算图的最后一个操作，并未考虑到scale这种情况，导致整个网络中的梯度并没有被放大，训练也就无法进行下去（非常羞愧……）；解决过程并不复杂，核心在于理解backward的机制和参数含义，在之前的那篇文章中提到过，**forward的返回值要与backward的参数一一对应，forward的参数要与backward的返回值一一对应**，如下图所示：

![自定义运算的前向和反向数据流](https://github.com/user-attachments/assets/b345f1ab-e473-4222-9791-ccfe74c3d826)

那么在`ModelParallelCrossEntropy`这个`Function`中，我们之前忽略掉的backward的输入参数loss_grad到底是什么？结合前面的描述和配图，仔细思考一下就清楚了：forward时最终输出的是loss，而在混合精度训练情况下后面还有一步，即`scaled_loss=loss*scale`，那么backward时，`loss_grad=d(scaled_loss)/d(loss)=scale`；所以在计算完梯度后，根据链式求导法则，我们需要把原梯度乘上scale才能保证结果的正确性，修复了这里在混合精度下即可正常收敛了。

这里再提一句，backward本身支持一个grad_tensors参数，相当于人为的传进去一个梯度，在某些特殊的情况下是有用的，例如forward输出的值为一个向量Tensor，更多细节可参考这篇知乎[专栏](https://zhuanlan.zhihu.com/p/83172023)

### 使用sparse tensor

原先在生成one-hot label tensors时，参考的是pytorch官方论坛上的一个实现，当时并未多想，实际情况若label数量到达百万级别，one-hot label也是一个显存消耗大户，因此考虑使用sparse tensor对其进行改造。然而由于`torch.sparse`仍然不成熟，许多操作如`scatter`并不支持，所以需要我们手工的去做分片操作，这就纯属体力活了不用细讲了，直接看代码即可

## 总结

原来的 `apex_debug` 分支链接已经失效。这里保留[项目仓库](https://github.com/bindog/pytorch-model-parallel)，仓库当前版本可能与本文示例有出入。


如果觉得本文对您有帮助，欢迎打赏我一杯奶茶钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)

## 参考文献

- [半精度浮点数详解](https://blog.csdn.net/Miracle_cx/article/details/89463503)
- [[PDf]混合精度神经网络训练：理论与实践](http://on-demand.gputechconf.com/gtc-cn/2018/pdf/CH8302.pdf)
- [Pytorch autograd backward详解](https://zhuanlan.zhihu.com/p/83172023)
- [Mixed Precision Training](https://arxiv.org/abs/1710.03740)
