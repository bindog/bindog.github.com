---
author: 宾狗
date: 2016-06-04 10:51+08:00
layout: post
title: "从SNE到t-SNE再到LargeVis"
description: "从高维空间里的近邻关系开始，推导三种降维方法，看手写数字怎样在平面上聚成簇。"
illustration: network
math: true
categories:
- 学术
tags:
- 机器学习
- 可视化
---

* content
{:toc}

<!--end-toc-->

## 0x00 前言

本文谢绝转载，如有需要请联系bindog###outlook.com，###换成@

数据可视化是大数据领域非常倚重的一项技术，但由于业内浮躁的大环境影响，这项技术的地位渐渐有些尴尬。尤其是在诸如态势感知、威胁情报等应用中，简陋的可视化效果太丑，过于华丽的可视化效果只能忽悠忽悠外行，而给内行的感觉就是刻意为之、华而不实。

曾几何时，可视化技术不过是一种数据分析的手段罢了。惭愧的说就是我们的算法还不够智能，必须依靠人类的智慧介入分析。所以，需要通过可视化技术把高维空间中的数据以二维或三维的形式展示给我们这样的低维生物看，展示的效果如何也就直接决定着我们分析的难度。





抛开浮躁的大环境，在数据可视化领域还是有人踏踏实实做研究的，比如深度学习大牛Hinton(SNE)、Maaten(t-SNE)还有[唐建大神](http://research.microsoft.com/en-us/people/jiatang/)(LargeVis，新鲜出炉，*WWW'16*最佳论文提名)，下面言归正传，我们从简单的基础知识开始。

## 0x01 预备知识

说实在的，想要彻底搞清楚这些算法的原理并不轻松，需要长时间关注和积累。这里我把所需要知识和资料简要列出，供大家有针对性的了解。

### 降维

降维顾名思义就是把数据或特征的维数降低，一般分为线性降维和非线性降维，比较典型的如下：

- 线性降维：PCA(Principal Components Analysis)、LDA(Linear Discriminant Analysis)、MDS(Classical Multidimensional Scaling)

- 非线性降维：Isomap(Isometric Mapping)、LLE(Locally Linear Embedding)、LE(Laplacian Eigenmaps)
大家可能对线性降维中的一些方法比较熟悉了，但是对非线性降维并不了解，非线性降维中用到的方法大多属于流形学习方法。

### 流形学习

流形学习(Manifold Learning)听名字就觉得非常深奥，涉及微分流形和黎曼几何等数学知识。当然，想要了解流形学习并不需要我们一行一行的去推导公式，通过简单的例子也能够有一个直观的认识。关于流形学习的科普文章首推pluskid写的[《浅谈流形学习》](http://blog.pluskid.org/?p=533)，里面有很多通俗易懂的例子和解释。

简单来说，地球表面就是一个典型的流形，在流形上计算距离与欧氏空间有所区别。例如，计算南极与北极点之间的距离不是从地心穿一个洞计算直线距离，而是沿着地球表面寻找一条最短路径，这样的一条路径称为**测地线**。如下面所示的三幅图

![流形上的测地线与邻接图最短路径](https://github.com/user-attachments/assets/9860cbbb-bbe7-4ec0-bae2-4c93fd449b5f)

左图中，红色虚线是两点间的直线，蓝色实线是沿流形的测地线。中图用灰色线条连出近邻图，红色实线是图上的一条最短路径。右图沿弧长展开，方便比较。图上的距离只是近似，采样稀疏或邻居取得太多，还可能抄到一条横穿空隙的近路。

在实际应用中，真实测地距离较难获得，一般可以通过构造kNN图，在kNN图中寻找最短路径距离作为真实测地线距离的近似。

### t分布

大家在概率与统计课程中都接触过$$t$$分布的概念，从正态总体中抽取容量为$$N$$的随机样本，若该正态总体的均值为$$\mu$$，方差为$${\sigma}^2$$。随机样本均值为$$\bar{x}$$，方差为$$s^2=\frac{1}{N-1}\sum_{i=1}^{N}(x_i-\bar{x})^2$$，随机变量$$t$$可表示为：

$$t=\frac{\bar{x}-\mu}{s/\sqrt{N}}$$

此时 $$t$$ 服从自由度为 $$N-1$$ 的 Student $$t$$ 分布。

下图展示了不同自由度下的$$t$$分布形状与正态分布对比，其中自由度为1的$$t$$分布也称为柯西分布。自由度越大，$$t$$分布的形状越接近正态分布。

![正态分布和不同自由度的 t 分布](https://github.com/user-attachments/assets/bcfde6bc-d82d-4801-9f14-79be3e69867f)

同标准正态分布比起来，有限自由度的 $$t$$ 分布有更厚的尾部。离中心很远时，密度衰减得慢一些。记住这一点，后面 t-SNE 会用到。

### kNN图

kNN图(k-Nearest Neighbour Graph)实际上是在经典的kNN(k-Nearest Neighbor)算法上增加了一步构图过程。假设空间中有$$n$$个节点，对节点$$v_i$$，通过某种距离度量方式（欧氏距离、编辑距离）找出距离它最近的$$k$$个邻居$${v_1,v_2,\cdots,v_k}$$，然后分别将$$v_i$$与这$$k$$个邻居连接起来，形成$$k$$条有向边。对空间中所有顶点均按此方式进行，最后就得到了kNN图。

当然，为方便起见，在许多场景中我们往往将kNN图中的有向边视为无向边处理。如下图是一个二维空间中以欧氏距离为度量的kNN图。

![每个点连接最近的两个邻居](https://github.com/user-attachments/assets/30a21cc2-4cf5-4459-b5a1-782d99976c06)

kNN图的一种用途上文已经提到过：在计算流形上的测地线距离时，可以构造基于欧氏距离的kNN图得到一个近似。原因很简单，我们可以把一个流形在很小的局部邻域上近似看成欧氏的，也就是局部线性的。这一点很好理解，比如我们所处的地球表面就是一个流形，在范围较小的日常生活中依然可以使用欧氏几何。但是在航海、航空等范围较大的实际问题中，再使用欧氏几何就不合适了，使用黎曼几何更加精确。

kNN图还可用于异常点检测。在大量高维数据点中，一般正常的数据点会聚集为一个个簇，而异常数据点与正常数据点簇的距离较远。通过构建kNN图，可以快速找出这样的异常点。

### k-d树与随机投影树

刚才说到kNN图在寻找流形的过程中非常有用，那么如何来构建一个kNN图呢？常见的方法一般有三类：第一类是空间分割树(space-partitioning trees)算法，第二类是局部敏感哈希(locality sensitive hashing)算法，第三类是邻居搜索(neighbor exploring techniques)算法。其中k-d树和随机投影树均属于第一类算法。

很多同学可能不太熟悉随机投影树(Random Projection Tree)，但一般都听说过k-d树。k-d树是一种分割k维数据空间的数据结构，本质上是一棵二叉树。主要用于多维空间关键数据的搜索，如范围搜索、最近邻搜索等。那么如何使用k-d树搜索k近邻，进而构建kNN图呢？我们以二维空间为例进行说明，如下图所示：

![k-d 树沿坐标轴划分空间](https://github.com/user-attachments/assets/1d65821f-f45b-4d99-a64e-d0d54ae799d6)

上图是一个二维空间的k-d树，构建k-d树是一个递归的过程，根节点对应区域内所有点，将空间按某一维划分为左子树和右子树之后，重复根结点的分割过程即可得到下一级子节点，直到k-d树中所有叶子节点对应的点个数小于某个阈值。

有了k-d树之后，我们寻找k近邻就不用挨个计算某个点与其他所有点之间的距离了。例如寻找下图中红点的k近邻，只需要搜索当前子空间，同时不断回溯搜索父节点的其他子空间，即可找到k近邻点。

![在 k-d 树中查找近邻](https://github.com/user-attachments/assets/1e00e0ba-9523-4fa3-918b-dbdc37a5f028)

当然，搜索过程还有一些缩小搜索范围的方法，例如画圆判断是否与父节点的分割超平面相交等等，这里就不展开讨论了。

k-d 树一般沿坐标轴切分空间。到了高维空间，即使树很平衡，搜索时也可能要回溯许多分支，剪枝效果大打折扣。换个方向切会怎样呢？

![随机投影切分空间](https://github.com/user-attachments/assets/77df6a99-6c79-43ee-a1ed-2b982e5f4dfc)

随机投影树可以沿随机选出的方向投影，再按投影值划分。数据若集中在低维流形附近，这样做可能充分利用内在的低维结构。实际的树深和查询成本还取决于样本量、切分方法与停止条件。

那么如何使用随机投影树寻找k近邻呢？当然可以采用和k-d树类似回溯搜索方法。但是当我们对k近邻的精确度要求不高时，可以采用一个更加简单巧妙的方式，充分利用随机投影树的特性。简单来说，我们可以并行的构建多个随机投影树，由于划分的单位向量都是随机产生的，因此每棵随机投影树对当前空间的划分都是不相同的，如下图所示

![随机投影树的近邻候选集](https://github.com/user-attachments/assets/61843c66-7a37-4c66-a813-b51183227ee9)

例如要找红点的 $$k$$ 个近邻，可以收集它在各棵树上所在叶子里的点，合并去重后再按真实距离选出最近的 $$k$$ 个。这样得到的是近似结果。真正的邻居如果每次都被分到了隔壁，就可能漏掉。

### LINE

LINE，即Large-scale Information Network Embedding，是唐建大神2015年的一项工作(*www'15*)。内容依旧很好很强大，而且代码是开源的。

一句话概括，LINE是“Embed Everything”思想在网络表示中的发扬光大。自从Mikolov开源word2vec以来，词向量(word embedding)的概念在NLP界可谓是火得一塌糊涂，embedding的概念更是快速渗透到其他各研究领域。entity embedding、relation embedding...等如雨后春笋般涌现，让人忍不住想问一句，什么都能拿来做 embedding 吗？（原来的推文截图已经遗失，下面按大意重画了一张图。）

![词语、实体与关系都可以做向量嵌入的示意图](https://github.com/user-attachments/assets/6f4b62b3-0f86-41c3-af35-3beec95cf7de)

当然，这里完全没有贬低LINE的意思，事实上LINE的工作是非常出色的，主要有两大突出贡献：一是能够适应各种类型(无向边或有向边、带权值不带权值的)的大规模(百万级节点、十亿级边)网络，而且能够很好的捕获网络中的一阶和二阶相似性；二是提出了非常给力的**边采样算法**(edge-sampling algorithm)，大幅降低了LINE的时间复杂度，使用边采样算法后时间复杂度与网络中边的数量呈线性关系。LargeVis的高效也得益于LINE及其边采样算法。

其中一阶相似性指的是网络中两个节点之间的点对相似性，具体为节点之间边的权重(如果点对不存在边，则其一阶相似性为0)；二阶相似性指的是若节点间共享相似的邻居节点，那么两者就趋于相似。比如下图展示的这种情况，边的权值大小用粗细表示：

![一阶与二阶相似度](https://github.com/user-attachments/assets/9bdc1eca-34da-4425-984c-0968fce7895a)

其中节点8与节点9之间的一阶相似性为较高，因为其直接连接边的权值较高。节点1与节点7有着绝大多数相同的邻居，因此两者的二阶相似性非常高。

边采样算法的思路来源于Mikolov在word2vec中使用的**负采样**优化技术。既提高了训练的效率，也解决了网络表示中带权值边在训练过程中造成的梯度剧增问题，具体的边采样算法在下文涉及的地方进行介绍。

### 负采样

了解word2vec的同学一定对负采样(Negative sampling)不陌生，Mikolov在word2vec中集成了CBOW和Skip-gram两种词向量模型，在训练过程中使用到了多项优化技术，负采样正是其中一种优化技术。我们以Skip-gram模型为例进行说明，Skip-gram模型的思路是从目标词预测上下文，用一个上下文窗口限定文本范围，如下图所示：

![Skip-gram 用中心词预测上下文](https://github.com/user-attachments/assets/0935325e-89c5-40d6-a6ad-6f9070cfefd5)

以“微小”为中心词，窗口里有“做了”“一点”“的”“贡献”四个上下文词。Skip-gram 把它们分别和中心词配成四对正样本。原始 softmax 模型要提高这些词对的对数似然。对一个中心词 $$w$$ 和上下文窗口 $$C$$ 而言，要最大化的是

$$\sum_{c\in C}\log p(c\mid w).$$

把各项概率直接相加，得不到整个窗口的联合概率。用负采样训练时，我们把问题换成了区分语料里出现的词对和从噪声分布中抽到的词对。

每个正样本只配少量负样本。要是从词表里均匀地抽，每个生僻词就和高频词一样容易被抽到。word2vec 用了**带权采样**，让常见词更容易被抽到，同时稍微压低最高频词的权重。

下面用四个词演示怎样按权重采样。

![按权重分配采样区间](https://github.com/user-attachments/assets/fe0f8192-0b65-45ba-bfea-f34b3fbbb93e)

把总长为 1 的线段按权重分成四段。从 0 到 1 均匀随机取一个数，看它落在哪一段，就选中对应的词。比如图中的 0.34 落在第二段。

对一个正样本 $$(w,c)$$，负采样训练要最大化

$$
\begin{aligned}
&\log\sigma(u_c^\top v_w) \\
&\quad +\sum_{i=1}^k\mathbb E_{z_i\sim P_n}\big[\log\sigma(-u_{z_i}^\top v_w)\big].
\end{aligned}
$$

其中 $$v_w$$ 是中心词向量，$$u_c$$ 是上下文向量，$$\sigma$$ 是 sigmoid 函数，$$k$$ 是负样本数。噪声词 $$z_i$$ 从 $$P_n$$ 抽取，不必先枚举窗口外的每个词。[Mikolov 等人](https://papers.nips.cc/paper/2013/file/9aa42b31882ec039965f3c4923ce901b-Paper.pdf) 采用 $$P_n(z)\propto f_z^{0.75}$$，其中 $$f_z$$ 是词频。这个指数是实验中选取的。

word2vec里面还有许多有意思的细节，感兴趣的同学可以去看看peghoty写的《[word2vec中的数学原理](http://blog.csdn.net/itplus/article/details/37998797)》

## 0x02 从SNE说起

了解完预备知识后，我们可以从SNE开始本趟可视化算法之旅了。SNE即stochastic neighbor embedding，是Geoffrey Hinton 和 Sam Roweis 在 2002 年提出的一个算法，出发点很简单：在高维空间相似的数据点，映射到低维空间距离也是相似的。常规的做法是用欧氏距离表示这种相似性，而SNE把这种距离关系转换为一种条件概率来表示相似性。什么意思呢？考虑高维空间中的两个数据点$$x_i$$和$$x_j$$，$$x_i$$以条件概率$$p_{j\mid i}$$选择$$x_j$$作为它的邻近点。考虑以$$x_i$$为中心点的高斯分布，若$$x_j$$越靠近$$x_i$$，则$$p_{j\mid i}$$越大。反之，若两者相距较远，则$$p_{j\mid i}$$极小。因此，我们可以这样定义$$p_{j\mid i}$$：

$$p_{j|i}=\frac{\exp (-\left \| x_i-x_j \right \|^2/2 \sigma_{i}^2)}{\sum_{k \neq i}\exp (-\left \| x_i-x_k \right \|^2/2 \sigma_{i}^2)}$$

其中 $$\sigma_i$$ 是以 $$x_i$$ 为中心的高斯核的标准差，方差为 $$\sigma_i^2$$。我们只关心不同点之间的相似度，设 $$p_{i\mid i}=0$$。

将 $$x_i,x_j$$ 映射到低维空间里的 $$y_i,y_j$$。SNE 在低维也使用高斯核，把每个方向的标准差固定为 $$1/\sqrt{2}$$，即方差为 $$1/2$$。设 $$q_{i\mid i}=0$$，当 $$j\ne i$$ 时有

$$q_{j|i}=\frac{\exp (-\left \| y_i-y_j \right \|^2)}{\sum_{k \neq i}\exp (-\left \| y_i-y_k \right \|^2)}$$

对每个点，把它选择其他点的条件概率排成一行，高维里得到分布 $$P_i$$，低维里得到 $$Q_i$$。用 KL 散度（Kullback–Leibler divergence）衡量两者的差异，再把各行的损失加起来。

$$
\begin{aligned}
C&=\sum_i D_{\rm KL}(P_i\Vert Q_i) \\
&=\sum_i\sum_{j\ne i}p_{j\mid i}\log\frac{p_{j\mid i}}{q_{j\mid i}}.
\end{aligned}
$$

这个方向的 KL 散度特别在意高维中的近邻。假如 $$p_{j\mid i}$$ 很大而 $$q_{j\mid i}$$ 很小，这一项就会带来很大的惩罚。反过来，原本很远的点在二维图里挤到一起，直接惩罚可能小得多。KL 散度一般不对称，也不满足三角不等式。

SNE代价函数对$$y_i$$求梯度后的形式如下：

$$
\begin{aligned}
\frac{\partial C}{\partial y_i}&=2\sum_j(p_{j\mid i}-q_{j\mid i})(y_i-y_j) \\
&\quad +2\sum_j(p_{i\mid j}-q_{i\mid j})(y_i-y_j)
\end{aligned}
$$

这个梯度还有一定的物理意义，我们可以用分子之间的引力和斥力进行解释。低维空间中点$$y_i$$的位置是由其他所有点对其作用力的合力所决定的。其中某个点$$y_j$$对其作用力是沿着$$y_i-y_j$$方向的，具体是引力还是斥力占主导就取决于$$y_j$$与$$y_i$$之间的距离了，其实就与$$(p_{j\mid i}-q_{j\mid i}+p_{i\mid j}-q_{i\mid j})$$这一项有关。

另一个细节是怎么选 $$\sigma_i$$。通常给定目标困惑度（perplexity），为每个点分别搜索带宽，使对应的条件分布达到这个困惑度。

最后，我们来看一下SNE算法的效果图。将SNE算法用在UPS database的手写数字数据集上(五种数字，01234)，效果如下：

![Hinton 与 Roweis 的 SNE 手写数字嵌入](https://github.com/user-attachments/assets/2ed04c12-7572-4dc4-ac3b-6e33691a47ea)

从图中可以看出，SNE的可视化效果还算可以，同一类别的数据点映射到二维空间后基本都能聚集在一起，但是不同簇之间的边界过于模糊。老实说，如果不是这个图上把不同类别用不同颜色和符号标识出来，根本没法把边界处的数据点区分开来，做可视化分析也非常不方便。这个问题下面我们还会详细分析。

## 0x03 从SNE到t-SNE——小小的t分布，迈进了一大步

SNE算法的思路是不错的，但是它的可视化效果大家也看到了，存在很大改进空间。如何改进它呢？我们一步一步来，先看看如何解决SNE中的不对称问题。

### 对称SNE (Symmetric SNE)

高维空间里，每个点的带宽和归一化分母都可能不同，所以 $$p_{j\mid i}$$ 和 $$p_{i\mid j}$$ 一般不相等。低维中即使带宽相同，分母也可能不同，因此两个方向的条件概率同样未必相等。

如果能得出一个更加通用的联合概率分布，模型会更加合理：即分别在高维和低维空间构造联合概率分布 $$P$$ 和 $$Q$$，使得对任意 $$i,j$$，均有 $$p_{ij}=p_{ji}$$ 和 $$q_{ij}=q_{ji}$$。同时，**必须引入一个严格的边界条件：设定 $$p_{ii} = 0$$ 且 $$q_{ii} = 0$$**，即排除数据点与自身的相似度计算。

在低维空间中，我们可以这样定义联合概率 $$q_{ij}$$：

$$q_{ij}=\frac{\exp (-\| y_i-y_j \|^2)}{\sum_{k \neq l}\exp (-\| y_k-y_l \|^2)}$$

在高维空间呢？是不是可以想当然地写出如下公式：

$$p_{ij}=\frac{\exp (-\| x_i-x_j \|^2/2\sigma^2)}{\sum_{k \neq l}\exp (-\| x_k-x_l \|^2/2\sigma^2)}$$

但是如果这样定义 $$p_{ij}$$ 会遭遇**“离群点问题 (Outlier Problem)”**。考虑一个离群点 $$x_i$$，它与所有节点之间的距离都极大，那么对所有 $$j$$，$$p_{ij}$$ 的值均极小。这意味着，无论该离群点在低维空间中的映射点 $$y_i$$ 处在什么位置，它对整体代价函数的贡献都微乎其微，模型将无法有效约束这个点的位置。这显然不是我们希望看到的。

所以这里采用一种更简单直观的强制对称化方式定义 $$p_{ij}$$：

$$p_{ij}=\frac{p_{j|i}+p_{i|j}}{2n}$$

其中 $$n$$ 是点的总数。由于 $$\sum_j p_{j\mid i}=1$$，我们有 $$\sum_j p_{ij}\ge 1/(2n)$$。这样，一个点即使很少被别的点选作邻居，它主动选择的邻居仍然会进入代价函数。

此时，可以利用 KL 散度写出对称SNE的代价函数：

$$C=KL(P||Q)=\sum_i \sum_{j \neq i} p_{ij}\log \frac{p_{ij}}{q_{ij}}$$

#### 核心梯度详细推导过程

为了求解梯度 $$\frac{\partial C}{\partial y_i}$$，我们需要将代价函数展开并剥离与 $$y_i$$ 无关的常数项：

$$
\begin{aligned}
C&=\sum_i\sum_{j\ne i}p_{ij}\log p_{ij} \\
&\quad -\sum_i\sum_{j\ne i}p_{ij}\log q_{ij}
\end{aligned}
$$

第一项完全由高维数据决定，对 $$y_i$$ 求导时为常数 0。我们只需关注第二项。
令低维概率的归一化分母为 $$Z = \sum_{k \neq l} \exp(-\|y_k - y_l\|^2)$$。
那么 $$\log q_{ij} = -\|y_i - y_j\|^2 - \log Z$$。代入代价函数的第二项，并利用概率性质 $$\sum_{i,j} p_{ij} = 1$$（包含 $$p_{ii}=0$$ 的前提）：

$$C' = \sum_{i,j} p_{ij} \|y_i - y_j\|^2 + \log Z$$

现在对特定的低维坐标 $$y_i$$ 求偏导，该求导可分为两部分进行：

**1. 对第一部分（距离加权和）求导：**
$$\frac{\partial}{\partial y_i} \left[ \sum_{a,b} p_{ab} \|y_a - y_b\|^2 \right]$$
在所有 $$a,b$$ 的组合中，只有当 $$a=i$$ 或 $$b=i$$ 时，该项才包含 $$y_i$$。得益于对称性 $$p_{ij} = p_{ji}$$，包含 $$y_i$$ 的项可以合并为 $$2 \sum_j p_{ij} \|y_i - y_j\|^2$$。应用链式法则对其求导：
$$2 \sum_j p_{ij} \frac{\partial \|y_i - y_j\|^2}{\partial y_i} = 4 \sum_j p_{ij} (y_i - y_j)$$

**2. 对第二部分（$$\log Z$$）求导：**
$$\frac{\partial \log Z}{\partial y_i} = \frac{1}{Z} \frac{\partial Z}{\partial y_i}$$
展开 $$Z$$，同样只看求和项中包含 $$y_i$$ 的部分（即 $$k=i$$ 或 $$l=i$$）：
$$\frac{\partial Z}{\partial y_i} = 2 \sum_j \frac{\partial}{\partial y_i} \exp(-\|y_i - y_j\|^2) = -4 \sum_j \exp(-\|y_i - y_j\|^2) (y_i - y_j)$$
将求导结果与外层的 $$\frac{1}{Z}$$ 相乘，注意观察 $$\frac{\exp(-\|y_i - y_j\|^2)}{Z}$$ 正好就是我们定义的 $$q_{ij}$$：
$$\frac{1}{Z} \frac{\partial Z}{\partial y_i} = -4 \sum_j q_{ij} (y_i - y_j)$$

**3. 合并得出最终梯度：**
将上述两部分求导结果相加，即得到最终极其优雅的梯度公式：

$$
\begin{aligned}
\frac{\partial C}{\partial y_i}&=4\sum_j p_{ij}(y_i-y_j) \\
&\quad -4\sum_j q_{ij}(y_i-y_j) \\
&=4\sum_j(p_{ij}-q_{ij})(y_i-y_j)
\end{aligned}
$$

看看负梯度的方向就明白了。当 $$p_{ij}>q_{ij}$$ 时，这一对倾向于靠近，反过来则倾向于分开。把各对的作用相加，才得到这个点的更新方向。

但是别高兴得太早。虽然我们解决了 SNE 中的不对称和离群点问题，得到了一个更为简单的梯度公式，但是原论文作者指出，对称 SNE 生成的映射图仅仅与非对称 SNE 差不多，甚至只是略微好一点点。它依然没有从根本上解决由高斯分布特性带来的“拥挤问题 (Crowding Problem)”。这也是后续需要引入 Student-t 分布的根本动机。

### 拥挤问题(The Crowding Problem)

拥挤问题不只是图上几个颜色的点混在了一起。高维里，一个点周围可以放下很多距离适中的邻居。压到二维以后，如果还想保留每一对点之间的距离关系，就很难给这些邻居都安排好位置。

我们生活在一个低维的世界里，所以有些时候思维方式容易受到制约。比如在讨论流形学习问题的时候，总喜欢拿一个经典的“Swiss roll”作为例子，这只不过是把一个简单的二维流形嵌入到三维空间里而已。实际上真实世界的数据形态远比“Swiss roll”复杂，比如一个10维的流形嵌入到更高维度的空间中，现在我们的问题是把这个10维的流形找出来，并且映射到二维空间上可视化。在进行可视化时，问题就来了，在10维流形上可以存在11个点且两两之间距离相等。在二维空间中呢？我们最多只能使三个点两两之间距离相等，想将高维空间中的距离关系完整保留到低维空间是不可能的。

这里通过一个实验进一步说明，假设一个以数据点$$x_i$$为中心，半径为$$r$$的$$m$$维球(二维空间就是圆，三维空间就是球)，其体积是按$$r^m$$增长的，假设数据点是在$$m$$维球中均匀分布的，我们来看看其他数据点与$$x_i$$的距离随维度增大而产生的变化。

代码如下所示：

{% highlight python %}

# -*- coding: utf-8 -*-
import matplotlib.pyplot as plt
import numpy as np
from numpy.linalg import norm

npoints = 1000 # 抽取1000个m维球内均匀分布的点
plt.figure(figsize=(20, 4))
for i, m in enumerate((2, 3, 5, 8)):
    # 这里模拟m维球中的均匀分布用到了拒绝采样，即先生成m维立方中的均匀分布，再剔除m维球外部的点
    accepts = []
    while len(accepts) < npoints:
        points = np.random.uniform(-1, 1, size=(500, m))
        accepts.extend([d for d in norm(points, axis=1) if d <= 1.0]) # 拒绝采样
    accepts = accepts[:npoints]
    ax = plt.subplot(1, 4, i+1)
    ax.set_xlabel('distance') # x轴表示点到圆心的距离
    if i == 0:
        ax.set_ylabel('count') # y轴表示点的数量
    ax.hist(accepts, bins=np.linspace(0., 1., 50), color='green')
    ax.set_title('m={0}'.format(str(m)), loc='left')
plt.show()

{% endhighlight %}

结果如下图所示：

![不同维数的单位球中样本的半径分布](https://github.com/user-attachments/assets/fa670dcb-cc78-4d66-9a57-1c3249aef133)

从图中可以看到，随着维度的增大，大部分数据点都聚集在$$m$$维球的表面附近，与点$$x_i$$的距离分布极不均衡。如果直接将这种距离关系保留到低维，肯定会出现拥挤问题。如何解决呢？这个时候就需要请出$$t$$分布了。

### 神奇的长尾——t分布

刚才预备知识部分说到，像$$t$$分布这样的长尾分布，在处理小样本和异常点时有着非常明显的优势，例如下面这个图：

![异常点对高斯与 t 分布拟合的影响](https://github.com/user-attachments/assets/02fbb01e-faf5-4370-9025-9e8f933d984e)

从图中可以看到，在没有异常点时，$$t$$分布与高斯分布的拟合结果基本一致。而在第二张图中，出现了部分异常点，由于高斯分布的尾部较低，对异常点比较敏感，为了照顾这些异常点，高斯分布的拟合结果偏离了大多数样本所在位置，方差也较大。相比之下，$$t$$分布的尾部较高，对异常点不敏感，保证了其鲁棒性，因此其拟合结果更为合理，较好的捕获了数据的整体特征。
那么如何利用$$t$$分布的长尾性来改进SNE呢？我们来看下面这张图，注意这个图并不准确，主要是为了说明$$t$$分布是如何发挥作用的。

![距离增加时两种相似度核的衰减](https://github.com/user-attachments/assets/920a4f5b-6d98-46cc-b155-a969a8951491)

图中画的是两种核在归一化之前的形状。距离较大时，$$t$$ 核衰减得慢，低维里的点可以隔得更开，仍然保留一定的相似度。这有助于缓解拥挤问题。实际优化的是整体的 KL 散度，逐对满足 $$p_{ij}=q_{ij}$$ 一般做不到。用自由度为 1 的 $$t$$ 核，重新定义低维的 $$q_{ij}$$ 如下。

$$q_{ij}=\frac{ (1 + \left \| y_i-y_j \right \|^2)^{-1}}{\sum_{k \neq l} (1 + \left \| y_k-y_l \right \|^2)^{-1}}$$

依然用KL 散度衡量两个分布之间的相似性，此时梯度变为

$$
\frac{\partial C}{\partial y_i}=4\sum_j\frac{(p_{ij}-q_{ij})(y_i-y_j)}{1+\|y_i-y_j\|^2}
$$

再用梯度下降来优化这个目标。

这就是 t-SNE 的两处关键改动，一是对称化高维的邻近概率，二是在低维使用重尾的 $$t$$ 核。下面是 van der Maaten 和 Hinton 在论文中展示的两组实验。

![Olivetti 人脸数据集的四种降维结果](https://github.com/user-attachments/assets/65090a72-2c45-4f14-b286-ff561a517d34)

![COIL-20 数据集的四种降维结果](https://github.com/user-attachments/assets/33b7d10b-9bdf-4560-b3a1-f9a45641bbc2)

想看更多对比图可以去看原论文。这里再给大家看一段 t-SNE 迭代的动画。重绘时取了 MNIST 测试集的前 800 张图片，困惑度设为 30，跑了 500 步。颜色表示真实标签，坐标范围随每帧调整。

![MNIST 子集的 t-SNE 迭代过程](https://github.com/user-attachments/assets/09919685-5729-460d-aebf-980ded30913b)

## 0x04 t-SNE的改进——各种树算法轮番上阵

2014年的时候，Maaten又写了一篇论文对t-SNE算法进行了改进，使用了各种基于树的算法，具体包括两部分内容：一是采用了kNN图来表示高维空间中点的相似性；二是优化了梯度的求解过程，将梯度计算分为引力和斥力两部分，同样使用了一些优化技巧。下面我们简单看看这两项优化的基本思路，具体用到的树算法这里只是简单提一下，不作深入介绍了，感兴趣的同学直接到文末的参考资料中找对应的论文即可。

### 用kNN图表示高维空间中点的相似性

在t-SNE中，我们用高斯分布描述了高维空间中整体的距离分布关系，注意表达式是这样的一个形式：

$$p_{j|i}=\frac{\exp (-\left \| x_i-x_j \right \|^2/2 \sigma_{i}^2)}{\sum_{k \neq i}\exp (-\left \| x_i-x_k \right \|^2/2 \sigma_{i}^2)}$$

$$p_{i|i}=0$$

$$p_{ij}=\frac{p_{j|i}+p_{i|j}}{2n}$$

对每一个数据点都包含$$\sum_{k \neq i}\exp (-\left \| x_i-x_k \right \|^2/2 \sigma_{i}^2)$$这样一项，当数据量较大时，计算量无疑是非常大的。但实际上，两个相距较远的点互为邻居的概率$$p_{ij}$$是非常小的，几乎可以忽略。因此，在高维空间对一个点构建距离相似性关系时，不必考虑图中的每一个节点，只需考虑与其相近的若干个节点即可。这里我们考虑与点$$x_i$$最近的$$\lfloor {3u} \rfloor$$个点，其中$$u$$为点$$x_i$$的周围条件概率分布的perplexity，将这些点的集合表示为$$N_i$$，可得到

$$p_{j|i}=\frac{\exp (-\left \| x_i-x_j \right \|^2/2 \sigma_{i}^2)}{\sum_{k \in N_i}\exp (-\left \| x_i-x_k \right \|^2/2 \sigma_{i}^2)}$$

上式只用于 $$j\in N_i$$。当 $$j\notin N_i$$ 时，令 $$p_{j\mid i}=0$$，其中也包括 $$j=i$$ 的情况。再对称化即可。

$$p_{ij}=\frac{p_{j|i}+p_{i|j}}{2n}$$

这样做让高维相似度矩阵稀疏了。van der Maaten 在[树算法论文](https://www.jmlr.org/papers/volume15/vandermaaten14a/vandermaaten14a.pdf)中用 VP 树查找近邻。建图速度和数据的维数、分布有关，不能把低维时的搜索效率当成任意输入的最坏情况保证。

### 梯度中斥力的近似

在介绍t-SNE梯度的物理意义时，提到可以将梯度视为所有点对$$y_i$$的合力作用，这里我们利用这个特点对梯度进行变换，令$$Z=\sum_{k \ne l}(1 + \left \| y_k-y_l \right \|^2)^{-1}$$

$$
\begin{aligned}
\frac{\partial C}{\partial y_i}&=4\sum_j\frac{(p_{ij}-q_{ij})(y_i-y_j)}{1+\|y_i-y_j\|^2} \\
&=4\sum_j(p_{ij}-q_{ij})q_{ij}Z(y_i-y_j)
\end{aligned}
$$

$$
\begin{aligned}
\frac{\partial C}{\partial y_i}&=4(F_{\rm attr}+F_{\rm rep}) \\
F_{\rm attr}&=\sum_{j\ne i} p_{ij}q_{ij}Z(y_i-y_j) \\
F_{\rm rep}&=-\sum_{j\ne i} q_{ij}^2 Z(y_i-y_j)
\end{aligned}
$$

可以看到，将梯度分解为引力和斥力两部分后，其中引力部分计算起来较为容易，因为$$q_{ij}Z=(1+\left \| y_i-y_j \right \|^2)^{-1}$$，我们可以采用刚才的近似，只考虑最近邻的若干个节点，忽略较远的节点，时间复杂度为$$O(uN)$$。但是计算斥力依然有较大的计算量，时间复杂度约为$$O(N^2)$$因为$$P$$和$$Q$$的分布是不一样的，不过我们依然可以使用一些优化技巧来简化这个计算。

看下面这个图，有三个点$$y_i,y_j,y_k$$，当$$y_i-y_j \approx y_i-y_k \gt \gt y_j-y_k$$时，我们可以认为点$$y_j$$和点$$y_k$$对$$y_i$$的斥力是近似相等的。

![两个相邻远点的斥力近似](https://github.com/user-attachments/assets/8a0caa90-4db7-4069-9278-3058ff860cf5)

事实上，这种情况在低维空间中是很常见的，甚至某一片区域中每个点对$$y_i$$的斥力均可用同一个值来近似。现在问题来了，任意给定一个点，我们需要一个方法快速搜索出符合条件的区域，并用刚才的优化方法计算出每块区域的总斥力。如下图所示：

![用区域中心近似五个点的作用](https://github.com/user-attachments/assets/0c7e9220-87fc-4e09-a302-021ff7252185)

对上图的情形，假设区域$$A$$中的5个点对$$y_i$$产生的斥力都是近似相等的，那么我们可以计算这5个点的中心点(虚构的点)产生的斥力$$F_{A_c}$$，区域$$A$$产生的总斥力为$$5F_{A_c}$$。Maaten使用了四叉树来完成区域搜索任务，并用该区域中心点产生的斥力作为整个区域的代表值，当然，并非所有区域都满足这个近似条件，这里使用Barnes-Hut算法搜索并验证符合近似条件的点-区域对。

### 从点-区域到区域-区域

在上面的近似中，我们考虑的是一个点与一个区域之间斥力的近似，事实上，我们可以更进一步的优化，考虑一个区域与另一个区域之间斥力的近似。如下图这种情形，$$A$$和$$B$$两个区域之间任意两个节点产生的斥力均可用$$F_{AB_c}$$近似。

![两个远距离区域之间的近似](https://github.com/user-attachments/assets/71914573-f317-420c-96b3-8f78c99449d8)

同样，也需要判断两个区域之间的斥力是否满足近似的条件，Maaten采用了Dual-tree算法搜索并验证符合近似条件的区域-区域对。

## 0x05 从t-SNE再到LargeVis——厚积薄发

虽然t-SNE算法和它的改进算法都得到广泛应用，但存在两个不足：一是处理大规模高维数据时，t-SNE的效率显著降低(包括改进后的算法)；二是t-SNE中的参数对不同数据集较为敏感，我们辛辛苦苦的在一个数据集上调好了参数，得到了一个不错的可视化效果，却发现不能在另一个数据集上适用，还得花费大量时间寻找合适的参数。

唐建提出的LargeVis基本思路与t-SNE改进算法大致相同，如下图所示：

![LargeVis 从高维向量到低维布局的流程](https://github.com/user-attachments/assets/7e8612ff-f62c-443f-b1ca-e0e82d4048a6)

但是LargeVis用到了几个非常漂亮的优化技巧，包括他之前在LINE上的工作。我们分别来看看这些令人耳目一新的优化技术。

### 高效kNN图构建算法

在t-SNE的改进算法中，高维空间距离相似性我们只考虑与$$x_i$$最接近的若干个邻居点，这实质上就是一个构建kNN图的过程。Maaten使用了VP树来构建一个精确的kNN图，但是效率依然堪忧。而LargeVis采用了一种更巧妙的方式，不追求一步到位，先近似再提高准确率。

在预备知识部分我们说到，构建kNN图一般有三类方法，LargeVis的做法是将第一类方法和第三类方法相结合。具体来说，第一步先利用随机投影树得到一个空间划分，在此基础上寻找每个点的$$k$$近邻，得到一个初步kNN图，这个kNN图不要求完全准确。第二步根据“邻居的邻居可能也是我的邻居”的思想，利用邻居搜索算法寻找潜在的邻居，计算邻居与当前点、邻居的邻居与当前点的距离并放入一个小根堆之中，取距离最小的k个节点作为k近邻，迭代提高近邻图的召回率。候选集合仍可能漏掉真邻居，所以这是近似 kNN 图。

### 低维空间可视化算法

t-SNE 用 KL 散度比较高低维的邻近概率。即使高维邻接图已经稀疏化，低维对所有点对归一化的开销仍然不小。LargeVis 换了一种建模方式。

由于我本人是研究自然语言处理的，所以看到LargeVis在这一块的优化思路，联想到word2vec中类似的优化思路，很有一种拍案叫绝的感觉。这里我也重点从word2vec的角度进行阐释。

首先我们知道word2vec中用到了两个模型，CBOW和Skip-gram模型，此外还有众多优化技术，其中一个叫负采样，这个预备知识中强调过了，不记得的同学再回到文章开头看一下。那么在网络中其实也是相类似的，我们可以把当前中心点视为目标词，其邻居节点视为上下文窗口中出现的词，那么中心点和其邻居节点即构成一个正样本，而中心点与非邻居点构成一个负样本。

![网络中的邻居与负样本示意](https://github.com/user-attachments/assets/29035c49-8e82-4188-8fca-50b8d694bc1b)

如上面展示的kNN图中的一小部分，若蓝点为中心点，则每个绿点可与蓝点构成正样本，而每个黄点与蓝点构成负样本。如何把这个kNN图中的结构关系映射到低维空间呢？直观来看，在低维空间应该是正样本中的节点对聚合在一起，而负样本中的节点对分散的较远。
我们先考虑无权值网络的情况，用$$y_i$$和$$y_j$$表示低维空间中的两个点，两个点在kNN图中有一条二元边$$e_{ij}=1$$(权值为1的边)的概率为：

$$p_{ij}=P(e_{ij}=1)=f(\lVert y_i-y_j\rVert).$$

这一节重新用 $$p_{ij}$$ 记低维模型的连边概率。取 $$f(r)=1/(1+r^2)$$，其中 $$r$$ 是欧氏距离。两个点越近，连边概率越大。

对于权重为 $$w_{ij}$$ 的正边，把它的似然贡献写成 $$p_{ij}^{w_{ij}}$$。直观上，权重越大，训练时就越重视这条边。记正边集合为 $$E$$，非边集合为 $$\bar E$$，用 $$\gamma$$ 控制负样本的权重，则要最大化

$$L=\prod_{(i,j)\in E}p_{ij}^{w_{ij}}\prod_{(i,j)\in\bar E}(1-p_{ij})^\gamma.$$

> **2026 年校订**　原文把距离多平方了一次，取对数时又漏了两个对数符号。对照 [LargeVis 原论文](https://arxiv.org/abs/1602.00370) 的第 3.2 节，乘积取对数后应当得到两项之和。

$$
\begin{aligned}
\log L&=\sum_{(i,j)\in E} w_{ij}\log p_{ij} \\
&\quad +\gamma\sum_{(i,j)\in\bar E}\log(1-p_{ij}).
\end{aligned}
$$

那么是不是到这里又可以用梯度下降开始训练了呢？很遗憾，还是不行，这里我们使用的是所有负样本$$\bar E$$，计算量太大，是时候请出负采样算法了。对每一个点$$i$$，我们根据一个噪声分布$$P_n(j)$$随机选取$$M$$个点与$$i$$构成负样本，这个噪声分布采用与Mikolov等人使用的噪声分布类似的形式，即$$P_n(j)\propto d_j^{0.75}$$，其中$$d_j$$为点$$j$$的度(这里用的是节点的度，word2vec用的是词的词频)。此时我们可重新定义目标函数：

$$\begin{aligned}
O&=\sum_{(i,j)\in E} w_{ij}\bigg[\log p_{ij}\\
&\quad+\gamma\sum_{k=1}^M\mathbb E_{j_k\sim P_n}\log(1-p_{i j_k})\bigg].
\end{aligned}$$

看这个目标函数，是不是和使用了负采样技术的Skip-gram模型的目标函数非常类似？我们再仔细观察上面的目标函数，求出梯度后，边权值$$w_{ij}$$仍是作为乘积的一项出现的，这就带来一个问题，网络中边的权值$$w_{ij}$$变化范围是很大的，所以受$$w_{ij}$$的影响，梯度的变化也会较大，这对训练是非常不利的，也就是所谓的**梯度剧增与消失问题**(gradient explosion and vanishing problem)。

这时就轮到 LINE 里的边采样了。负采样决定选哪些节点作对照，边采样决定一条正边被抽到的机会。假设一条边的权重是 5，可以把它想象成 5 条重叠的单位边。

![将权重为五的边表示成五条单位边](https://github.com/user-attachments/assets/2261fe73-8ccd-496e-bda1-a7774461a0ea)

实际实现直接按 $$w_{ij}$$ 占总边权的比例抽正边，每次更新把抽中的边当作单位边处理。这样既不用真的复制边，也能处理非整数的正权重。权重大的边会更常出现，单步梯度却不必再乘上这个大权重。

LargeVis 还用异步随机梯度下降来优化布局。按原论文的分析，设低维维数为 $$s$$，每条正边配 $$M$$ 个负样本，则每步开销为 $$O(sM)$$。若更新步数与节点数 $$N$$ 成正比，布局阶段的开销为 $$O(sMN)$$。建近邻图的时间还要另算。

从可视化效果上看，LargeVis与t-SNE是差不多的，在某些数据集上略胜一筹，但是从训练时间上看，LargeVis比t-SNE高效太多。

![三组数据上 t-SNE 与 LargeVis 的可视化对照](https://github.com/user-attachments/assets/ac5ef760-1076-445b-980f-f61bffe5465a)

下面是准确率与时间的对比，LargeVis果然不是浪得虚名。

![原论文的计算时间与分类准确率对比](https://github.com/user-attachments/assets/d17e39b4-4abd-4685-b344-9fca58de575e)

> **后续更新**　写文章时 LargeVis 的代码尚未公开。现在可以在 GitHub 上看到[作者发布的实现](https://github.com/lferry007/LargeVis)，其中的构建说明对应当年的开发环境。

## 0x06 总结

从SNE到t-SNE再到LargeVis，SNE奠定了一个非常牢靠的基础，却遗留了一个棘手的拥挤问题；t-SNE用$$t$$分布巧妙的解决了拥挤问题，并采用了多种树算法改进算法效率；LargeVis在t-SNE改进算法的基础上，参考了近年来较为新颖的优化技巧，如随机投影树、负采样、边采样等，降低了大规模数据的布局成本。在表示学习和深度学习如此火热的年代，任何一种经典的模型或方法都有可能在其他领域发挥不可思议的妙用。word2vec中的Skip-gram模型和负采样优化技术在LargeVis中的应用就是很好的证明。

值得一提的是，Maaten提出t-SNE的时间是2008年，进一步改进t-SNE的时间是2014年，唐建提出LINE和LargeVis的时间分别是2015年和2016年。从这个角度看，t-SNE还是一个非常经典的算法，毕竟傲视群雄了这么多年……不过从另一个角度看，科研之路漫漫，一项值得称道的技术或改进不是一蹴而就的，是要经过长时间积累和沉淀的。

希望有更多的有志青年不要为浮躁的大环境所影响，踊跃跳进数据可视化的大坑之中！如果本文能够在跳坑之路上助你一臂之力，欢迎打赏我一杯咖啡钱，支持我写出更多好文章~

![支持作者的打赏二维码](/assets/images/qrcode.png)

## 0x07 参考资料

### SNE

- Hinton 和 Roweis（2002），[Stochastic Neighbor Embedding](https://www.cs.toronto.edu/~hinton/absps/sne.pdf)。

### t-SNE

- van der Maaten 和 Hinton（2008），[Visualizing Data using t-SNE](https://www.jmlr.org/papers/volume9/vandermaaten08a/vandermaaten08a.pdf)，JMLR 9，2579–2605。
- van der Maaten（2014），[Accelerating t-SNE using Tree-Based Algorithms](https://www.jmlr.org/papers/volume15/vandermaaten14a/vandermaaten14a.pdf)。

### LINE&LargeVis

- Tang 等（2015），[LINE: Large-scale Information Network Embedding](https://arxiv.org/abs/1503.03578)。
- Tang 等（2016），[Visualizing Large-scale and High-dimensional Data](https://arxiv.org/abs/1602.00370)。

### word2vec

- [Mikolov T, Sutskever I, Chen K, et al. **Distributed representations of words and phrases and their compositionality**[C]//Advances in neural information processing systems. 2013: 3111-3119.](https://papers.nips.cc/paper/5021-distributed-representations-of-words-and-phrases-and-their-compositionality.pdf)
- [Goldberg Y, Levy O. **word2vec explained: Deriving mikolov et al.'s negative-sampling word-embedding method**[J]. arXiv preprint arXiv:1402.3722, 2014.](http://arxiv.org/pdf/1402.3722.pdf)

### 其他(引用了图或者例子)

- [Heylen R, Parente M, Gader P. **A review of nonlinear hyperspectral unmixing methods**[J]. Selected Topics in Applied Earth Observations and Remote Sensing, IEEE Journal of, 2014, 7(6): 1844-1868.](https://www.researchgate.net/profile/Rob_Heylen/publication/264564339_A_Review_of_Nonlinear_Hyperspectral_Unmixing_Methods/links/53f485700cf2888a7491048d.pdf)
- [Freund Y, Dasgupta S, Kabra M, et al. **Learning the structure of manifolds using random projections**[C]//Advances in Neural Information Processing Systems. 2007: 473-480.](http://machinelearning.wustl.edu/mlpapers/paper_files/NIPS2007_133.pdf)
- [Characterizing a Distribution](http://work.thaslwanter.at/Stats/html/statsDistributions.html#t-distribution)
- [An illustrated introduction to the t-SNE algorithm](https://www.oreilly.com/learning/an-illustrated-introduction-to-the-t-sne-algorithm)
- [浅谈流形学习](http://blog.pluskid.org/?p=533)
- [word2vec 中的数学原理详解（五）基于 Negative Sampling 的模型](http://blog.csdn.net/itplus/article/details/37998797)
