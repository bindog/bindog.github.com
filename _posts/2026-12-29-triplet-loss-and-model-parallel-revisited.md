---
author: 宾狗
date: 2026-12-29 13:00+08:00
layout: post
title: "再谈triplet loss和上亿类人脸训练——都被大模型『秒杀』了吗？"
description: "给751个人硬凑了300万个类别，后几张显卡真的在做无用功吗？顺便试一下，换了模型以后还能不能拿新抽的feature去查老库。"
illustration: ram
math: true
categories:
- 工程
tags:
- 深度学习
- triplet loss
- 模型并行
- 显存优化
---

* content
{:toc}

<!--end-toc-->

重新翻出以前写的[《为什么triplet loss有效？》](/blog/2019/10/23/why-triplet-loss-works/)和[《如何支撑上亿类别的人脸训练？》](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)，本来只是想看看这两个方向现在还有没有人折腾，抑或是早就被大模型给“秒杀”了。结果先在模型并行Demo那篇的说明里发现有句话不大对劲

> ……所以这个参数可以手动设定一个比较大的值，这样后几张显卡相当于在做无用功，不过用来测试效果还是可以的……

后几张显卡真的在做无用功吗？

<!--more-->

## 0x00 类别数对 softmax 的影响

当时我在做行人重识别，也就是re-id。为了方便大家复现多卡显存不均衡的现象，我从项目里剥离了一个[Demo](https://github.com/bindog/pytorch-model-parallel)，推荐大家拿Market-1501跑一下。这个数据集的训练集一共只有[751个人](https://proceedings.mlr.press/v95/zhang18b/zhang18b.pdf#page=7)，想要把4张GTX 1080 Ti的显存撑爆，最省事的办法就是给程序加个参数，硬把类别数改大。

```bash
python train.py --gpus=0,1,2,3 --data_path=/your/data/path \
    --num_classes=3000000 --am --model_parallel
```

这个参数在[代码](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/train.py#L93-L112)里直接决定最后FC层的输出维数。按类别切给4张卡，每张显卡[分到75万个类别](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/utils.py#L5-L12)，所有的label全都落在0号卡上，剩下3张卡从训练开始到结束，连一个正样本都捞不着。

乍一看，后面三张卡确实像在空转。我们随便拿一张图片算一下就明白了。假定抽出来的feature和所属类别权重向量的余弦相似度是0.75，和其他所有类别的余弦相似度都是0。沿用当时[AM-softmax的参数](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/model.py#L86-L110)，`margin=0.35`，`scale=30`，那么正确类别的logit为 $$30\times(0.75-0.35)=12$$，其余全为0。

12和0看着拉得很开了，代入softmax算一下正确类别的概率就知道不对劲，假定类别数为 $$C$$

$$
p_y=\frac{e^{12}}{e^{12}+(C-1)e^0}
$$

<link rel="stylesheet" href="/css/triplet.css" />
<figure class="demo triplet-demo" id="denominator" hidden>
  <figcaption><label for="class-count">类别数</label> <output for="class-count"></output></figcaption>
  <input type="range" id="class-count" min="0" max="1000" value="0" />
  <div class="ce-presets">
    <button type="button" value="751">751</button>
    <button type="button" value="162756">约 16 万</button>
    <button type="button" value="3000000">300 万</button>
    <button type="button" value="100000000">1 亿</button>
  </div>
  <div class="ce-bar" aria-hidden="true"><span></span></div>
  <div class="ce-values"><span>正确类 <b></b></span><span>其他类合计 <b></b></span></div>
  <div class="ce-loss" aria-live="polite"></div>
  <label class="ce-mask"><input type="checkbox" id="mask-extra" /> 把新增类别的得分设为 −∞</label>
</figure>

当类别数是751时，正确类别的概率为 **99.54%**，loss只有0.0046。把`num_classes`改成300万之后，同一张图片、同一个feature，前面751个类别的得分一分没动，正确类别依然排在第一位，概率却掉到了 **5.15%**，loss涨到了2.9670。

问题全出在 $$e^0=1$$ 上。后面平白多出来的两百多万个0，每个都老老实实地往分母上加了个1，实际上只要凑够 $$e^{12}\approx 162755$$ 个0，就已经能和正确类别平分秋色了。

再顺着交叉熵对logits的梯度往下看。对单个样本来说，正类的梯度是 $$p_y-1$$，每个负类的梯度是 $$p_j$$。也就是说，1、2、3号卡上所有logit的梯度加起来达到了

$$
\frac{3\times750000}{e^{12}+2999999}\approx 0.7114
$$

这里加的只是对各个logits的偏导数，继续往回传到feature上时还要乘上各自的权重向量，不同方向之间有可能互相抵消。但无论如何，后面三张卡可没闲着。

当然，把所有负类得分都设为0只是为了手算方便。我又照着Demo里的初始化方式试了一次，从 $$[-1,1]$$ 均匀采样再做归一化，生成了2,999,999个256维的权重向量，把输入固定成每一维都是 $$1/16$$ 的单位向量，正类得分依然取12。这次最大的负类得分到了9.252，正确类别的概率只剩 **0.93%**。[^random]

如果当年真的想让后面三张卡老老实实只凑显存、不干扰训练，其实只要在矩阵乘法之后补一行，把第752列开始的logits全部置成负无穷大再算softmax。大家可以在上面勾一下试试，我在程序里也验过，loss变回了0.0046，前751列的梯度和原来对得上，后面两百多万列的梯度全为0。

当年为了省事少写了一行代码，反倒给前面751个人的训练平白增加了不少难度……

## 0x01 triplet loss 与 AM-softmax

在[2019年那篇triplet loss的文章](/blog/2019/10/23/why-triplet-loss-works/)里，为了把triplet loss和softmax联系起来，我引入了一组辅助的类中心，借着三角不等式兜了好大一个圈子。其实从刚才那个softmax分母入手，两者的联系要直接得多。

先把Anchor、Positive、Negative的feature都做L2归一化，分别记为 $$a,p,n$$。为了算起来利索，和[FaceNet](https://arxiv.org/abs/1503.03832)一样采用欧氏距离的**平方**，把margin记为 $$2m$$，展开之后就是

$$
\begin{aligned}
&\frac12[\|a-p\|^2-\|a-n\|^2+2m]_+\\
&=[a^\top n-a^\top p+m]_+
\end{aligned}
$$

其中 $$[x]_+=\max(x,0)$$。再把[CosFace](https://arxiv.org/abs/1801.09414)这类AM-softmax中正确类别的概率写出来，分子分母同除以分子，然后取负对数。记 $$w_j$$ 为归一化后第 $$j$$ 个类别的权重向量，$$s>0$$ 为scale，得到

$$
\begin{aligned}
\Delta_j &= a^\top w_j-a^\top w_y+m\\
L &= \log\left(1+\sum_{j\ne y}e^{s\Delta_j}\right)
\end{aligned}
$$

拿这两个式子对照着看，只要把前面triplet loss里的 $$p$$ 和 $$n$$ 分别换成类权重 $$w_y$$ 和 $$w_j$$，中括号里正好就是 $$\Delta_j$$。

如果我们只挑最难的那一个负类算triplet loss，得到的是 $$h=\max(0,\max_{j\ne y}\Delta_j)$$。而交叉熵对数里面一共有 $$C$$ 个正项，最大的一项就是 $$e^{sh}$$，由此可以直接得到

$$
h\leq \frac Ls\leq h+\frac{\log C}s
$$

固定类别数，$$s$$ 越大，交叉熵除以scale后就越接近上面的 $$h$$（这里用类权重替换了正负样本）。偏偏我当年干的事情正好反过来，把 $$s$$ 固定在30，拼命往上调 $$C$$ ……

回头套进刚才300万类的例子，所有负类的 $$\Delta_j$$ 都是 $$-0.4$$，连一个违反margin约束的负类都没有，按triplet loss算 $$h=0$$，交叉熵却还有将近3。单个负类拿出来看一点都不难，可两百多万个一起堆进同一个分母里，loss还是被抬了上去。

这里有两处简化的地方要交代清楚。一是 $$w_y$$ 是分类器学出来的一个向量，未必等于这个人某一张具体照片的feature，这种拿代理向量代表一类样本的做法可以参考[Proxy-NCA](https://arxiv.org/abs/1703.07464)。二是上面取最大值只管了最难的负类，而像[batch hard triplet loss](https://arxiv.org/abs/1703.07737)还会同时在batch里给每个Anchor找一个最不像它的Positive。一个batch里到底该怎么挑正负样本，接下来马上就要碰到。

## 0x02 批内难例挖掘与梯度累积

旧文里举过一个例子，每个batch取8个人，每人4张照片。固定其中一张做Anchor，就有3个Positive、28个Negative，一共可以凑出84个三元组。

真动手写代码时，千万别顺着这个思路去套三层for循环，对归一化后的feature做一次矩阵乘法就够了。以上面的平方距离版本为例

```python
x = F.normalize(features)
sim = x @ x.T
same = labels[:, None] == labels[None, :]
pos = same.clone().fill_diagonal_(False)
sp = sim.masked_fill(~pos, torch.inf).amin(dim=1)
sn = sim.masked_fill(same, -torch.inf).amax(dim=1)
loss = F.relu(sn - sp + margin).mean()
```

这里假定`labels`是一维的，batch里至少有两个人，每人起码两张照片，`margin`对应的就是上面的 $$m$$。顺带提醒一句，PyTorch自带的[TripletMarginLoss](https://docs.pytorch.org/docs/2.16/generated/torch.nn.TripletMarginLoss.html)默认用的是欧氏距离，少了个平方，直接调包算出来的数值会不一样。至于为什么要把对角线去掉，自己跟自己长得还是蛮像的，后面做检索实验时还得踩一遍同样的坑。

从最后一行也能看出来，一旦这个batch里所有三元组都满足间隔要求，`F.relu`输出全是0，当前batch的这项loss就给不出梯度。除了换着法子挖难例，也有人干脆顺势提高门槛，比如今年3月的[这篇论文](https://arxiv.org/abs/2603.26389)，每个epoch统计已经满足间隔的三元组占比，比例高到一定程度就把margin往上调。另一条路是别只挑一个Positive，像[Supervised Contrastive Learning](https://arxiv.org/abs/2004.11362)那样，把找到的每个Positive轮流放进分子，共用一个去掉自己的分母，再对这些负对数概率求平均。

无论怎么挑，上面这几行代码里的负样本全是从当前batch里来的。平时训大模型显存放不下大batch，大家习惯用gradient accumulation，分几次做forward和backward，最后再调一次`optimizer.step()`。放到对比学习和triplet loss里，普通梯度累积照样能汇总梯度，只是补不上跨小batch的样本配对。

拿最简单的情况算一下就清楚了。假定有两对图文，匹配的得分为2，不匹配的为1。按[CLIP](https://arxiv.org/abs/2103.00020)里从图找文的方向算交叉熵，整个batch一起算是

$$
\begin{pmatrix}2&1\\1&2\end{pmatrix}
\quad L=\log(1+e^{-1})\approx0.3133
$$

要是拆成两个batch，每次只送一对图文进去，第一次矩阵里就只有一个2，softmax完等于1，loss直接是0，第二次还是0，梯度累积一万次照样是0。把第一个batch的梯度存下来，并不会让第二个batch里的图片看到第一段文字。

换回刚才那组8×4的设定在GPU上试一下也一样。我在Colab上申请了一张T4，按上面的算法跑了一遍合成数据。为了省事连图片都没读，先随机生成128个单位向量当成128个人的类中心，每人再构造4个512维的feature，和自己类中心的余弦相似度全设为0.75，同一个人的4张挨着放，`margin`设为0.4。

一共512个Anchor，按不同分组大小拆开算，loss大于0的Anchor数量差了不少。每次取8个人、算16次，加起来一共 **16个**。每次取32个人、算4次，一共 **38个**。一次把128个人全拿过来算，变成了 **132个**。

这次每张照片对应的3个Positive一直没动过，变化的只有负样本范围，原来每个Anchor只能从28张照片里挑最像的那个，现在可以从508张里挑了。[^t4]

要想既省显存又不缩小负样本范围，[GradCache](https://aclanthology.org/2021.repl4nlp-1.31/)的思路挺巧妙。第一遍关掉计算图，分批把所有feature先算出来，拼在一起算一次完整的loss，求出loss对各个feature的梯度并存下来。接着再分批做一遍带梯度的forward，在feature处调`backward`，把存好的梯度接上去即可。如果网络里用了dropout，两遍前向要注意保持随机状态一致，小batch下BatchNorm的统计量也得单独处理。

这其实跟我当年写过的[gradient checkpoint](/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/)是一个路子，都是拿重算换显存。要是batch大到连`x @ x.T`这张相似度矩阵都放不下，[Inf-CL](https://arxiv.org/abs/2410.17243)还会继续把相似度矩阵分块算。这个分块套路先记一下，等会儿算分类头时又要碰到。

## 0x03 单样本人脸训练与 QGap

顺着上面那8个人再往前推一步。假如往这个batch里新加一个人，偏偏这个人只有一张照片，还能多凑出几个三元组？

刚开始觉得这事没多大意思，连Positive都找不到，还能构造出什么。仔细一算才发现，答案是 **96个**。前面那32张照片各自本来就有3个Positive，现在每个人手里又多了一个现成的Negative，正好是 $$32\times3=96$$。只是写loss时如果把33张照片都当Anchor，得记得把找不到Positive的那一行跳过去。

把规模再放大一点，假定新来了20万人，每人都只有一张照片。单独把这20万张拎出来，按需要两张不同照片的规矩，一个三元组也凑不出来。可要是掺进原有的多图训练集里，到底能不能帮上忙？

写这篇文章的时候，刚好翻到2026年12月22日放到arXiv上的[QGap这篇论文](https://arxiv.org/abs/2612.37919)，作者还真拿20万人每人一张照片做了这么个实验。做法也很直接，先拿训好的模型给每张照片抽一遍feature，归一化后直接填进FC层作为这个人对应的初始权重向量。之后每次采到这张照片，就做随机数据增强再跟自己的权重向量算相似度，这样哪怕batch里没有他的第二张照片，也照样能算出正类得分，同时保证每个batch里两类数据都混在一起。

不过真到了人脸验证落地的时候，光把每个Anchor自己的triplet loss压到0还不够。看一个很小的算例就明白了。假定来了两张照片，第一张跟同一个人比得分0.9，跟最像的异人比得分0.8。第二张的两个得分分别是0.5和0.4。把前面余弦相似度的margin设成0.05，这两张照片的triplet loss都已经归零，各自检索也全都排在第一。

可一旦要把系统上线，总得选一个全局阈值来区分同人和异人。这时候就尴尬了，要想让第二张的0.5过线，第一张那个0.8的异人得分也会跟着放进来。今年10月的[这篇文章](https://arxiv.org/abs/2610.09863)讨论的就是这个错位。拿这4个分数算一遍，每个query各排各的，mAP是100%。把所有配对混到一起排，两对同人照片掉到了第一和第三位，全局AP就只剩 $$(1+2/3)/2=83.33\%$$ 了。

实际做人脸验证还有个很棘手的地方，要求一百万次异人比对最多错一次，单靠一个batch连分母都凑不够。假设一个batch有500张照片，两两比较去掉自己，哪怕500张全来自不同的人，也只有 $$500\times499/2=124750$$ 对。解决办法是维护一个队列，把前面1000个batch的feature存下来。拿当前500张去和队列里50万张逐一算内积，一下就有了2.5亿个分数，去掉同人配对后挑出最高的百万分之一，大概对应250个最难的异人样本对。[^queue]

这种跨batch存旧特征的套路，2020年的[Cross-Batch Memory](https://arxiv.org/abs/1912.06798)就已经用过了，代价也很清楚，队列里攒的是老版本网络抽出来的feature，反向传播也不会穿过队列去更新当时的网络。

顺手算一下这里的显存开销。2.5亿个FP32浮点数刚好占掉1GB显存，可我们只需要里面最大的250个，完全没必要把整张1GB矩阵都留在显存里。把队列切成若干段，每算完一段，就和上一段留下的250个数合在一起做一次`topk`，剩下的直接扔掉。一个数连自己那一段的前250名都进不去，自然也不可能挤进总的前250名。如果后面还要求导，先关掉梯度把这250个下标找出来，再专门重算一遍选中的内积就行了。

回到12月那篇论文提出的QGap，它的核心改动就在这里。前面batch hard是**每一行**硬挑一个最像的负样本，哪怕这行里最像的那个人其实离得十万八千里。QGap改成把所有行的异人分数放到一起全局排序，分别取最高的十万分之一和百万分之一求平均，专门往下压这段尾部高分，同时把当前batch里离自己类中心最远的那20%正样本往上拉，最后叠在原来的CosFace loss上。这样一来，某一行可能一个负样本都不选，困难的那一行却可能被同时选中好几个。

看到这里我就在想，照前面triplet loss的写法，差值外面是不是还应该套一个`F.relu`？翻到QGap的第3.3节，作者还真试过。可惜用的是一个已经训练好的模型，几乎所有训练样本跟自己类中心的余弦相似度都比阈值高出了所要求的那段margin，这一项基本上就没什么梯度了……所以后来干脆直接用两边的差。

具体效果可以看[原文表1](https://arxiv.org/pdf/2612.37919#page=7)。作者先拿一个在MS1MV3上训好的ResNet-100，继续用MS1MV3混着那20万张单人单照训练，再留出10万人、每人4张照片做测试。固定异人误认率（FMR）在 $$10^{-6}$$，看同人拒认率（FNMR），越低越好。

| 训练方法 | FNMR |
| --- | ---: |
| 不做后续训练 | 11.10% |
| 混合训练，只用CosFace | 10.65% |
| 混合训练，加上调过参的AnchorFace | 9.96% |
| 混合训练，加上QGap | 9.67% |

这几行里最让我留意的是第二行。多混进那20万张单人照，哪怕只用CosFace，FNMR也从11.10%降到了10.65%。[作者专门做了对照](https://arxiv.org/pdf/2612.37919#page=6)，光拿MS1MV3继续训练，比第二行差了0.51个百分点，补足训练步数也没有改善。连一对同人照片都凑不出来的这20万人，掺进去还真能帮上一点忙。

当然也要把实验前提看清。这批单人照是从WebFace42M里人为每人只留一张抽出来的，训练集做过重复身份合并，测试集的人虽然和训练集不重叠，数据来源却是同一套。换到IJB-B上，FMR取 $$10^{-5}$$ 时QGap反而落后于调过参的AnchorFace和单用CosFace的那一组。至于完全靠单张照片从头训练行不行，这组微调实验并没有回答。

## 0x04 分类器分片与 Partial FC

上一节还在想方设法多凑点负样本，一回到上千万类别的人脸训练，烦恼就反过来了，负样本多到显存根本塞不下。

接着算[2019年那篇模型并行博客](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)里留下的例子。1000万个类别，512维FP32特征，光最后一个FC层的权重就要20.48GB，切给8张卡，每张卡分摊2.56GB。当年我只算了权重这一块，紧跟着还有更大的一块开销。

假定每张卡跑128张图片，前面的主干网络做数据并行。一到FC层，每张卡都必须凑齐全部8张卡抽出来的1024个feature，不然0号卡上的图片压根没法和7号卡负责的那些类别算相似度。这样每张卡实际执行的矩阵乘法就是

$$
(1024\times512)\ (512\times1250000)
$$

输入端两个矩阵分别只占2MB多一点和2.56GB，乘完得到的logits单份就占了 **5.12GB**。而且这已经是8卡切分以后的数字了。

| 卡数 | 每卡FC权重 | 每卡一份logits |
| ---: | ---: | ---: |
| 4 | 5.12 GB | 5.12 GB |
| 8 | 2.56 GB | 5.12 GB |
| 16 | 1.28 GB | 5.12 GB |

卡越加越多，每张卡的FC权重确实按比例变小了，logits却一点没少。记每卡batch_size为 $$b$$，卡数为 $$k$$，总类别数为 $$C$$，每张卡要算的logits元素数就是

$$
\underbrace{bk}_{\text{行数}}\times
\underbrace{\frac Ck}_{\text{列数}}=bC
$$

$$k$$ 直接被约掉了。这里不变的是**每张卡**的batch_size，如果固定全局batch_size，加卡当然还是管用的。可要是把类别数改成标题里的一亿，用8张卡，每张卡光是权重和一份logits就分别是25.6GB和51.2GB，这还没算梯度、优化器状态以及前面主干网络的开销。[^gb]

面对这个瓶颈，[Partial FC](https://arxiv.org/abs/2203.15565)的办法很简单。既然125万个类别算不动，假设本卡上这轮batch出现过的正类有100个，先把这100个全留着，再从剩下的类别里随机抽124900个，凑够10%也就是12.5万列来做矩阵乘法，每卡logits就从5.12GB降到了512MB。

按照[InsightFace的实现](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L60-L104)，本卡命中的正类如果超过抽样预算，会把正类全部留下。而且`self.weight`依然存着本卡负责的**全部**类别，估算显存时可不能把整张表都乘以0.1。另外，原先的模型并行把一个分母拆开算，汇总完还是同一个数，现在只留总类别的10%并保留全部正类，相当于从分母里删掉约九成负类，梯度自然跟着变了。开头300万类的算例已经摆在那里，哪怕删掉的全是得分为0的类别，对分母和梯度的影响也可能非常大。

### 采样比例与识别率

原来写triplet loss时千方百计做hard mining，生怕漏掉最像的那张脸，现在每步随机扔掉约九成负类，精度真不会崩吗？直接看[CVPR 2022论文的表1](https://arxiv.org/pdf/2203.15565#page=6)。同样用ResNet-50，看ICCV21-MFR里All那一列，固定误接受率为 $$10^{-6}$$ 时的真接受率，越高越好。

| 训练集 | 全部 | 抽10% | 抽30% |
| --- | ---: | ---: | ---: |
| WebFace4M | 86.25% | 85.76% | 86.85% |
| WebFace42M | 93.86% | 93.95% | 94.03% |

WebFace4M和WebFace42M里的4M、42M指的是图片数，人数大约分别是20万和200万。同样抽10%，前者每步只剩2万类，后者还有20万类，刚好赶上WebFace4M全量训练的类别数。要是再砍得狠一点，在WebFace4M上干脆只留batch里出现过的类别、同时把batch开到8K，指标就掉到了74.11%（不过这一组连batch_size也跟着改了）。

往深一层想，大规模人脸库里很难完全杜绝标错，万一同一个人的照片被拆成了两个不同ID，hard mining会非常敬业地把这个“最像”的负样本翻出来，硬逼着网络把他俩推开，随机采样反倒多了一点躲过去的运气。论文里也专门做过把同一个人拆成多个ID的噪声实验来印证这一点。

正样本这边也有类似的麻烦，如果某张照片糊得连自己都认不出，死磕最难的Positive反而带偏梯度。我们前面做L2归一化时随手丢掉了feature的模，[AdaFace](https://arxiv.org/abs/2204.00964)又把它捡了回来，拿模长粗略估计图像质量来动态调margin，清晰的照片多照顾难例，模糊的就别硬拧着来了。

[表6](https://arxiv.org/pdf/2203.15565#page=7)的吞吐对比也很直白。同样是8张V100、ResNet-100、200万类、BS为128，用上Partial FC后显存从18.9GB降到11.8GB，吞吐从每秒2463张提到3552张。下面1000万类那一组从502张提到2497张，快了将近5倍，不过那组换成了合成数据，BS也从16提到了64。

### 两机16卡的 Partial FC

当年写模型并行Demo时，单机上还用着`nn.DataParallel`，到了多机多卡这条路就走不通了。看InsightFace里arcface_torch的两机16卡[启动示例](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/README.md#L37-L55)、WebFace42M的[R100配置](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/configs/wf42m_pfc02_16gpus_r100.py#L8-L25)和[训练脚本](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/train_v2.py#L95-L132)，每台机器用`torchrun`起8个进程，后端走NCCL。两台机器各有自己的0号卡，所以进程内用`LOCAL_RANK`选本机显卡，用全局`RANK`把类别切给16张卡。

脚本里`DistributedDataParallel`只包住主干，`PartialFC_V2`单独放外面。权重矩阵同一个行号在不同卡上对应不同的人，哪怕各卡分到的形状完全一样，也不能像副本那样对梯度求平均。何况这里连形状都不完全一样，前两张卡各分到128745行，后14张各分到128744行。

正类落在另一台机器上怎么算？WebFace42M共2059906人，从0编号。假定第一台机器的全局`rank 0`读到了最后那个人的照片，label是2059905，对应的权重在第二台机器的`rank 15`上。每卡batch是256，16张卡先把4096张图的512维feature和label都`all_gather`齐。

`rank 15`拿着最后128744人，本地行号0到128743。配置里`sample_rate=0.2`，要抽25748行，本地最后一行128743因为命中了正类会被保留。按[抽样和重编号的代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L91-L163)，抽出的25748个行号会先排序再重编号，128743本来就是最大编号，排完自然还是最后一列，列号25747。这套配置的`margin_list=(1, 0, 0.4)`走的是[CosFace](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/losses.py#L40-L54)，于是只有`rank 15`会从这张照片第25747列的余弦值里减去0.4，其余15张卡不减，照常提供负类得分。顺便提一句，同一数据集上官方[8卡ViT-B配置](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/configs/wf42m_pfc03_40epoch_8gpu_vit_b.py#L8-L25)用的是0.3，主干和卡数都换了，单凭这两份配置可看不出0.3比0.2好。

跨卡传feature比传logits划算得多。按FP32算，4096个512维向量组成的矩阵只有8 MiB，`rank 15`本地那块4096×25748的logits已经约有402 MiB（这里说的是张量大小，不是链路流量）。有了前面收齐的feature和label，算softmax只要再做三次`all_reduce`，按样本分别求最大值、指数和、正确类别的概率。那402 MiB的logits从头到尾都留在本卡上。

反向传播时，各卡把自己那一份FC权重的梯度留下来。至于开头那张照片，16张卡都对它的feature求了导，得把这16份梯度加起来还给`rank 0`。InsightFace里用了多次`reduce`，下一节的校验代码用`reduce_scatter`做同一件事。再往前传，主干的参数梯度由DDP同步，最后各进程调一次`optimizer.step()`，各自更新主干和手里的那一份FC。

看[存盘代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/train_v2.py#L216-L229)时容易有个疑问，目录下有`model.pt`，怎么有时还多出16个`checkpoint_gpu_*.pt`？`rank 0`存下的`model.pt`只有主干权重，用来抽特征够了。如果还要接着训，记得在开跑前把`save_all_states`打开。这样才会每个rank各存一份，带上自己的FC分片和优化器状态，恢复时也照原来的分法读回来。

今年12月3日更新的[最早那篇Partial FC论文](https://arxiv.org/abs/2010.05222v5)在[新版表2](https://arxiv.org/pdf/2010.05222v5#page=6)里测了单机8张H800（ViT-S/16，BF16，AdamW，全局batch_size为2048，合成数据）。同样抽10%，拿每卡复制分类器的DP-PFC和按类分片的MP-PFC比，100万类时profiler记下的每步NCCL耗时分别是147.1 ms和213.0 ms，单看NCCL通信这一段，分片反而慢些。

类别升到3200万时反过来了，DP-PFC的NCCL耗时涨到1129.0 ms，MP-PFC只有158.3 ms。DP-PFC每步要跨卡同步复制分类器的梯度，类别越多通信越重，MP-PFC传的还是feature、label、每样本标量和feature梯度，卡数、batch大小和特征维度固定时，这部分数据量不随类别数膨胀。继续往上加，MP-PFC在6400万类还能跑，1.28亿类OOM，只切分不抽样和DP-PFC在6400万类就都OOM了。看到大家做压测时依然喜欢手动把`num_classes`往大了调，倒有种莫名的亲切感。

要是连单卡分到的那一份权重也塞不进显存，可以把没抽中的90%挪到内存里按需搬运，但这里有个并发小坑。假定这一步用到类别1、2、3，下一步要用3、4、5。为了掩盖内存到显存的拷贝耗时，趁GPU还在算当前步，另开一条CUDA stream提前把下一步要用的权重拷过来，这时候应该拷哪几行？

只能拷4和5，第3行千万别急着从内存拷。等当前步的`optimizer.step()`执行完，直接用显存里刚更新好的第3行就行，提前从内存拷过来，下一步用到的就是更新前的值。[新版的图5](https://arxiv.org/pdf/2010.05222v5#page=5)画的就是这套流水线。顺便留意一下前提，它假定没被选中的行本轮不更新，如果直接把整张大矩阵交给带weight decay的优化器，哪怕某行梯度全为0，参数也可能变。另外上面8张H800的压测，作者专门注明了权重和优化器状态都还留在显存里，并没有开启这项卸载。

如果想更彻底一点，压根不给每个人常驻一行FC权重，顺着上一节特征队列的思路，把同一个人的几张照片的feature做加权平均放进队列当临时类中心，队列满了就把最早的踢掉，这就是[AttFC](https://arxiv.org/abs/2503.06839)的做法。这个月另一篇做差分隐私微调的论文[FaceDiP](https://arxiv.org/abs/2612.19012)走得更远，直接用当前这一步采到的照片feature现算类中心，用完就扔。不过这套办法搬回上一节每人只有一张照片的场景，自己跟自己平均，又绕回原点了。

### Horovod、DDP 和 FSDP2

翻了翻自己当年留在[dist分支](https://github.com/bindog/pytorch-model-parallel/blob/0a9e94f168eea72e438afcf873013e333d42e5fa/train.py#L162-L183)上的代码，发现最后那个全连接层的变量名居然叫`part_fc`，再多敲三个字母就叫`partial_fc`了……可惜当时分给我多少个类别我就老老实实算多少个，一个都没少。

当时用的还是Apex，`model`和`part_fc`一块儿传给了`amp.initialize`，往下数几行，到了`model = DDP(model, delay_allreduce=True)`，就只剩下`model`了。现在看[TransFace](https://github.com/DanJun6737/TransFace/blob/fb6cd56d04c7ea525e328219f5d5066adac03ada/train.py#L73-L105)的代码，换成了PyTorch自带的DDP，这一点倒是没变。[CVLface](https://github.com/mk-minchul/CVLface/blob/308142aa50adf2e187711354f7524635d3414f1e/cvlface/research/recognition/code/run_v1/classifiers/partial_fc/__init__.py#L5-L18)干脆在Partial FC里面写了句`self.apply_ddp = False`。

说到多机训练，顺便查了一下Horovod。点开[项目主页](https://github.com/horovod/horovod)一看，名字后面多了个`(inactive)`，今年9月份就归档了。现在还有多少人在用，我就不得而知了。倒是以前用Horovod跑OpenCLIP的同学，升级到4.x得改一下启动脚本了。[迁移说明](https://github.com/mlfoundations/open_clip/blob/7d8fd0dac57c45b099a6bbf2190ff2abff9f003a/docs/MIGRATING_3_TO_4.md#L9-L12)里头一条就是删掉`--horovod`，剩下DDP和FSDP2两种选择。

既然[FSDP2](https://docs.pytorch.org/docs/2.16/distributed/fsdp.fully_shard.html)也能把参数切到8张卡上去，我那个`part_fc`是不是就可以删掉了？

还是前面1000万类的例子。假如最后一层就写成`nn.Linear(512, 10000000, bias=False)`，0号卡送进去128个feature，出来的自然是个128×1000万的矩阵。光靠自己手里那125万人的权重，剩下875万列哪儿来的？

FSDP2在算这一层之前，找另外7张卡要了875万人的权重（17.92GB），临到做矩阵乘法，0号卡上又凑齐了20.48GB。再看前面的模型并行，同样是找另外7张卡要东西，要的却是896个feature（1.75 MiB），加上自己的128个，乘完得到一个1024×125万的矩阵。

当然，如果主干网络的参数、梯度和优化器状态加起来就已经放不下了，光折腾最后一层也没用。比如[DINOv3](https://github.com/facebookresearch/dinov3/blob/6876159a11b4df116f30f667f8c9888617df0751/dinov3/fsdp/ac_compile_parallelize.py#L110-L122)把ViT的各个block挨个儿`fully_shard`了一遍，[Qwen3-VL-4B的微调脚本](https://github.com/QwenLM/Qwen3-VL/blob/96588727e44c78b25ba03ea03b8e12f7e64fd0da/qwen-vl-finetune/scripts/sft_qwen3_4b.sh#L8-L32)用的则是[DeepSpeed ZeRO-3](https://deepspeed.readthedocs.io/en/latest/zero3.html)。算到哪个block再把哪个block的参数凑齐，用完还可以再拆开。偏偏我们这里光一个`Linear`就有20.48GB……

至于上面两种做法各自算出来的logits，128×1000万，1024×125万，绕了半天居然都是5.12GB。后一个再用Partial FC抽10%，才降到512MB。

## 0x05 交叉熵分块与梯度缩放

再回到那5.12GB的logits。如果一个类别都不想少算，能不能不把整张logits矩阵存下来？

办法其实跟跨卡算softmax是一样的。把一行logits切成两段，各自算出局部最大值 $$m_1,m_2$$ 以及减去各自最大值后的指数和 $$s_1,s_2$$。记 $$m=\max(m_1,m_2)$$，把两段合起来的指数和就是

$$
s=s_1e^{m_1-m}+s_2e^{m_2-m}
$$

这样每行只要留两个标量就能接着扫下一段。碰到开头那种整段都是负无穷大的分块直接跳过，省得算出两个负无穷大相减。反向传播需要每项的softmax概率，那就再算一遍那一块矩阵乘法。当年写[显存优化那篇博客](/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/)时，我拿这套重算思路省过一个sigmoid，现在要省的是整个分类头的输出。

有意思的是，后来大语言模型词表越扩越大，也碰到了同样的问题。把图片换成token位置，类别换成词表里的词，矩阵乘法几乎不用改。[Cut Cross-Entropy](https://arxiv.org/abs/2411.09009)就是把最后一层矩阵乘法和交叉熵合在一起分块算，不再把整张logits写回显存。上面合并两段的公式本身是精确的，论文里反向传播时跳过一部分极小梯度属于另一项单独优化。

光算显存没意思，我拿刚才Colab上那张单卡T4跑了个合成数据的分类头对比。脚本里一次随机生成了20万个权重向量，前128个就是0x02那128个人的类中心，512个feature原封不动，用FP32算AM-softmax，参数依然沿用0.35和30。从归一化好的feature和权重出发，一路算到这两个矩阵的梯度为止，全用PyTorch现成算子拼出来，[代码放在这里](/assets/downloads/colab_ce.py)，表里扣掉了计算开始前已经占用的显存。

| 怎么算 | 额外峰值显存 | 一次前向加反向 |
| --- | ---: | ---: |
| 20万类一次算完 | 1562.50 MiB | 102.320 ms |
| 每次算2万类，反向时重算 | 430.73 MiB | 121.765 ms |
| 抽10%，对整个权重矩阵求导 | 508.97 MiB | 12.243 ms |
| 抽10%，只对抽出来的行求导 | 195.32 MiB | 10.227 ms |

先看前两行。loss相差不到0.00004，把分块算出来的feature梯度减掉全量版，求模再除以全量梯度的模，相对误差只有 $$3.56\times10^{-6}$$。多花了大约19%的时间，分块省掉了约72%的额外峰值显存。

比较意外的是第三行。明明扔掉了90%的类别，额外显存反倒比分块全算还多出将近80 MiB。原因就出在`w.index_select(0, ids)`这一行。对需要求导的完整权重矩阵`w`挑出2万行算完loss，假如调一下`backward()`，`w.grad`有多少行？还是20万行（脚本里用`torch.autograd.grad`返回的梯度张量形状也一样），光这一份完整梯度就先占了390.625 MiB。

第四行改成只对抽出来的那2万行求导，额外峰值显存才降到195.32 MiB。真拿去训练的话，还得自己负责把这2万行的更新写回整张权重表，表里没有计入这一步。

后两行都保留了全部正类，拿同一批抽出来的类别核对，loss、feature梯度和被抽中行的权重梯度都对得上。可跟第一行全量一比，抽一次样loss就从1.374569掉到了0.259038。要是现在有人跟我说他改了几行代码，训练快了好几倍、loss还降了一大截，我第一反应大概会先去翻一下他那个分母……

顺手再回头看一眼当年Demo里的`ModelParallelCrossEntropy`，那个为了省一次通信硬加出来的`compute_loss`开关，其实早就可以删掉了。

原来的[train.py](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/train.py#L50-L62)每10步才算一次loss，因为反向传播只需要softmax和label，打印loss还得跨卡把正确类别的概率收集起来。翻了一下[Partial FC的代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L177-L196)，也是先同步最大值，再同步指数和，最后再同步一次正确类别的概率。

其实最大值同步完以后，正确类别所在的那张卡手上已经有了 $$z_y-m$$，别的卡在对应位置填0，直接搭第二趟`all_reduce`的顺风车就行了。下面代码里`z`是本卡分到的几列logits，`y`是全局类别编号，`start`是本卡第一个类别的起始编号。这套按`start`直接相减找列号的写法，只适用于未采样、按连续区间切分类别的情形，如果像上一节那样做过抽样，就得先把正类编号重映射成抽样后的局部列号。

```python
m = z.amax(1)
dist.all_reduce(m, op=dist.ReduceOp.MAX)
shifted = z - m[:, None]
rows, = torch.where((start <= y) & (y < start + z.size(1)))
cols = y[rows] - start
target = torch.zeros_like(m)
target[rows] = shifted[rows, cols]
p = shifted.exp_()
stats = torch.stack((p.sum(1), target))
dist.all_reduce(stats, op=dist.ReduceOp.SUM)
total, correct = stats
loss = (total.log() - correct).mean()
```

第二趟每个样本多带了一个数，却少发起了一次通信。还有个顺带的好处，假定最大logit在0附近、正确类别的logit低到 $$-1000$$，先算概率会下溢成0，再取负对数就变成正无穷，上面直接做减法就能避开这个问题。当然这两次同步只覆盖了交叉熵前向，前面收集feature和label、反向汇总各卡对feature的梯度，还是照旧要做的。

这段逻辑放进自定义的`torch.autograd.Function`里。吸取了[2020年适配混合精度那次的惨痛教训](/blog/2020/04/12/model-parallel-with-apex/)，这次测backward时我特意把loss乘了个7再求导。7本身没什么玄机，只要不等于1就行，要是忘了乘上游传进来的`grad_output`，平时直接调`loss.backward()`根本发现不了。

如果懒得手写，PyTorch现在也已经内置了[loss_parallel](https://docs.pytorch.org/docs/2.16/distributed/tensor.parallel.html#torch.distributed.tensor.parallel.loss_parallel)。假定`shard`是按类别切分好的DTensor，各进程都有完整的整数label，调起来只要三行

```python
with loss_parallel():
    loss = F.cross_entropy(shard, y)
    (7 * loss).backward()
```

留意`backward`也要包在with块里面。另外`shard`传进去时已经是乘出来的那一块logits了，单靠调这个接口，前面那5.12GB并不会凭空消失。

我在CPU上起4个进程、走Gloo跑了一遍数值校验，拿未切分的`F.cross_entropy`当标准答案，手写版和调包版的loss以及各自分到的那一块logits梯度全都对上了。开头那组300万类算例也在同一个[测试脚本](/assets/downloads/parallel_ce.py)里，不需要准备数据集，直接跑就行。[^torch]

```bash
torchrun --standalone --nproc-per-node=4 parallel_ce.py
```

本来测到这里就准备收工了，结果翻到[partial_fc_v2.py最后几行](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L230-L260)时，又撞见一句看着很别扭的代码

```python
grad_out *= len(grad_list)
```

把feature梯度乘上显卡数，照理说单卡和八卡算出来的梯度应该一模一样，干嘛还要额外乘个8？我顺手在校验脚本里补了一组小测试，前面接一层最简单的`nn.Linear`并用[DistributedDataParallel](https://docs.pytorch.org/docs/2.16/generated/torch.nn.parallel.DistributedDataParallel.html)包起来，后面接按类别切分的AM-softmax。16个样本、12个类别分给4个进程，每个进程先算自己4个样本的feature，`all_gather`以后再算全部16个样本在自己那3个类别上的分数，跑出来结果如下

```text
feature grad x1: loss OK, FC grad OK, encoder grad ratio=0.2500
feature grad x4: loss OK, FC grad OK, encoder grad ratio=1.0000
```

还真得乘。原因一拆就明白，交叉熵求平均时，梯度已经按全局batch大小除过一次16了。反向传到feature这里，各卡的贡献用`reduce_scatter`求和，每个进程领回自己那4个样本的精确贡献。再往前传给`nn.Linear`时，4份参数梯度本来直接**相加**就对了，偏偏DDP很体贴地在进程间又求了一次平均，多除了一遍4。

如果干脆把loss乘以4去抵消行不行？看上面第一行输出就知道不行，FC层的梯度本来就是对的，改loss会把FC层搞错，所以这个4只能乘在分类头和主干之间。换一种loss归一化方式，或者改了DDP默认求平均的行为，这笔账就得重新算。

## 0x06 大模型的识别与检索效果

我在上次写triplet loss那篇文章的结尾提过，后来在自己的re-id数据上已经把triplet loss去掉了。现在多模态大模型这么强，直接给它两张照片，问它是不是同一个人，前面算了半天的分母、显存和梯度岂不是白忙活了？

还真有人这么测过。[ICASSP 2026的这篇文章](https://publications.idiap.ch/attachments/papers/2026/OtroshiShahreza_ICASSP_2026.pdf#page=3)把裁好的人脸两两送进一批多模态大模型，直接让模型答yes或no。从表1里挑几组配对准确率对比一下

| 模型 | LFW | AgeDB-30 |
| --- | ---: | ---: |
| Qwen2-VL-7B-Instruct | 93.28% | 66.03% |
| Qwen2.5-VL-32B-Instruct | 79.32% | 59.07% |
| IResNet-50（MS1MV2，AdaFace） | 99.83% | 98.28% |

这几个多模态模型按今天看已经不算最新，论文限于数据集许可也没测闭源商业模型。至于前面说的百万分之一，这张表看不出来，LFW总共只有3000对异人照片，错一对就到了三千分之一。

顺便把一个容易混淆的口径说清楚。假定1比1异人比对的误认率真做到了百万分之一，拿一张底库里不存在的人的照片去搜100万人的库，搜错的概率也是百万分之一吗？假设库里每人一张照片、挨个比一遍，每次误认概率都是百万分之一，把这100万个概率加起来得到的1，意思是**平均有1个人过了阈值**。至于有多大概率至少找出一个人，单靠每次百万分之一还推不出来，还得看这些分数之间的关系。NIST把[1:1](https://pages.nist.gov/frvt/html/frvt11.html)和[1:N](https://pages.nist.gov/frvt/html/frvt1N.html)拆成两套测试，一个按比对次数算，一个按查询次数算，正是因为口径不同。

至于本文标题里说的上亿类别，指的是训练集里有多少人，和上线以后检索库里存多少人又是两码事。

在这组测试里直接问yes/no还有不小差距，那如果换种用法，拿大模型来抽feature或者做微调呢？

先看分数融合。[这篇论文的表5](https://arxiv.org/pdf/2507.03541#page=5)在IJB-C上把FMR卡在 $$10^{-6}$$，WebFace12M训出来的AdaFace通过率是73.17%，BLIP2-O-6.7B单独拿来比只有61.89%。把两者的分数做个融合，到了 **85.81%**。单用差了十几个点，合起来又高出十几个点，谈不上谁把谁“秒杀”，反倒互补得挺明显。

再看微调。今年IJCB办了个[比赛](https://arxiv.org/pdf/2607.24422#page=8)，要求各队统一用同一个CLIP ViT-L/14，拿主办方给的合成人脸微调，看IJB-C上FAR为 $$10^{-5}$$ 时的通过率

| 方法 | 全量组 | 限量组 |
| --- | ---: | ---: |
| 原始CLIP | 25.23% | 25.23% |
| DMSTI-Neurotechnology | 87.42% | 60.49% |
| Idiap-BSP | 82.46% | 81.13% |

全量组有300万张合成人脸，限量组只有25万张。原始CLIP直接上场只有25.23%，微调完才升到80%以上。翻回[表2](https://arxiv.org/pdf/2607.24422#page=6)看两个冠军到底用了什么方案，全量组第一名放开整个图像编码器，配的是Sub-Center ArcFace（每人5个中心），限量组第一名用的是rsLoRA加CosFace。当然两队的数据增强和训练参数各不相同，单看这张表分不清具体哪一个trick占了大头，但最后那个分类损失还是老熟人。

要是直接把人脸模型本身做大呢？[LVFace](https://arxiv.org/pdf/2501.13420#page=8)同一页上有两张对照表。表3在Glint360K上把ViT-B换成ViT-L，IJB-C上 $$10^{-5}$$ 的通过率只从97.00%变成了97.02%。表4固定用ViT-B比较CosFace和CosFace+PCO，也就是先抽一部分负类训练，再借样本特征的统计值稳定类中心，最后恢复全量类别调整边界，成绩从96.15%涨到了97.00%。在这组实验里，在分类器和训练策略上下功夫，比单换个大一号的backbone实在得多。

至于triplet loss就更有意思了。我顺手翻了几篇基于视觉基础模型的re-id论文，[CLIP-ReID](https://arxiv.org/pdf/2211.13977#page=5)的公式(9)写得明明白白

$$
L_{\rm stage2}=L_{\rm id}+L_{\rm tri}+L_{\rm i2tce}
$$

今年4月的[SAGA-ReID](https://arxiv.org/pdf/2604.22190#page=5)继续在CLIP上做文章，翻到公式(7)，batch hard triplet loss还在。9月的[FM-ReID](https://arxiv.org/html/2609.36560v1)把主干换成了DINOv3，整图之外又抽了几个局部特征，后面接的照样是分类损失加batch hard triplet loss，在开头提到的Market-1501上不做re-ranking，表2报出了92.3%的mAP和96.1%的Rank-1（当然这并不说明去掉triplet loss就一定到不了这个数）。

跳出人脸和re-id看多模态检索大模型也是一样。今年的[Qwen3-VL-Embedding技术报告](https://arxiv.org/pdf/2601.04720#page=9)在检索训练里用的是InfoNCE，第一阶段要挖hard negative，还要用mask滤掉一批疑似false negative，第二阶段又把query和query、文档和文档之间的两两比较去掉了。

这么一圈看下来，当年删掉triplet loss那行代码倒是删得挺早，改进版softmax至今依然是人脸训练里的主力。但选谁和谁比、哪些样本长得像却不能当成负样本，这些麻烦事连训大模型的同学也没能绕开。倒是上次写那两篇博客时，想当调包侠只能调到`TripletMarginLoss`，如今连跨卡分片交叉熵都有官方接口了。真要说有什么东西被“秒杀”了，大概是我当年手写的那份Demo……

## 0x07 固定类中心与特征兼容性

之前那篇triplet loss文章里，我留过一个很朴素的念头。既然每次重训模型时FC层权重都是随机初始化的，新旧模型学出来的feature空间自然对不上。如果给每个类别提前固定好类中心，以后每次重训、哪怕新增了类别都沿用同一套坐标，新模型抽出来的query能不能直接去搜老模型提前建好的底库？真要行得通，模型升级时就能省掉把一亿张库图全重抽一遍的麻烦。

先找个小得不能再小的数据集把道理试出来，用的是[UCI手写数字](https://archive.ics.uci.edu/dataset/80/optical+recognition+of+handwritten+digits)，每张图8×8，连卷积层都省了，直接上两层全连接。

```python
model = nn.Sequential(nn.Linear(64, 64), nn.ReLU(), nn.Linear(64, 10))
w = torch.eye(10)[:classes]
scores = F.normalize(model(x)) @ w.T
loss = F.cross_entropy(16 * scores, y)
```

设定也很简单。老模型只学0、1、2、3四个数字，新模型多学4和5，两边各自从头训练。测试时建两个检索库，里面的测试图片两个模型都没学过，差别只在类别。一个库放0到3，这几个类别两边训练时都见过，另一个库放6到9，两边全都没学过。这和开头Market-1501的情况一样，训练时费了老大劲把751个人分开，真正拿去考的恰恰是**另外那750个人**。

检索方式是每张图轮流当query，在自己所在的库里找余弦相似度最高的一张，看数字对不对得上，**记得把图片自己剔除掉**。下面是固定one-hot类中心的一次结果，可以直接在页面里翻着看。

<figure class="demo triplet-demo" id="digits" hidden>
  <figcaption>
    <label for="digit-group">检索库</label>
    <select id="digit-group">
      <option value="1">6～9，两个模型都没学过</option>
      <option value="0">0～3，两个模型都学过</option>
    </select>
  </figcaption>
  <div class="digit-matches" aria-live="polite" aria-atomic="true"></div>
  <div class="digit-nav">
    <button type="button" id="prev-digit">上一张</button>
    <output for="digit-index"></output>
    <button type="button" id="next-digit">下一张</button>
  </div>
  <input type="range" id="digit-index" min="1" value="1" aria-label="选择查询图片" />
  <script type="application/json">{{ site.data.triplet.groups | jsonify }}</script>
</figure>
<script defer src="/assets/js/triplet.js"></script>

默认停在测试文件第7张图，是个6。老模型查老库，找到第1756张，是个6。新模型把库全重抽一遍再查，找到第67张，也是6。偷懒只给query换新模型去查老库，结果找出来第1326张，是个 **8**。[^digits]

单看一张6不算数，我把0到9的顺序循环轮换了10遍，比如第二轮老模型学1到4、新模型学1到6，依此类推，每种分法再换5对随机种子重跑，下面是[50组结果](/assets/downloads/fixed_centers.csv)的平均值。表里的“新查旧”表示query用新模型抽，底库依然保留老模型的feature。

| FC层的处理方法 | 见过，新查旧 | 没见过，新查旧 |
| --- | ---: | ---: |
| 各自随机初始化，参与训练 | 24.59% | 24.77% |
| 共用随机初值，参与训练 | 96.00% | 43.18% |
| one-hot初始化，参与训练 | 96.07% | 46.22% |
| 固定one-hot，不参与训练 | 96.23% | 46.10% |

先别盯着46.22%和46.10%分高下。光看最后一行，把每种分法的5次结果先平均，换一拨数字就能从34.59%晃到55.10%。

刚看到46.10%时我还怀疑是网络太小，压根分不清那四个没见过的数字。回查同一批实验记录才发现，在没见过的这4个数字上，老模型查老库有 **91.15%**，新模型查新库有 **91.17%**。两个模型单打独斗都分得挺明白，一混用就露馅了。反倒是左边“见过”这一列，连one-hot都不用，只要两个模型对同一类别共用一份随机初值，新查旧就已经有96.00%。

看一眼上面第二行代码`w = torch.eye(10)[:classes]`，就能举出一个反例。老模型的`w`只取单位矩阵的前4行，新模型也只用到前6行。假如只把老模型输出的第7维到第10维调换一下顺序，新模型保持不动，老模型向量的模不会变，和前4个类中心的内积也不会变，loss完全一样，老库里任意两个向量之间的内积也一样。偏偏新模型不知道老模型把这几维换过，拿新模型去查老库就对不上了。

这个反例只说明固定这些中心还给网络留出了未约束的自由度，并不代表实测掉点全由这一件事引起。真到了512维空间塞进上百万人的实际人脸训练里，想找这么几个空着的坐标轴可没这么容易。[实验代码](/assets/downloads/fixed_centers.py)放在这里，有兴趣的同学可以自己改着试。

这个问题后来有了个专门的名字，叫backward-compatible representation learning。[BCT](https://arxiv.org/abs/2003.11942)把老模型训好的分类器冻住拿过来，额外约束新模型抽出的feature也能被老分类器认出来。当年一门心思想把最后那个FC层切碎，训练完了赶快扔掉，反正上线以后用不到，按这套思路，如果还打算换模型又不想把整个库重算一遍，这个老分类器倒是可以先留着。

另一条路线还是在类中心和分类输出上做文章。[CoReS](https://arxiv.org/abs/2111.07632)预先把类中心安排在正单纯形的顶点上。今年6月的[这篇文章](https://arxiv.org/pdf/2606.12488#page=3)在特定前提下给出了证明，其中定理1假定模型更新后各类在球面上占据的区域会收缩，结论也成立在平均意义下。到10月份，又有人[直接拿两个分类器的logits或softmax输出做对齐](https://arxiv.org/abs/2610.29550)，连扩充类别后原本的单纯形跟着变化的情况也一并考虑进去了。

不过8×8的手写数字配上两层全连接毕竟太简单，而且上面四组用的都是分类损失。如果换成人脸照片，单独用triplet loss来训练呢？

## 0x08 人脸检索中的正交对齐实验

做验证其实不必非等攒够一亿张脸，40个人也足够在单卡T4上把现象跑出来。

我翻出了一个比我那两篇博客老得多的[人脸数据库](https://www.cl.cam.ac.uk/research/dtg/attarchive/facedatabase.html)，由AT&T Laboratories Cambridge在1992到1994年间拍摄，一共40个人，每人10张黑白照片，压缩包还不到4MB。

划分方式照着刚才的套路来。老模型学前16个人，新模型再加8个人凑成24人，剩下16个人两边都没见过。每个人先固定留出4张做测试，其余6张只在这个人参与训练时才拿出来。网络只用了两层卷积，输出40维feature，在Colab的单张T4上把新老模型各自从头训练一遍。[^faces]

这回我把当年删掉的triplet loss加了回来，并且专门留了一组彻底不要分类器，只用batch hard triplet loss训练。

先看纯triplet loss这一组在两边都没见过的那16个人上的表现。老模型查老库，第一名找对人的比例是 **92.34%**，新模型查新库也有 **91.72%**，可一旦拿新模型直接查老库，一下子就跌成了 **5.94%**。

这个5.94%到底有多差呢？16个人每人4张测试照，一共64张，拿掉自己还剩63张，里面只有3张属于同一个人。随便拿个随机数发生器从这63张里等概率挑一张，猜中的概率也有3/63，约为4.76%。

不改模型参数，也不动老库，先试着做一个正交变换，看看能找回来多少。老模型训练时用过的那16个人、每人6张，一共96张照片，新模型训练时同样用过，和测试集完全隔离。按同样的顺序把这96张照片分别用新老模型抽一遍feature，得到两个 $$96\times40$$ 的矩阵，新模型的记为 $$A$$，老模型的记为 $$B$$。现在想找一个正交矩阵 $$R$$ 让 $$AR$$ 尽量贴近 $$B$$。这就是经典的[正交Procrustes问题](https://docs.scipy.org/doc/scipy/reference/generated/scipy.linalg.orthogonal_procrustes.html)，写下来只有两行

```python
U, _, Vh = torch.linalg.svd(A.T @ B)
R = U @ Vh
```

限定正交矩阵，图的就是两个向量同时右乘 $$R$$ 之后内积不变。这样把新模型输出整体转一下，原本新模型查新库的成绩原封不动，拿新模型查老库时也只需要把query右乘对应的 $$R$$ 即可。

每次把这40个人的顺序循环移动8位，轮换5次，每次换两对随机种子。这样每种训练方法各有10对新老模型，每一对都单独求一个 $$R$$。下面仍然只看两个模型在训练和求变换矩阵时都没见过的那16个人。每次用64张照片轮流去查另外63张，前后加起来一共查了640次

| 训练方法 | 老查老 | 新查新 | 新查旧 | 对齐后 |
| --- | ---: | ---: | ---: | ---: |
| 随机初始化FC，参与训练 | 87.34% | 90.00% | 5.16% | 75.31% |
| 固定one-hot | 90.31% | 89.06% | 67.03% | 78.44% |
| 只用triplet loss | 92.34% | 91.72% | 5.94% | 80.00% |
| 固定one-hot加triplet loss | 92.81% | 89.53% | 55.94% | 75.78% |

还是看第三行。640次里面，新模型直接查老库，只找对了38次。把新模型抽出来的feature右乘相应的那个 $$40\times40$$ 的正交矩阵再去查，找对了512次。老库里面的feature一个都没改，两个模型的参数也一个都没改。

再对比第二行和第四行。在固定one-hot上加上triplet loss后，单模型“老查老”确实从90.31%涨到了92.81%，可不经对齐直接“新查旧”反倒从67.03%掉到了55.94%，连对齐后也略低一点。triplet loss到底有用没用，得先看你只在意单模型检索，还是准备拿新模型去查老库。

当然，这40个人轮换着翻来覆去用了好几遍，640次查询里重复出现了不少照片。离开这个小数据集，两个大网络之间的空间差异还能不能靠一个正交矩阵凑合一下，就不好说了，即使在这里，80.00%离新模型自己的91.72%也还差着一截。[实验代码](/assets/downloads/face_retrieval.py)和[每次命中的具体张数](/assets/downloads/face_retrieval.csv)都放在这里，方便复算。

当年写模型并行的Demo，费了老大劲，想把最后那个矩阵乘法拆开来算。结果这回好不容易把分类器给去掉了，又给自己加了个矩阵乘法……

## 0x09 选型与训练（省流版）
{: id="0x09-省流版"}

到2026年12月，做人脸验证可以先把triplet loss去掉。换成行人检索，这一行代码值不值得留，得看同一批照片怎么采、怎么比。

**人脸验证和检索**，先拿人脸专用的预训练iResNet-50跑基线，做好人脸对齐，抽512维L2归一化feature，用内积比对。自己训练选ArcFace或CosFace，默认不叠triplet loss。训练集和验证集按人分开，1:1场景固定误认率比通过率，1:N场景则在接近线上规模的库里定好阈值，用库外人测误报，用库内人比找对率。

**行人re-id**，可以直接微调DINOv3 ViT-B/16这类视觉大模型，配ID分类交叉熵。批采样按P×K组织，也就是每批取P个人、每人K张图，至少2人、每人至少2张。同一份预训练权重、同一种采样方法，其余参数也不动，分别跑一遍加和不加batch hard triplet loss的版本。验证集上mAP稳定提高，Rank-1也没掉，就把这项留下来。

**分布式框架**，在NVIDIA显卡上跑PyTorch，用`torchrun`起进程，NCCL做通信，主干网络交给DDP。主干的权重、梯度和优化器状态合起来单卡放不下，再考虑FSDP2或ZeRO-3。Horovod已归档，老任务可以先固定环境，新项目不建议再用。

**百万类人脸训练**，用InsightFace的`PartialFC_V2`按人切分分类器，单独放在DDP外面。`sample_rate=1`就是分片全算。只想省logits的显存、一个类别也不想少算，可以另做分块和反向重算。全算太慢，再参考WebFace42M的R100配置，先试0.2，保留所有正类，随机抽负类补足。拿0.1和0.3做对照，比每秒能跑多少张图、峰值显存和同一误认率下的通过率。分母都变了，训练loss就别拿来比了。

**老库换模型**，上线前把老查老、新查新和新查旧都跑出来。库里的feature不打算重抽，新查旧就得直接跟老查老比。上面40人单用triplet loss的小实验里，正交对齐把新查旧从5.94%提到了80%，看起来高了不少，可老模型查老库还有92.34%。就这组结果而言，只换查询端反倒少找对了人。

如果觉得本文对您有帮助，欢迎打赏我一杯咖啡钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)

[^random]: 这是用构造的特征和logits做的单样本实验，没拿Market-1501重新训练。原来估算人脸FC层显存用的是512维，GitHub上那个re-id Demo实际用的是256维。随机实验的种子为2019，代码在下文的`parallel_ce.py`里。

[^t4]: 这两组构造数据的实验共用0x05节的代码，Colab单张Tesla T4，PyTorch 2.14.1，CUDA 13.0。下文FC层的计时包括抽样，预热3次，每次计算完同步，取15次的中位数。额外显存用`torch.cuda.max_memory_allocated()`减去开始时已经分配的显存，输入和完整的权重矩阵等共391.63 MiB另算。未计入前面的网络、归一化、优化器和跨卡通信。这是单卡上分块与采样的对比，没有调用Cut Cross-Entropy的专用kernel。

[^queue]: 500是原文第3.2节举例用的batch大小。队列里的配对会重复用到同一张照片，这2.5亿个分数不能当成2.5亿次独立的测试。

[^gb]: 为了和原文保持一致，这里按1GB等于10亿字节计算。只算权重和一份logits，表格中的数字不能当成训练时的峰值显存。

[^torch]: 这组分片校验用PyTorch 2.11.0，在CPU上通过Gloo核对了类别分片交叉熵的数值和梯度，不涉及多机多卡吞吐测试。`loss_parallel`还是实验性接口。另一个容易混淆的接口是PyTorch 2.16文档里的[linear_cross_entropy](https://docs.pytorch.org/docs/2.16/generated/torch.nn.functional.linear_cross_entropy.html)，传入[分块选项](https://docs.pytorch.org/docs/2.16/generated/torch.nn.LinearCrossEntropyOptions.html)后可以沿batch维分块算普通线性层和交叉熵，默认的`options=None`走参考实现。要插入ArcFace一类针对正确类别的特殊处理，还得另外考虑。

[^digits]: 图片按[Alpaydin和Kaynak的原始数据](https://doi.org/10.24432/C50P49)重新绘制并附上检索结果，数据许可为[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原始训练集和测试集的书写者不重叠。示例为第0轮分组，随机种子0和1，两边分别训练25个epoch。下载[数据压缩包](https://archive.ics.uci.edu/static/public/80/optical+recognition+of+handwritten+digits.zip)后运行`python fixed_centers.py digits.zip`即可复算，`digits.zip`替换成下载的文件名。

[^faces]: 人和每个人的照片分别打乱一次。把92×112的灰度图宽高各缩小一半，逐张标准化。训练时一次把所有训练图片都送进去，Adam学习率0.001，走60步。分类用归一化以后乘16的内积做softmax，triplet用上文的余弦版本，margin为0.2，两项合用时直接相加。没有预训练。测试用的是每个人留出来的4张照片，在训练和求变换矩阵时都没有使用它们。正交矩阵可能包含镜像翻转，代码用CPU上的双精度SVD求解。
