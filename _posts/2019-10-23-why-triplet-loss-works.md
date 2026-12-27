---
author: 宾狗
date: 2019-10-23 12:09+08:00
layout: post
title: "为什么triplet loss有效？"
description: "从三角不等式推导三元组损失的上界，看看度量学习与分类器的联系。"
illustration: network
math: true
discussion: 4
categories:
- 学术
tags:
- 深度学习
- triplet loss
---

* content
{:toc}

<!--end-toc-->


##  0x00 triplet loss简介

深度学习领域有一块非常重要的方向称之为metric learning，其中一个具有代表性的方法就是triplet loss，triplet loss的基本思想很清晰，就是让同一类别样本的feature embedding尽可能靠近，而不同类别样本的feature embedding尽可能远离，其中样本的feature embedding是通过同一个深度神经网络抽取得到的。






在triplet loss中，我们会选取一个三元组，首先从训练集中选取一个样本作为Anchor，然后再随机选取一个与Anchor属于同一类别的样本作为Positive，最后再从其他类别随机选取一个作为Negative，这里将样本的feature embedding记为$$x$$，那么一个基本的三元组triplet loss如下：

$$
\begin{aligned}
d_p&=\|x_a-x_p\|,\quad d_n=\|x_a-x_n\| \\
l_{\rm tri}&=\max(d_p-d_n+\alpha,0)
\end{aligned}
$$

当 Negative 到 Anchor 的距离比 Positive 到 Anchor 的距离至少大 $$\alpha$$ 时，这一项损失就为 0。增大 $$\alpha$$ 会让约束更难满足，最终效果还和特征尺度、采样等因素有关。这里用的是欧氏距离，[FaceNet](https://arxiv.org/abs/1503.03832) 中用的则是欧氏距离的平方。

![锚点周围不同难度的负样本](https://github.com/user-attachments/assets/c4001f2d-992a-4720-a18c-72a7e8c71c9f)

在triplet loss基础上，又衍生出了其他许多改进和变体，例如一个比较有效的方法叫hard mining，在三元组选择过程中加入一些特定的策略，尽量选择一些距离Anchor较远的Positive和距离Anchor较近的Negative（也就是最不像的同类样本、最像的不同类样本）……此类方法还有许多，就不一一列举了。

然而triplet loss虽然有效，但是其常为人诟病的缺点也很明显：训练过程不稳定，收敛慢，需要极大的耐心去调参……所以在很多情况下，我们不会单独使用triplet loss，而是将其与softmax loss等方法相结合使用，以稳定训练过程。

我想弄清的是另一个问题。三元组的构造已经用到了同类、异类这些监督信息，但式子里没有分类器的权重，它怎么会和 softmax 有关系呢？读到[这篇讨论三元组损失上界的论文](https://arxiv.org/abs/1904.08720)后，我试着把两种方法放到一起看。

## 0x01 一点点理论分析

先约定训练集有 $$N$$ 个样本，类别标签为 $$y_i$$。用 $$S$$ 表示同类别的有序样本对集合，再取 $$i$$、$$j$$ 为两个不同的同类样本，$$k$$ 为异类样本。

> **2026 年校订**　论文接下来研究的是带符号的距离差。式 (2) 同时省略了间隔和 $$\max(\cdot,0)$$ 的截断，所以有些项可以为负。下面的总和上界只针对这个简化目标。要对开头的损失逐项取上界，可把式 (5) 代回 $$\max(l_d+\alpha,0)$$，再求和，此时就不能直接套用式 (6) 了。

$$L_t(T,S)=\sum_{\substack{(i,j)\in S,\ i\ne j\\(i,k)\notin S}}l_t(x_i,x_j,x_k) \tag{1}$$

$$l_t(x_i,x_j,x_k)=\Vert x_i-x_j \Vert - \Vert x_i - x_k \Vert \tag{2}$$

为每个类别引入一个辅助向量 $$c_m\in\mathbb{R}^D$$，其中 $$m=1,\ldots,C$$。下文把它叫作类中心，暂时不要求它等于该类样本的均值。

有了这些辅助点，就可以利用三角不等式和反三角不等式。这里要用距离本身，直接换成平方距离时，第一步就不一定成立了。

$$\Vert x_i-x_j \Vert \leq \Vert x_i-c_{y_i} \Vert + \Vert x_j-c_{y_i} \Vert \tag{3}$$

$$\Vert x_i - x_k \Vert \geq \Vert x_i-c_{y_k} \Vert - \Vert x_k-c_{y_k} \Vert \tag{4}$$

根据上面几个式子，我们可以写出$$l_t(x_i,x_j,x_k)$$的一个上界$$l_d(x_i,x_j,x_k)$$，如下

$$
\begin{aligned}
&l_d(x_i,x_j,x_k) \\
&=\|x_i-c_{y_i}\|-\|x_i-c_{y_k}\| \\
&\quad +\|x_j-c_{y_i}\|+\|x_k-c_{y_k}\|
\end{aligned} \tag{5}
$$

每类都有 $$n=N/C$$ 个样本时，先选 Anchor 有 $$N$$ 种选法，再选 Positive 有 $$n-1$$ 种，最后选 Negative 有 $$N-n$$ 种，合起来是 $$H=N(n-1)(N-n)$$ 个三元组。把式 (5) 对它们求和，每个样本到自己类中心的距离在三个位置都出现，按出现次数合并同类项，得到

$$
\begin{aligned}
&L_d(T,S)=G\sum_{i=1}^N \|x_i-c_{y_i}\| \\
&\quad -\frac{G}{3(C-1)}\sum_{i=1}^N\sum_{\substack{m=1\\m\ne y_i}}^C\|x_i-c_m\|
\end{aligned} \tag{6}
$$

其中 $$G=3(C-1)(n-1)n$$。这个上界让我们看到了缩小类内距离、拉大类间距离的两个方向。不过，降低上界不保证每一步都能降低原目标。

那上界和原目标能差多少呢？

论文的引理 3.1 给出了一种估计。

假定$$\Vert x_i-c_{y_i}\Vert \leq \epsilon/2, \epsilon\geq0,1\leq i \leq N$$，令$$k_{min}=\min_{1\leq m,n\leq C,m\neq n}\Vert c_m-c_n \Vert$$，$$k_{max}=\max_{1\leq m,n\leq C,m\neq n} \Vert c_m-c_n\Vert$$，则有$$0\leq L_d(T,S)-L_t(T,S) \leq H(k_{max}-k_{min}+3\epsilon)$$，其中$$H=(\frac{N}{C}-1)N(N-\frac{N}{C})$$为所有可能的三元组个数

这里的 $$\epsilon$$ 是类内直径的一个上界。每个样本距自己的中心不超过 $$\epsilon/2$$，由三角不等式可知，同类任意两个样本的距离就不超过 $$\epsilon$$。当类内样本足够集中、各中心之间的距离也相近时，引理给出的每个三元组的平均误差上界就会较小。

那么分析到这里我们可以先暂停一下，回忆一下人脸领域当中经常使用的`ArcFace`、`CosFace`或者`SphereFace`等系列方法。那么这些方法通常会对softmax输出进行一些调整，以达到缩小类内间距，增大类间间距的目的。

![Softmax 与三种人脸损失的决策区域](https://github.com/user-attachments/assets/75c84236-1fa8-467f-849c-e8d0afd750f8)

设最后一层分类器中类别 $$j$$ 的权重向量是 $$W_j$$，偏置为 $$b_j$$，令 $$z_{ji}=W_j^\top x_i+b_j$$。给定样本 $$i$$，我们希望真实类别的分数高于竞争类别的分数。把交叉熵写出来看看。

$$
\begin{aligned}
L_i&=-\log\left(\frac{e^{z_{y_i i}}}{\sum_{j=1}^C e^{z_{ji}}}\right), \\
z_{ji}&=\|W_j\|\,\|x_i\|\cos\theta_{ji}+b_j
\end{aligned} \tag{7}
$$

如果把特征和权重都做单位归一化，再去掉偏置，分数就只取决于夹角了。实践中常会再乘一个正的缩放系数。为了让真实类别占优势，还可以在目标类别的分数上加一道间隔约束。这也是几种改进版 softmax 的出发点。

这里的 $$W_c$$ 可以看作学到的类别方向。它由分类目标更新，未必就是该类样本的算术平均。式 (6) 里的中心则可以预先指定。

两个单位向量满足 $$\Vert u-v\Vert_2^2=2(1-\cos\theta)$$。所以按欧氏距离和余弦距离排序会得到相同的次序，成正比的是**平方**欧氏距离和余弦距离。式 (6) 和式 (7) 都会比较样本与不同类别的相对位置，具体的损失和梯度依然有区别。

论文里还讨论了 one-hot 和 K-means 两种中心设置方法。类别数不超过特征维度时，可以为各类分配不同的单位坐标向量，它们两两等距。K-means 得到的中心通常没有这个保证。至于固定中心以后，重新训练能不能保持新旧特征兼容，甚至方便以后加类别，我觉得值得做个实验。

## 0x02 为什么采样对 triplet loss 很重要
{: id="0x02-从直观上说明为什么triplet-loss不稳定"}

一个三元组只有两个类别，一个 batch 却可以有很多个类别。比方说，一批取 8 个人，每人 4 张照片。对每个 Anchor，都有 3 个同类和 28 个异类样本可以配对。哪些组合会真的贡献梯度呢？开头的损失一旦满足间隔，梯度就为零。如果随机抽到的三元组大多已经很容易，训练就很难继续推进。

相比之下，完整 softmax 的分母会比较所有类别的分数，式 (6) 也用到了所有类别的中心。我们当年做行人重识别时，试过把分类损失和 triplet loss 一起用，后来在自己的数据上选择了改进版 softmax。换一批数据、换一种挖掘难例的方法，结论可能就不同了。

本文就是对triplet loss的一个小总结，及其与softmax等等之间的一些关联分析。如果我近期有时间做进一步的实验的话，再发出来供大家参考。最后还是要吹一波PyTorch，当初我们费了老大劲才写出来的triplet loss，现在PyTorch已经集成进去了[TripletMarginLoss](https://docs.pytorch.org/docs/stable/generated/torch.nn.TripletMarginLoss.html)，又可以开心的当调包侠了呢~

如果觉得本文对您有帮助，欢迎打赏我一杯咖啡钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)

## 参考文献

- [A Theoretically Sound Upper Bound on the Triplet Loss for Improving the Efficiency of Deep Distance Metric Learning](https://arxiv.org/pdf/1904.08720.pdf)
- [Additive Margin Softmax for Face Verification](https://arxiv.org/abs/1801.05599)
- [AdaptiveFace 中的分类间隔](https://openaccess.thecvf.com/content_CVPR_2019/papers/Liu_AdaptiveFace_Adaptive_Margin_and_Sampling_for_Face_Recognition_CVPR_2019_paper.pdf)

下图用两个正交的类别方向，示意零间隔、固定间隔和按类调整间隔时的训练边界。图中只画两方向之间的扇区。

![归一化分类器的角度与间隔边界](https://github.com/user-attachments/assets/2889a17c-1409-4c27-a098-91b499d44cbc)