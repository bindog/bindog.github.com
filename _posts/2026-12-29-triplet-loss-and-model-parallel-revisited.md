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

重新翻出以前写的[《为什么triplet loss有效？》](/blog/2019/10/23/why-triplet-loss-works/)和[《如何支撑上亿类别的人脸训练？》](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)，本来只是想看看这两个方向有没有被大模型给“秒杀”了。

结果翻到今年的一个人脸识别比赛，主办方干脆规定大家都用CLIP这个大模型。再一看两组第一名的训练方法，一个用了Sub-Center ArcFace，一个用了CosFace，最后还是要给每个人分配一个编号，做分类。行人重识别那边，前面抽特征的网络都换成DINOv3了，后面还跟着个triplet loss。看来这几位老熟人过得还不错。

倒是我自己，当年在模型并行那篇博客里说过这么一句话

> ……所以这个参数可以手动设定一个比较大的值，这样后几张显卡相当于在做无用功，不过用来测试效果还是可以的……

当年我给751个人硬凑了300万个类别，本来想测一下显存够不够，结果连训练的目标也给改了。

<!--more-->

## 0x00 类别数对 softmax 的影响

当时我在做行人重识别，也就是re-id。比方说同一个人从楼下进门，过了一会儿出现在楼道的另一个摄像头里，换了个角度，脸也看不清了，能不能从一堆行人的照片里把他找出来？

一般的做法是用神经网络把每张照片变成一串数，这串数就是照片的特征，下面还叫它feature。查人的时候，给两串数算一下相似度，按从高到低排个序就行了。训练的时候怎么让网络知道哪两串数应该比较像呢？

可以先让它做选择题。训练集里有751个人，就在网络最后接一个有751个输出的全连接层，简称FC。每个人在这一层里有一行自己的权重，拿照片的feature和这751行权重挨个儿算内积（对应位置的数相乘再加起来），得到751个分数，也就是下面说的logits。训练数据里给出照片上这个人的编号，叫做label。对这张照片来说，这个人就是正类，另外750个人叫做负类。

为了方便大家复现多卡显存不均衡的现象，当年我从项目里剥离了一个[Demo](https://github.com/bindog/pytorch-model-parallel/tree/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10)，推荐大家拿Market-1501跑一下。前面那个751就来自它的训练集，一共只有[751个人](https://proceedings.mlr.press/v95/zhang18b/zhang18b.pdf#page=7)。想要把4张GTX 1080 Ti的显存撑爆，最省事的办法就是给程序加个参数，硬把类别数改大。

```bash
python train.py --gpus=0,1,2,3 --data_path=/your/data/path \
    --num_classes=3000000 --am --model_parallel
```

这个参数在[代码](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/train.py#L93-L112)里直接决定最后FC层的输出维数。按类别切给4张卡，每张显卡[分到75万个类别](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/utils.py#L5-L12)，751个人的编号从0到750，全落在0号卡上，剩下3张卡从训练开始到结束，连一个正样本都捞不着。也就是说，无论拿哪张训练照片来问，正确答案都在0号卡上。

就拿0号卡上的一张照片来说。先让feature和每一行权重各自除以自己的长度，变成长度为1的向量，这就叫L2归一化，这时做内积得到的就是夹角的余弦值，越大越像。假定这张照片跟自己那一行算出来是0.75，跟其余各行算出来恰好都是0。

沿用当时[AM-softmax的参数](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/model.py#L86-L110)，`margin=0.35`，`scale=30`，先给正确答案扣掉0.35分，再把所有分数乘以30。明明知道是自己人，为什么还要扣分？这么一来，原先比别人高0.1分就能排第一，现在得高出0.35分以上才行。最后正确类别的logit为 $$30\times(0.75-0.35)=12$$，其余全为0。

如果只取最高分，12比0大，后面再添多少个0，第一名都是它。训练时用的交叉熵怎么算呢？先给每个分数取指数，再除以所有指数的和，这样每个类别都能分到一份概率，加起来正好是1。这一步就叫softmax。取出正确答案分到的概率，求个负对数就是交叉熵损失（loss），分到的概率越接近1，loss越小。假定一共 $$C$$ 个类别，正确答案（编号为 $$y$$）分到的概率为

$$
p_y=\frac{e^{12}}{e^{12}+(C-1)e^0}
$$

<link rel="stylesheet" href="/css/triplet.css?v=grad" />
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
  <div aria-live="polite" aria-atomic="true">
    <div class="ce-loss"></div>
    <div class="ce-gradient"></div>
  </div>
  <label class="ce-mask"><input type="checkbox" id="mask-extra" /> 把新增类别的得分设为 −∞</label>
</figure>

当类别数是751时，正确类别的概率为 **99.54%**，loss只有0.0046。把`num_classes`改成300万之后，同一张图片、同一个feature，前面751个类别的得分一分没动，正确类别依然排在第一位，概率却掉到了 **5.15%**，loss涨到了2.9670。

发现没有？**后面三张显卡一个正样本都没捞着，倒分走了71.14%的概率。** 明明算出来的全是0，怎么还能分到这么多？因为 $$e^0=1$$，每多算一个0，分母就多了个1。三张卡一共算了225万个0，合起来就有

$$
\frac{3\times750000}{e^{12}+2999999}\approx 0.7114
$$

那又怎么样，排在第一位的不还是他吗？

假如这张照片是用来做测试的，取第一名，确实没什么区别。偏偏它是拿来训练的。我们把交叉熵对正确类别的得分 $$z_y$$ 求个导，结果是 $$p_y-1$$。先把这个得分当作一个可以单独调节的数，做梯度下降时要减掉导数乘以学习率。导数是负的，减去一个负数，得分就往上走。照例把正确答案放在第0列，让PyTorch算一下。输出的三个数依次是类别数、loss和对正确类别得分的导数。

```python
import torch
import torch.nn.functional as F

for n in (751, 3_000_000):
    z = torch.zeros(1, n, dtype=torch.float64)
    z[0, 0] = 12
    z.requires_grad_()
    loss = F.cross_entropy(z, torch.tensor([0]))
    loss.backward()
    print(n, loss.item(), z.grad[0, 0].item())
```

```text
751      0.004597...   -0.004587...
3000000  2.966953...   -0.948540...
```

**照片没换，答案没错，光改了个`num_classes`，正确类别得分上的梯度绝对值就放大了约207倍。** 这个倍数只算到正确类别的logit为止。实际更新的是网络参数，梯度往前传时还得乘上各行权重，方向不同，还可能互相抵消。

再算一步，假如其余得分一直是0，想把正确类别的概率恢复到原来的99.54%，它得考多少分？负类从750个变成了2999999个，分子也得跟着放大差不多4000倍才行，取个对数就是

$$
12+\log\frac{2999999}{750}\approx20.29
$$

这下麻烦了，余弦相似度撑死了也就1，满分才 $$30\times(1-0.35)=19.5$$，**考满分都不够了**。固定这套参数，还想回到原来的概率，就得设法把负类得分往下压。交叉熵对每个负类得分的导数恰好就是它分到的概率，后面三张卡的负类得分虽然全是0，求出来的导数加在一起却有0.7114。**原本只想测测显存，结果网络还得费劲把这张照片和两百多万个凭空捏造出来的人分开。**

当然，把所有负类得分都设为0只是为了手算方便。我又照着Demo里的初始化方式试了一次，从 $$[-1,1]$$ 均匀采样再做归一化，生成了2,999,999个256维的权重向量，把输入固定成每一维都是 $$1/16$$ 的单位向量，正类得分依然取12。这次最大的负类得分到了9.252，正确类别的概率只剩 **0.93%**，后面三张卡合起来分到了74.30%。[^random]

当年要是真想让这两百多万列只占显存，别掺和训练，矩阵乘完、还没算softmax时加这么一行就行了。Python从0开始编号，第752列的下标是751。

```python
logits[:, 751:] = -torch.inf
```

这里假定300万列都在同一个矩阵里。换成开头4张卡的版本，每张卡只有自己那75万列。用`start`记本卡第0列在大矩阵里的下标，上面这一行就得写成

```python
logits[:, max(0, 751 - start):] = -torch.inf
```

0号卡从下标751开始改，另外三张卡从下标0开始改。接下来四张卡**合起来**算一次softmax。大家可以在上面先点300万，再把复选框勾上，loss又回到了0.0046。我也在程序里验了一遍，前751列的梯度和原来对得上，后面所有列的梯度全为0。

现在才叫做无用功。得分填0，每个类别给分母贡献1，填负无穷大，$$e^{-\infty}$$ 才等于0。

## 0x01 triplet loss 与 AM-softmax

还是刚才楼道里那个人。把他进门时的照片叫做Anchor，从另一个摄像头里找一张他的照片叫做Positive，再随便找个别人的照片叫做Negative。三张照片凑成一个三元组，也就是triplet。

训练时干什么呢？要求Anchor跟Positive的相似度比它跟Negative的相似度起码高出一截，这一截就叫margin。差多少补多少，够了就算了。比如margin取0.1，跟自己人比得0.75分，跟别人比得0.8分，差了0.15，loss就是0.15。把0.8换成0.6，loss就变成了0。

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

拿这两个式子对照着看，把triplet里的 $$p$$ 和 $$n$$ 换成两个人各自在FC里的那行权重 $$w_y$$ 和 $$w_j$$，中括号里正好就是 $$\Delta_j$$。以前是拿同一个人的另一张照片来比，现在是拿代表这个人的一个向量来比，这个向量也跟着网络一块儿训练。

这里有个很简单的区别。**把得分最高的那个负类多抄100遍，最难的那一个还是它，softmax的分母可是实打实地加了100项。**

如果我们只挑最难的那一个负类算triplet loss，得到的是 $$h=\max(0,\max_{j\ne y}\Delta_j)$$。而交叉熵对数里面一共有 $$C$$ 个正项，最大的一项就是 $$e^{sh}$$。把它们加起来，怎么着也得有最大那一项，撑死了是最大那一项的 $$C$$ 倍。两边取个对数再除以 $$s$$，就有

$$
h\leq \frac Ls\leq h+\frac{\log C}s
$$

固定类别数，$$s$$ 越大，交叉熵除以scale后就越接近上面的 $$h$$（这里用类权重替换了正负样本）。偏偏我当年干的事情正好反过来，把 $$s$$ 固定在30，拼命往上调 $$C$$ ……

套回开头那张照片。跟自己人比得0.75，跟所有别人比都是0，要求的margin只有0.35，绰绰有余。哪怕挑出最难的那个负类，也有 $$\Delta_j=-0.4$$，所以 $$h=0$$。按上面换成类权重的triplet loss算，已经没有梯度了。换成交叉熵，两百多万个负类一起往分母里挤，loss居然还有将近3。

这里有两处简化的地方要交代清楚。一是 $$w_y$$ 是分类器学出来的一个向量，未必等于这个人某一张具体照片的feature，这种拿代理向量代表一类样本的做法可以参考[Proxy-NCA](https://arxiv.org/abs/1703.07464)。二是上面取最大值只管了最难的负类，而像[batch hard triplet loss](https://arxiv.org/abs/1703.07737)还会同时在batch里给每个Anchor找一个最不像它的Positive。下面就动手挑一下。

## 0x02 批内难例挖掘与梯度累积

旧文里举过一个例子，每次往网络里送8个人的照片，每人4张，这32张合在一起就叫一个batch。固定一张做Anchor，还有3张自己人的照片和28张别人的照片，一共可以凑出84个三元组。

batch hard只要其中最难的那一个。拿我一张正脸做Anchor，剩下3张里两张正脸一张后脑勺，假如网络觉得那张后脑勺跟我最不像，就挑它。再从其他人里找一个跟我长得最像的。用刚才的余弦相似度来写，正样本取最小值，负样本取最大值。

实际写代码时不用套三层for循环，32张照片两两之间的相似度，一次矩阵乘法就全出来了。

```python
def batch_hard(features, labels, margin):
    x = F.normalize(features)
    sim = x @ x.T
    same = labels[:, None] == labels[None, :]
    pos = same.clone().fill_diagonal_(False)
    sp = sim.masked_fill(~pos, torch.inf).amin(dim=1)
    sn = sim.masked_fill(same, -torch.inf).amax(dim=1)
    return F.relu(sn - sp + margin).mean()
```

这里假定`labels`是一维的，batch里至少有两个人，每人起码两张照片，`margin`对应的就是上面的 $$m$$。`sim`的每一行对应一个Anchor。取最小值时把不相干的位置填成正无穷大，它就选不上了，取最大值时反过来。`F.relu`把所有负数截成0，正好对应前面的“够了就算了”。

顺带提醒一句，PyTorch自带的[TripletMarginLoss](https://docs.pytorch.org/docs/2.16/generated/torch.nn.TripletMarginLoss.html)默认用的是欧氏距离，少了个平方，直接调包算出来的数值会不一样。矩阵对角线上算的是一张照片跟它自己的相似度，这可凑不出两张照片，所以先用`fill_diagonal_`排除掉。

从最后一行也能看出来，一旦这个batch里所有三元组都满足间隔要求，`F.relu`输出全是0，当前batch的这项loss就给不出梯度。除了换着法子挖难例，也有人干脆顺势提高门槛，比如今年3月的[这篇论文](https://arxiv.org/abs/2603.26389)，每个epoch统计已经满足间隔的三元组占比，比例高到一定程度就把margin往上调。另一条路是别只挑一个Positive，像[Supervised Contrastive Learning](https://arxiv.org/abs/2004.11362)那样，把找到的每个Positive轮流放进分子，共用一个去掉自己的分母，再对这些负对数概率求平均。

这里藏着一个很容易写错的地方。显存小，一次只能放32张照片，我分16次算，每次算完把参数梯度留着加起来，最后调一次`optimizer.step()`更新参数。这就叫梯度累积。优化器倒是攒够了512张照片，**刚才那个`sim`矩阵从头到尾都只有32行32列**。

拿最简单的情况算一下。假定有两对图文，匹配的得分为2，不匹配的为1。按[CLIP](https://arxiv.org/abs/2103.00020)里从图找文的方向算交叉熵，整个batch一起算是

$$
\begin{pmatrix}2&1\\1&2\end{pmatrix}
\quad L=\log(1+e^{-1})\approx0.3133
$$

要是拆成两个batch，每次只送一对图文进去，第一次矩阵里就只有一个2，softmax完等于1，loss直接是0，第二次还是0，梯度累积一万次照样是0。被拆掉的恰好是矩阵里两个值为1的格子。**梯度可以累加，图片和文字从来没碰过面，漏掉的那次比较可累加不回来。**

换回刚才那组8×4的设定在GPU上试一下也一样。我在Colab上申请了一张T4，按上面的算法跑了一遍合成数据。为了省事连图片都没读，先随机生成128个单位向量当成128个人的类中心，每人再构造4个512维的feature，和自己类中心的余弦相似度全设为0.75，同一个人的4张挨着放，`margin`设为0.4。

一共512个Anchor，按不同分组大小拆开算，loss大于0的Anchor数量差了不少。每次取8个人、算16次，加起来一共 **16个**。每次取32个人、算4次，一共 **38个**。一次把128个人全拿过来算，变成了 **132个**。

把512张照片拆成16批，每张照片对应的3个Positive一直没动过，可供每个Anchor挑选的Negative却从508张变成了28张。**原来有132个Anchor的loss大于0，光是分了个组，其中116个的loss就变成了0。** 有些人长得再像，只要没分在一组，彼此就没打过照面。[^t4]

要想既省显存又不缩小负样本范围，[GradCache](https://aclanthology.org/2021.repl4nlp-1.31/)的思路挺巧妙。512张图片连同卷积层的中间结果一起存，显卡吃不消。只存最后的512个feature呢？每个512维，FP32，一共才1 MiB。那就先让这512个feature碰个面，把该比的都比完，等反向传播时再32张、32张地重算前面的网络。

```python
chunks = images.split(32)
with torch.no_grad():
    z = torch.cat([model(x) for x in chunks])

z.requires_grad_()
dz, = torch.autograd.grad(batch_hard(z, labels, 0.4), z)

optimizer.zero_grad()
for x, g in zip(chunks, dz.split(32)):
    model(x).backward(g)
optimizer.step()
```

关键在`model(x).backward(g)`这一行。模型第二次看到第1张照片时，哪怕跟它长得最像的那个人要到第512张才出现，这个信息也已经在`g`里面了。普通梯度累积做不到这一点。上面为方便起见假定两次算出来的feature一样。用了dropout要在重算时恢复各批的随机状态，BatchNorm按小批统计又跟整批不同，还得避免重复更新它的滑动统计量。

这其实跟我当年写过的[gradient checkpoint](/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/)是一个路子，都是拿重算换显存。要是batch大到连`x @ x.T`这张相似度矩阵都放不下，[Inf-CL](https://arxiv.org/abs/2410.17243)还会继续把相似度矩阵分块算。这个分块套路先记一下，等会儿算分类头时又要碰到。

## 0x03 单样本人脸训练与 QGap

顺着上面那8个人再往前推一步。假如往这个batch里新加一个人，偏偏这个人只有一张照片，还能多凑出几个三元组？

答案是 **96个**。第33张照片找不到自己的Positive，做不了Anchor。但前面32张照片各有3个Positive，每一对都可以拿这个新来的当Negative，正好是 $$32\times3=96$$。

所以这张照片放到上一节的`sim`矩阵里，**第33行算不了loss，第33列可千万别删**。要是别的Anchor选中了他做最难的Negative，恰好又没满足margin，反向传播时照样有梯度传到这张照片上。把`batch_hard`最后一行改一下就行了

```python
valid = pos.any(dim=1) & (~same).any(dim=1)
loss = F.relu(sn - sp + margin)
return loss[valid].sum() / valid.sum().clamp_min(1)
```

分母也只算找得到正负样本的Anchor。假如一个都找不到，这项loss就取0。

把规模再放大一点，假定新来了20万人，每人都只有一张照片。单独把这20万张拎出来，按需要两张不同照片的规矩，一个三元组也凑不出来。可要是掺进原有的多图训练集里，到底能不能帮上忙？

能。写这篇文章的时候，刚好翻到2026年12月22日放到arXiv上的[QGap这篇论文](https://arxiv.org/abs/2612.37919)。作者拿20万张单人照试了一下，即使先不加论文里新提出来的那项loss，误认率固定在百万分之一时，同一个人没被认出来的比例也从11.10%降到了10.65%。

不过论文里用的是分类的办法，给每个新来的人在FC里也分一行权重。先拿训好的模型给每张照片抽一遍feature，归一化后填到他那一行，作为初值。之后每次采到这张照片，就做随机数据增强再跟自己的权重向量算相似度，这样哪怕batch里没有他的第二张照片，也照样能算出正类得分，同时保证每个batch里两类数据都混在一起。

到这里一直在讲“谁跟谁最像”。如果拿它去做门禁，站在门口的人说自己是张三，机器要回答的是“到底是不是张三”。这两件事差在哪儿呢？

| 送去比对的照片 | 跟本人比 | 跟最像的另一个人比 |
| --- | ---: | ---: |
| 第一张 | 0.9 | 0.8 |
| 第二张 | 0.5 | 0.4 |

每一行都是自己人排第一，margin取0.05，两行的triplet loss全是0。现在给门禁设个阈值，分数够了就开门。要让第二张照片的主人进门，阈值最多只能设到0.5。可第一行有个冒名顶替的家伙得了0.8分，门早就给他开了。

**两次都把人找对了，偏偏找不到一个阈值，能把这四次比对全判对。** 这就是做检索和做验证时很容易混淆的地方。

今年10月的[这篇文章](https://arxiv.org/abs/2610.09863)讨论的就是这个错位。拿这4个分数算一遍，每张查询照片（query）各排各的，正确答案都排第一，平均精度均值（mAP）是100%。把所有配对混到一起排，两个正确答案排在第一和第三位。排到第一个时，前1个里对了1个。排到第二个时，前3个里对了2个。两次的精度取个平均，算出来的全局AP就只剩 $$(1+2/3)/2=83.33\%$$ 了。

实际做人脸验证还有个很棘手的地方，想专门挑出异人比对里得分最高的百万分之一，用来训练网络，单靠一个batch连分母都凑不够。假设一个batch有500张照片，两两比较去掉自己，哪怕500张全来自不同的人，也只有 $$500\times499/2=124750$$ 对。可以维护一个队列，把前面1000个batch的feature存下来。拿当前500张去和队列里50万张逐一算内积，一下就有了2.5亿个分数，去掉同人配对后挑出最高的百万分之一，大概对应250个最难的异人样本对。[^queue]

这种跨batch存旧特征的套路，2020年的[Cross-Batch Memory](https://arxiv.org/abs/1912.06798)就已经用过了，队列里存的是前面若干步抽出来的feature，期间模型的参数已经更新过了，反向传播也不会穿过队列去更新当时的网络。

顺手算一下，2.5亿个FP32的数要占1GB显存，可最后只用得上里面最大的250个。其实一段一段算就行了。**连自己这一段的前250名都排不进去，放到全体里面肯定更排不进去。**

下面只写挑出这250对的部分。`x`是当前500张照片的归一化feature，`bank`是队列里那50万张的，`y`和`bank_y`是各自的人员编号。这里假定至少有250对异人照片。

```python
k = 250
with torch.no_grad():
    best = x.new_empty(0)
    ids = y.new_empty(0)
    for start in range(0, len(bank), 8192):
        block = slice(start, start + 8192)
        s = bank[block] @ x.T
        s.masked_fill_(bank_y[block, None] == y, -torch.inf)
        vals, idx = s.flatten().topk(k)
        best, order = torch.cat([best, vals]).topk(k)
        ids = torch.cat([ids, idx + start * len(x)])[order]

row, col = ids // len(x), ids % len(x)
tail = (bank[row].detach() * x[col]).sum(1).mean()
```

原来那张50万行、500列的大表虽然没建出来，照样可以给里面每个格子编个号。第`i`行第`j`列就是`i * 500 + j`，最后一除一取余，谁跟谁长得像就都找回来了。前面挑下标用不着保留计算图，最后这250对重新算一遍内积，求个平均，反向传播就可以把这些特别容易认错的异人得分往下压。

为什么要费这个劲？回头看表里那两个异人，得了0.8分的已经把门骗开了，得0.4分的还差得老远。前面batch hard是**每一行**硬挑一个最像的负样本，哪怕这行里最像的那个人其实离得十万八千里。QGap则把挑难例的范围扩大了，把所有行的异人分数放到一起全局排序，分别取最高的十万分之一和百万分之一求平均，专门往下压这段尾部高分，同时把当前batch里离自己类中心最远的那20%正样本往上拉，最后叠在原来的CosFace loss上。这样一来，某一行可能一个负样本都不选，困难的那一行却可能被同时选中好几个。

看到这里我就在想，照前面triplet loss的写法，差值外面是不是还应该套一个`F.relu`？翻到QGap的第3.3节，作者还真试过。可惜用的是一个已经训练好的模型，几乎所有训练样本跟自己类中心的余弦相似度都比阈值高出了所要求的那段margin，这一项基本上就没什么梯度了……所以后来干脆直接用两边的差。

具体效果可以看[原文表1](https://arxiv.org/pdf/2612.37919#page=7)。作者先拿一个在MS1MV3上训好的ResNet-100，继续用MS1MV3混着那20万张单人单照训练，再留出10万人、每人4张照片做测试。用门禁的说法来讲，先把阈值调到外人试100万次平均只能混进去1次（误认率FMR为 $$10^{-6}$$），再看自己人有多大比例会被关在门外（拒认率FNMR），越低越好。

| 训练方法 | FNMR |
| --- | ---: |
| 不做后续训练 | 11.10% |
| 混合训练，只用CosFace | 10.65% |
| 混合训练，加上调过参的AnchorFace | 9.96% |
| 混合训练，加上QGap | 9.67% |

看头两行，可能有人会说，模型本来就没训够，接着多训几步说不定也能涨。[作者专门做了对照](https://arxiv.org/pdf/2612.37919#page=6)，光拿MS1MV3继续训练，比第二行差了0.51个百分点，补足训练步数也没有改善。看来这批单人照还真帮上忙了。

再看第二行和第四行，10.65%降到9.67%，换成刚才那个门禁，同样的误认率，自己人每来一万次能少吃98次闭门羹。

当然也要把实验前提看清。这批单人照是从WebFace42M里人为每人只留一张抽出来的，训练集做过重复身份合并，测试集的人虽然和训练集不重叠，数据来源却是同一套。换到IJB-B上，FMR取 $$10^{-5}$$ 时QGap反而落后于调过参的AnchorFace和单用CosFace的那一组。至于完全靠单张照片从头训练行不行，这组微调实验并没有回答。

## 0x04 分类器分片与 Partial FC

上一节还在想方设法多凑点负样本，一回到上千万类别的人脸训练，烦恼就反过来了，负样本多到显存根本塞不下。

接着算[2019年那篇模型并行博客](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)里留下的例子。给1000万人每人留一行512维的权重，用单精度浮点数（FP32）存，每个数占4个字节，最后一个FC层就得占1000万×512×4个字节，也就是20.48GB。把这张表按行切成8份，每张卡管125万人，只要2.56GB。当年我只算了权重这一块，紧跟着还有更大的一块开销。

假定每张卡跑128张图片。FC层以前负责抽feature的那部分网络叫做主干，每张卡都放一份一模一样的主干，各算各的128张，这叫数据并行。到了FC层，每张卡上只有八分之一的权重，这叫模型并行。

这就有个问题，0号卡上的一张照片，恰好是7号卡管的那个人的，怎么办？把照片送到7号卡上，从头再跑一遍卷积层？倒也不用，把已经抽好的那512个数发过去就行了。别忘了，除了找出正确答案，还要算softmax的分母，其余几张卡也得拿这张照片跟自己手里的125万人比一遍。

所以最终每张卡都得收齐8张卡抽出来的1024个feature，实际执行的矩阵乘法就是

$$
(1024\times512)\ (512\times1250000)
$$

输入端两个矩阵分别只占2MB多一点和2.56GB，乘完得到的logits单份就占了 **5.12GB**。而且这已经是8卡切分以后的数字了。

| 卡数 | 每卡FC权重 | 每卡一份logits |
| ---: | ---: | ---: |
| 4 | 5.12 GB | 5.12 GB |
| 8 | 2.56 GB | 5.12 GB |
| 16 | 1.28 GB | 5.12 GB |

**卡数翻一倍，每张卡管的人少了一半，要给这些人打分的照片却多了一倍。** 难怪乘完还是5.12GB。记每卡batch_size为 $$b$$，卡数为 $$k$$，总类别数为 $$C$$，每张卡要算的logits元素数就是

$$
\underbrace{bk}_{\text{行数}}\times
\underbrace{\frac Ck}_{\text{列数}}=bC
$$

$$k$$ 直接被约掉了。这里不变的是**每张卡**的batch_size，如果固定全局batch_size，加卡当然还是管用的。可要是把类别数改成标题里的一亿，用8张卡，每张卡光是权重和一份logits就分别是25.6GB和51.2GB，这还没算梯度、优化器状态以及前面主干网络的开销。[^gb]

面对这个瓶颈，[Partial FC](https://arxiv.org/abs/2203.15565)的办法很简单。既然125万个类别算不动，假设本卡上这轮batch出现过的正类有100个，先把这100个全留着，再从剩下的类别里随机抽124900个，凑够10%也就是12.5万列来做矩阵乘法，每卡logits就从5.12GB降到了512MB。

按照[InsightFace的实现](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L60-L104)，本卡命中的正类如果超过抽样预算，会把正类全部留下。而且`self.weight`依然存着本卡负责的**全部**类别，估算显存时可不能把整张表都乘以0.1。

把前后两步分开看就清楚了。**按类别切分，1000万个人分头算，算完一个都不少。再抽10%，这次真有900万人不参加了。** 这900万人原本要往softmax的分母里加多少东西，回头看看本文开头的例子就知道了。

### 采样比例与识别率

原来写triplet loss时千方百计做hard mining，生怕漏掉最像的那张脸，现在每步随机扔掉约九成负类，精度真不会崩吗？直接看[CVPR 2022论文的表1](https://arxiv.org/pdf/2203.15565#page=6)。同样用ResNet-50，看ICCV21-MFR里All那一列。还是把外人混进来的概率固定在百万分之一，这回表里报的是自己人能进去的比例，越高越好。

| 训练集 | 全部 | 抽10% | 抽30% |
| --- | ---: | ---: | ---: |
| WebFace4M | 86.25% | 85.76% | 86.85% |
| WebFace42M | 93.86% | 93.95% | 94.03% |

同样扔掉九成负类，第一行比全算低了0.49个百分点，第二行反倒高了0.09个百分点。两个训练集各自最好的结果都出在抽30%的那一列。

WebFace4M和WebFace42M里的4M、42M指的是图片数，人数大约分别是20万和200万。同样抽10%，前者每步只剩2万类，后者还有20万类，刚好赶上WebFace4M全量训练的类别数。所以只报一个“抽了10%”，还真看不出一次给这张照片找了多少个对手。要是再砍得狠一点，在WebFace4M上干脆只留batch里出现过的类别、同时把batch开到8K，指标就掉到了74.11%（不过这一组连batch_size也跟着改了）。

往深一层想，大规模人脸库里很难完全杜绝标错，万一同一个人的照片被拆成了两个不同ID，hard mining会非常敬业地把这个“最像”的负样本翻出来，硬逼着网络把他俩推开，随机采样反倒多了一点躲过去的运气。论文里也专门做过把同一个人拆成多个ID的噪声实验来印证这一点。

正样本这边也有类似的麻烦，如果某张照片糊得连自己都认不出，死磕最难的Positive反而带偏梯度。我们前面做L2归一化时随手丢掉了feature的模，[AdaFace](https://arxiv.org/abs/2204.00964)又把它捡了回来，拿模长粗略估计图像质量来动态调margin，清晰的照片多照顾难例，模糊的就别硬拧着来了。

[表6](https://arxiv.org/pdf/2203.15565#page=7)的吞吐对比也很直白。同样是8张V100、ResNet-100、200万类、batch_size为128，用上Partial FC后显存从18.9GB降到11.8GB，吞吐从每秒2463张提到3552张。下面1000万类那一组从502张提到2497张，快了将近5倍，不过那组换成了合成数据，batch_size也从16提到了64。

### 两机16卡的 Partial FC

当年写模型并行Demo时，单机上还用着`nn.DataParallel`，到了多机多卡这条路就走不通了。看InsightFace里arcface_torch的两机16卡[启动示例](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/README.md#L37-L55)、WebFace42M的[R100配置](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/configs/wf42m_pfc02_16gpus_r100.py#L8-L25)和[训练脚本](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/train_v2.py#L95-L132)，在两台机器上各运行一遍下面这条命令。先把配置里的训练集路径改好，`MASTER_ADDR`填第一台机器的内网地址，`NODE_RANK`两边分别填0和1。

```bash
torchrun --nnodes=2 --nproc-per-node=8 --node-rank="$NODE_RANK" \
    --master-addr="$MASTER_ADDR" --master-port=12581 \
    train_v2.py configs/wf42m_pfc02_16gpus_r100
```

每台机器起8个进程，每个进程管一张显卡。卡之间传数据用NCCL。最容易弄混的是这里有两套编号，都是从0开始数的。第二台机器的第一张卡，在本机排第0，放在两台机器里排第8。选显卡用本机编号`LOCAL_RANK`，给FC分配类别用全局编号`RANK`。这里要是也用了`LOCAL_RANK`，两台机器就都去算前一半的人了……

训练脚本用PyTorch的`DistributedDataParallel`把主干包了起来，下面简称DDP。16张卡放着同一套主干参数，可每张卡看到的照片不同，各算各的梯度，更新一次，岂不就有了16套不同的模型？所以DDP要把对应参数的梯度求个平均，大家用同一份结果去更新。

那`PartialFC_V2`为什么要单独放在DDP外面？WebFace42M有2059906个人，前两张卡各分到128745行，后14张各分到128744行。单看前两张卡，连矩阵的形状都一样。可0号卡的第0行是第0个人，1号卡的第0行是第128745个人。这两个人八竿子打不着，怎么能把他们的梯度平均一下呢？

再跟着一张照片走一遍。假定第一台机器的全局`rank 0`读到了最后那个人的照片，label是2059905，对应的权重在第二台机器的`rank 15`上。每卡batch是256，16张卡各自算出256个feature，再调用`all_gather`，把每张卡手里的feature和label发给所有卡。这样每张卡上都有了同样的4096个feature和4096个label。

`rank 15`拿着最后128744人，本地行号0到128743。配置里`sample_rate=0.2`，要抽25748行，本地最后一行128743因为命中了正类会被保留。按[抽样和重编号的代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L91-L163)，抽出的25748个行号会先排序再重编号，128743本来就是最大编号，排完自然还是最后一列，列号25747。这套配置的`margin_list=(1, 0, 0.4)`走的是[CosFace](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/losses.py#L40-L54)，于是只有`rank 15`会从这张照片第25747列的余弦值里减去0.4，其余15张卡不减，照常提供负类得分。

把这几步抽出来写一下。`weight`是本卡那一份权重，`start`是它第一行对应的全局编号，`features`和`labels`分别是刚才收齐的4096个feature和label。这套配置里scale取64。先给每一行发一个0到1之间的随机数，把正类的随机数统统改成2，再取最大的那一批，正类就一个都漏不掉了。

```python
local = labels - start
hit = (local >= 0) & (local < len(weight))
pos = local[hit].unique()
k = max(1, int(len(weight) * 0.2), len(pos))
r = torch.rand(len(weight), device=weight.device)
r[pos] = 2
ids = r.topk(k).indices.sort().values

target = torch.full_like(labels, -1)
target[hit] = torch.searchsorted(ids, local[hit])
scores = F.normalize(features) @ F.normalize(weight[ids]).T
scores[hit, target[hit]] -= 0.4
logits = scores * 64
```

`searchsorted`干的就是前面把128743变成25747这件事。`target`里留着−1的照片，正确答案在别的卡上。这种照片在本卡上不用扣掉那0.4分，**可得分照算，照样要加进分母**。绕了一圈，又回到开头那三张显卡了。

顺便提一句，同一数据集上官方[8卡ViT-B配置](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/configs/wf42m_pfc03_40epoch_8gpu_vit_b.py#L8-L25)用的是0.3，主干和卡数都换了，单凭这两份配置可看不出0.3比0.2好。

跨卡传feature比传logits划算得多。按FP32算，4096个512维向量组成的矩阵只有8 MiB，`rank 15`本地那块4096×25748的logits已经约有402 MiB（这里说的是张量大小，不是链路流量）。还有个问题，16张卡各自只算出一部分分数，难道得把这16块大矩阵再拼回来？

拿其中一张照片来说。每张卡先报出自己这部分的最高分，16个数里再挑出最高的一个。大家把分数都减去这个数再算指数，防止数值太大溢出。接着每张卡在本地把指数加起来，再把16个和加在一起，softmax的分母就有了。最后，只有管这张照片正类的那张卡报出正确答案的概率，其余15张报0，求个和就行。

这种每张卡出一个数，求出最大值或总和以后大家都能拿到结果的操作叫`all_reduce`。实际是4096张照片一块儿报，一共3趟。**402 MiB的分数在本卡放着就行了，一张照片每趟只报一个数。**

反向传播时，各卡把自己那一份FC权重的梯度留下来。至于开头那张照片，16张卡都对它的feature求了导，得把这16份梯度加起来还给`rank 0`。InsightFace里用了多次`reduce`，每次把和送回指定的卡。下一节的代码用`reduce_scatter`，把4096张照片的梯度分别求和，按原来的顺序每卡领回256份。再往前传，主干的参数梯度由DDP同步，最后各进程调一次`optimizer.step()`，各自更新主干和手里的那一份FC。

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

PyTorch还有个全分片数据并行的实现，叫[FSDP2](https://docs.pytorch.org/docs/2.16/distributed/fsdp.fully_shard.html)，平时可以把参数、梯度和优化器状态都切成8份，各自存一份。既然参数也能切，我那个`part_fc`是不是就可以删掉了？

还是前面1000万类的例子。假如最后一层就写成`nn.Linear(512, 10000000, bias=False)`，0号卡送进去128个feature，出来的自然是个128×1000万的矩阵。光靠自己手里那125万人的权重，剩下875万列哪儿来的？

FSDP2在算这一层之前，找另外7张卡要了875万人的权重（17.92GB），临到做矩阵乘法，0号卡上又凑齐了20.48GB。再看前面的模型并行，同样是找另外7张卡要东西，要的却是896个feature（1.75 MiB），加上自己的128个，乘完得到一个1024×125万的矩阵。

所以同样是切成8份，**FSDP2在做这次乘法前要补齐的是权重，我们当年要补齐的是feature。** 这就是我那个`part_fc`暂时还删不掉的原因。

当然，如果主干网络的参数、梯度和优化器状态加起来就已经放不下了，光折腾最后一层也没用。比如[DINOv3](https://github.com/facebookresearch/dinov3/blob/6876159a11b4df116f30f667f8c9888617df0751/dinov3/fsdp/ac_compile_parallelize.py#L110-L122)把ViT的各个block挨个儿`fully_shard`了一遍，[Qwen3-VL-4B的微调脚本](https://github.com/QwenLM/Qwen3-VL/blob/96588727e44c78b25ba03ea03b8e12f7e64fd0da/qwen-vl-finetune/scripts/sft_qwen3_4b.sh#L8-L32)用的则是[DeepSpeed ZeRO-3](https://deepspeed.readthedocs.io/en/latest/zero3.html)。算到哪个block再把哪个block的参数凑齐，用完还可以再拆开。偏偏我们这里光一个`Linear`就有20.48GB……

至于上面两种做法各自算出来的logits，128×1000万，1024×125万，绕了半天居然都是5.12GB。后一个再用Partial FC抽10%，才降到512MB。

## 0x05 交叉熵分块与梯度缩放

Partial FC抽10%，每张卡只需要算512MB的logits。如果一个类别都不想少算，也只给512MB的地方放logits呢？

分10次算。打个比方，还是开头那一行300万个数，算交叉熵只要知道正确类别的分数和分母，没谁规定要把300万个数都摆在桌子上，才能把它们加起来。麻烦在于前面为了防止指数溢出，先减掉了这一行的最大值。头一段算完以后才发现，最大值在第二段，头一段岂不白算了？

也不用重来。两段各自算出局部最大值 $$m_1,m_2$$ 以及减去各自最大值后的指数和 $$s_1,s_2$$。记 $$m=\max(m_1,m_2)$$，把两段合起来的指数和就是

$$
s=s_1e^{m_1-m}+s_2e^{m_2-m}
$$

比如第一段的最大值是8，第二段是12，第一段里所有的分数就都少减了4。把第一段的和乘以 $$e^{-4}$$，这笔账就平了。拿PyTorch来写，`logsumexp`就是求指数和再取对数，`logaddexp`可以把两段的结果接起来。下面假定`blocks`每次算出一块已经扣过margin、乘过scale的logits。

```python
log_denom = None
with torch.no_grad():
    for z in blocks:
        part = z.logsumexp(dim=1)
        log_denom = part if log_denom is None else torch.logaddexp(log_denom, part)
```

到这里每行只存了一个数，算loss再减去正确类别的得分就可以了。上面特意加了`no_grad`，要不然为了求导，前面的分块又让PyTorch给存下来了。反向传播需要每个分数的概率，就把这一块的矩阵乘法再算一遍，`(z - log_denom[:, None]).exp()`就是它在**全部类别**里的概率。只要正确类别还在，整段都是负无穷大的分块对分母也就没有贡献。当年写[显存优化那篇博客](/blog/2020/05/20/optimize-training-memory-by-op-fusion-gradient-checkpoint/)时，我拿这套重算思路省过一个sigmoid，现在要省的是整个分类头的输出。

有意思的是，后来大语言模型词表越扩越大，也碰到了同样的问题。把图片换成token位置，类别换成词表里的词，矩阵乘法几乎不用改。[Cut Cross-Entropy](https://arxiv.org/abs/2411.09009)就是把最后一层矩阵乘法和交叉熵合在一起分块算，不再把整张logits写回显存。上面合并两段的公式本身是精确的，论文里反向传播时跳过一部分极小梯度属于另一项单独优化。

光算显存没意思，我拿刚才Colab上那张单卡T4跑了个合成数据的分类头对比。脚本里一次随机生成了20万个权重向量，前128个就是0x02那128个人的类中心，512个feature原封不动，用FP32算AM-softmax，参数依然沿用0.35和30。从归一化好的feature和权重出发，一路算到这两个矩阵的梯度为止，全用PyTorch现成算子拼出来，[代码放在这里](/assets/downloads/colab_ce.py)，表里扣掉了计算开始前已经占用的显存。

| 怎么算 | 额外峰值显存 | 一次前向加反向 |
| --- | ---: | ---: |
| 20万类一次算完 | 1562.50 MiB | 102.320 ms |
| 每次算2万类，反向时重算 | 430.73 MiB | 121.765 ms |
| 抽10%，对整个权重矩阵求导 | 508.97 MiB | 12.243 ms |
| 抽10%，只对抽出来的行求导 | 195.32 MiB | 10.227 ms |

先看前两行，20万个类别该算的全算了。loss相差不到0.00004，把分块算出来的feature梯度减掉全量版，求模再除以全量梯度的模，相对误差只有 $$3.56\times10^{-6}$$。多花了大约19%的时间，分块省掉了约72%的额外峰值显存。

再看第三行，明明少算了90%的类别，额外显存反倒比分块全算还多了将近80 MiB。把后面的矩阵乘法、softmax、交叉熵统统换成一个`sum`，问题就出来了。假定`w`有20万行、每行512个数，`ids`是抽中的2万个行号。

```python
w = w.detach().requires_grad_()
part = w.index_select(0, ids)
dw, = torch.autograd.grad(part.sum(), w)
print(dw.shape)                         # [200000, 512]

part = part.detach().requires_grad_()
dp, = torch.autograd.grad(part.sum(), part)
print(dp.shape)                         # [20000, 512]
```

大家注意看，前后两次加起来的是同一批数，区别在于跟谁求导。第一回问的是`w`里面每个数对结果有多大影响。PyTorch倒也老实，剩下18万行没用上，给我逐行填了个0。**梯度为0也得占显存**，整个`dw`占了390.625 MiB，光存那些0就要351.56 MiB。

第四行按后面那种写法，只对抽出来的2万行求导，额外峰值显存才降到195.32 MiB。这里的`detach()`把它跟大矩阵断开了，真拿去训练还得自己把更新写回原来的行号，表里的计时没算这一步。

后两行用同一批抽出来的类别核对过，loss、feature梯度和被抽中行的权重梯度都对得上。可跟第一行全量一比，loss从1.374569掉到了0.259038。**这时候连一次`optimizer.step()`都没调，loss已经降了81%**。要是现在有人跟我说他改了几行代码，训练快了好几倍，loss还降了一大截，我第一反应大概会先去翻一下他那个分母……

显存算完了，再来省一次通信。顺便把当年Demo里那个`compute_loss`开关给删了。

原来的[train.py](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/train.py#L50-L62)每10步才算一次loss，因为反向传播只需要softmax和label，打印loss还得跨卡把正确类别的概率收集起来。翻了一下[Partial FC的代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L177-L196)，也是先同步最大值，再同步指数和，最后再同步一次正确类别的概率。

这里再看一眼交叉熵的公式。所有得分都减去最大值 $$m$$，把分子的对数拆出来，就有

$$
L=\log\sum_j e^{z_j-m}-(z_y-m)
$$

最大值同步完以后，正确类别所在的那张卡手上已经有了 $$z_y-m$$，别的卡在对应位置填0，直接搭第二趟`all_reduce`的顺风车就行了。下面用FP32来算，`z`是本卡分到的几列logits，`y`是全局类别编号，`start`是本卡第一个类别的起始编号。这套按`start`直接相减找列号的写法，只适用于未采样、按连续区间切分类别的情形，如果像上一节那样做过抽样，就得先把正类编号重映射成抽样后的局部列号。

```python
import torch.distributed as dist

class ParallelCE(torch.autograd.Function):
    @staticmethod
    def forward(ctx, z, y, start):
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
        ctx.save_for_backward(p.div_(total[:, None]), rows, cols)
        return (total.log() - correct).mean()

    @staticmethod
    def backward(ctx, grad_output):
        probs, rows, cols = ctx.saved_tensors
        scale = grad_output / len(probs)
        grad = probs * scale
        grad[rows, cols] -= scale
        return grad, None, None
```

第二趟每个样本多带了一个数，却少发起了一次通信。还有个顺带的好处，假定最大logit在0附近、正确类别的logit低到 $$-1000$$，先算概率会下溢成0，再取负对数就变成正无穷，上面直接做减法就能避开这个问题。当然这两次同步只覆盖了交叉熵前向，前面收集feature和label、反向汇总各卡对feature的梯度，还是照旧要做的。

平时用PyTorch，写完loss，调一下`loss.backward()`，框架自己就能把梯度算出来。这里我把跨卡的运算包进了`torch.autograd.Function`，所以反向传播也得自己写。看上面最后几行，`probs`是各个类别分到的概率，正确答案那一项再减个1，恰好就是开头算出207倍的那个导数。因为前向对整个batch取了平均，这里还要除以样本数。

吸取了[2020年适配混合精度那次的惨痛教训](/blog/2020/04/12/model-parallel-with-apex/)，这次测backward时我特意把loss乘了个7再求导。如果外面调的是`(7 * loss).backward()`，传进来的`grad_output`就是7，所有梯度都得跟着放大7倍。平时直接调`loss.backward()`，传进来的这个数永远是1，漏乘了也发现不了。

如果懒得手写，PyTorch现在也已经内置了[loss_parallel](https://docs.pytorch.org/docs/2.16/distributed/tensor.parallel.html#torch.distributed.tensor.parallel.loss_parallel)。假定`shard`是按类别切分好的DTensor，各进程都有完整的整数label，用法如下

```python
from torch.distributed.tensor.parallel import loss_parallel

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

乍一看两行的loss都对，FC的梯度也都对，**偏偏第一行里，负责抽feature的整个网络只拿到了应有梯度的四分之一**。光盯着训练日志里的loss，压根发现不了。

假定这层`nn.Linear`只有一个参数，16张照片各自给它贡献的梯度都是1，取平均数，答案自然还是1。我们算交叉熵时已经除过16，每个进程领回4张照片的梯度，合起来是4/16。4个进程的结果加起来刚好等于1。偏偏DDP默认又把这4份结果求了一次平均，得，变成了1/4。

于是就有了开头那个乘法。下面几行在收集feature的那个`GatherBatch`的`backward`里。`grad`是本卡负责的类别对全部16张照片的feature算出来的梯度，`reduce_scatter_single`先把各卡的贡献相加，再按照片分回去。

```python
from utils import reduce_scatter_single

def backward(ctx, grad, unused):
    size = dist.get_world_size()
    local = grad.new_empty(len(grad) // size, grad.size(1))
    reduce_scatter_single(local, grad.contiguous())
    return local.mul_(size), None
```

为什么不干脆`(4 * loss).backward()`？FC层那份梯度本来就是对的，这下又给它乘大了4倍。所以只在梯度从FC往主干传的时候补这个4。换一种loss归一化方式，或者改掉DDP默认求平均的行为，这笔账就得重新算。

写到这儿，索性把当年那个[Demo](https://github.com/bindog/pytorch-model-parallel)也改了一下。[分类器](https://github.com/bindog/pytorch-model-parallel/blob/9044d5204b7a079ec7097546365955855b1a7f82/model.py#L20-L63)可以抽样，[交叉熵](https://github.com/bindog/pytorch-model-parallel/blob/9044d5204b7a079ec7097546365955855b1a7f82/cross_entropy.py)不用再造一个几百万列的one-hot标签，[主干和FC之间的几行代码](https://github.com/bindog/pytorch-model-parallel/blob/9044d5204b7a079ec7097546365955855b1a7f82/utils.py#L24-L37)也放上去了。老版本PyTorch里上面那个函数叫`reduce_scatter_tensor`，两种写法都能跑。进到项目目录，装好PyTorch，用CPU就可以试

```bash
torchrun --standalone --nproc-per-node=2 train.py --cpu --am --model-parallel --sample-rate 0.2
python -m unittest
```

第一条命令随机构造数据跑3个batch。我这里第一步的loss是16.88，去掉`--sample-rate 0.2`再跑一次，变成了18.50。差了1.62，跟 $$\log 5$$ 还挺接近。倒也好解释，这批随机数据里各个负类的得分分布差不多，抽完样，分母里的项数只剩下约五分之一。**参数一次都还没更新，loss就已经小了1.62，显然不能说模型学得更好了。**

所以第二条命令拿完整的矩阵乘法做对照时，要把两边的权重、输入和抽中的类别都对齐，再来核对loss、主干梯度和FC梯度。

## 0x06 大模型的识别与检索效果

我在上次写triplet loss那篇文章的结尾提过，后来在自己的re-id数据上已经把triplet loss去掉了。现在多模态大模型这么强，直接给它两张照片，问它是不是同一个人，前面算了半天的分母、显存和梯度岂不是白忙活了？

还真有人这么测过。[ICASSP 2026的这篇文章](https://publications.idiap.ch/attachments/papers/2026/OtroshiShahreza_ICASSP_2026.pdf#page=3)把裁好的人脸两两送进一批多模态大模型，直接让模型答yes或no。从表1里挑几组配对准确率对比一下

| 模型 | LFW | AgeDB-30 |
| --- | ---: | ---: |
| Qwen2-VL-7B-Instruct | 93.28% | 66.03% |
| Qwen2.5-VL-32B-Instruct | 79.32% | 59.07% |
| IResNet-50（MS1MV2，AdaFace） | 99.83% | 98.28% |

看看AgeDB-30这一列。假如各拿100对人脸来比，按表里的准确率折算，用AdaFace训练的人脸模型大约错2对，第一行的Qwen2-VL大约错34对。**就这批模型而言，直接问大模型“是不是同一个人”，还真替不了那个专门抽人脸feature的小网络。**

这几个多模态模型按今天看已经不算最新，论文限于数据集许可也没测闭源商业模型。顺便提醒一句，配对准确率把同人认错、异人认错两种错误都算了进去，光看99.83%可推不出前面那个门禁的误认率。LFW总共只有3000对异人照片，错一对就到了三千分之一。

还有个挺有意思的问题。假定两张不同人的照片，误认率真做到了百万分之一。现在来了一个底库里压根没有的人，让他去搜一个有100万人的库，搜错的概率也是百万分之一吗？

一人一张照片，挨个比一遍。门禁核对他声称的那个身份，只给了系统一次认错的机会。现在他就站在这儿没动，**一次查询，系统已经有了100万次认错的机会**。

每次比对的误认率都是百万分之一，加起来是1，意思是平均有1个人过了阈值。假定这100万次比对互相独立，可以先算一个人也没过线的概率，再拿1去减

$$
1-(1-10^{-6})^{1000000}\approx63.21\%
$$

一边是百万分之一，一边是63.21%，两个数可以同时成立。当然，100万次都用了同一张查询照片，实际得分未必独立，这个63.21%不能拿去当线上误报率。NIST把[1:1](https://pages.nist.gov/frvt/html/frvt11.html)和[1:N](https://pages.nist.gov/frvt/html/frvt1N.html)拆成两套测试，一个按比对次数算，一个按查询次数算，正是因为口径不同。检索系统要测这个数，可以专门找一批库里没有的人来查，按查询次数记账，一次查询只要有人过线，就算一次误报。

至于本文标题说的上亿类别，指的是训练时FC有多少行。上线以后把FC扔掉，拿主干给底库里的照片抽feature，底库爱放多少人放多少人。训练时把751个人分开，完全可以拿来搜另外100万人，效果好不好还得另测。

在这组测试里直接问yes/no还有不小差距，那如果换种用法，拿大模型来抽feature或者做微调呢？

先看分数融合。拿同一对人脸，让两个模型各打一次分，再把两个分数合起来判断。[这篇论文的表5](https://arxiv.org/pdf/2507.03541#page=5)在IJB-C上把FMR卡在 $$10^{-6}$$，WebFace12M训出来的AdaFace通过率是73.17%，BLIP2-O-6.7B单独拿来比只有61.89%。把两者的分数做个融合，到了 **85.81%**。单独上场比AdaFace低了11.28个百分点，拉来跟AdaFace搭伙，反倒让它多通过了12.64个百分点。

再看微调，也就是拿一个现成的模型，给它人脸照片接着训练。今年IJCB办了个[比赛](https://arxiv.org/pdf/2607.24422#page=8)，要求各队统一用同一个图文预训练模型CLIP ViT-L/14，拿主办方给的合成人脸微调，看IJB-C上FAR为 $$10^{-5}$$ 时的通过率，也就是把认错外人的机会限制在十万分之一，再看能认出多少自己人

| 方法 | 全量组 | 限量组 |
| --- | ---: | ---: |
| 原始CLIP | 25.23% | 25.23% |
| DMSTI-Neurotechnology | 87.42% | 60.49% |
| Idiap-BSP | 82.46% | 81.13% |

全量组有300万张合成人脸，限量组只有25万张。原始CLIP直接上场只有25.23%，微调完才升到80%以上。翻回[表2](https://arxiv.org/pdf/2607.24422#page=6)看两个冠军到底用了什么方案，全量组第一名让整个图像编码器都参与训练，配的是Sub-Center ArcFace（每人5个中心），限量组第一名只另外训练少量参数来调整编码器（rsLoRA），配的是CosFace。当然两队的数据增强和训练参数各不相同，单看这张表分不清具体哪一个trick占了大头，有一点倒很清楚，**两组冠军都把大模型用上了，也都没把人脸分类器省掉**。

要是直接把人脸模型本身做大呢？[LVFace](https://arxiv.org/pdf/2501.13420#page=8)同一页上有两张对照表。表3在Glint360K上把ViT-B换成ViT-L，IJB-C上 $$10^{-5}$$ 的通过率只从97.00%变成了97.02%。表4固定用ViT-B比较CosFace和CosFace+PCO，也就是先抽一部分负类训练，再借样本特征的统计值稳定类中心，最后恢复全量类别调整边界，成绩从96.15%涨到了97.00%。在这组实验里，在分类器和训练策略上下功夫，比单换个大一号的backbone实在得多。

至于triplet loss就更有意思了。我顺手翻了几篇基于视觉基础模型的re-id论文，[CLIP-ReID](https://arxiv.org/pdf/2211.13977#page=5)的公式(9)把第二阶段的训练目标直接写了出来

$$
L_{\rm stage2}=L_{\rm id}+L_{\rm tri}+L_{\rm i2tce}
$$

中间那个 $$L_{\rm tri}$$ 就是triplet loss。左边一项让网络认出行人的编号，右边一项把行人图片和对应的文字特征配起来。大家可别以为还要挨个儿给行人写一段描述，第一阶段就给每个人的编号学了一组提示词。

今年4月的[SAGA-ReID](https://arxiv.org/pdf/2604.22190#page=5)继续在CLIP上做文章，翻到公式(7)，batch hard triplet loss还在。9月的[FM-ReID](https://arxiv.org/html/2609.36560v1)把主干换成了DINOv3，整图之外又抽了几个局部特征，后面接的照样是分类损失加batch hard triplet loss，在开头提到的Market-1501上不做二次排序（re-ranking），表2报出了92.3%的mAP和96.1%的Rank-1。Rank-1只看第一个找回来的人对不对，mAP还要看同一个人的其余照片是不是也排在前面（当然这并不说明去掉triplet loss就一定到不了这个数）。

跳出人脸和re-id看多模态检索大模型也是一样。今年的[Qwen3-VL-Embedding技术报告](https://arxiv.org/pdf/2601.04720#page=9)在检索训练里用的是InfoNCE，第一阶段专门找了一批跟查询很像、实际却不匹配的结果做负样本（hard negative），还得把里面疑似本来就该匹配的那部分（false negative）排除掉，第二阶段又把query和query、文档和文档之间的两两比较去掉了。

所以要问triplet loss现在还能不能删，人脸分类训练里，用ArcFace、CosFace就能开工。换成行人检索，我当年在自己的数据集上删掉了它，今天人家给DINOv3后面加上它照样能出好成绩。**主干换成了大模型，拿谁跟谁比、认错一次罚多少，还是得自己定。**

## 0x07 固定类中心与特征兼容性

这里还欠着旧文一笔账。假定手里已经有一亿张照片，事先用老模型把每张照片的feature抽出来存好了，线上来一张新照片，只算一次feature就可以去查这个库。现在新模型训好了，换上去以前，这一亿张照片是不是得老老实实再算一遍？

先看一个极端的例子。假定老模型抽出来的feature只有两维，张三是`(1, 0)`，李四是`(0, 1)`。新模型也能把两个人分得清清楚楚，不过碰巧把两个坐标换了个位置。现在张三又拍了张照片，新模型给出的结果是`(0, 1)`，拿去查老库，跟李四的相似度是满分，跟张三是0。

**两个模型各考各的都能得满分，把一个的答案拿给另一个看，居然可以全错。**

所以在之前那篇triplet loss文章里，我想了个偷懒的办法。既然每次重训时FC的权重都是随机初始化的，干脆事先规定好，张三就得往`(1, 0)`上靠，李四就得往`(0, 1)`上靠。用同一套固定的类中心，能不能把这个麻烦省掉？

先找个小得不能再小的数据集把道理试出来，用的是[UCI手写数字](https://archive.ics.uci.edu/dataset/80/optical+recognition+of+handwritten+digits)，每张图8×8，连卷积层都省了，直接上两层全连接。输出10维，数字0的类中心是`(1, 0, 0, ...)`，数字1的是`(0, 1, 0, ...)`，依此类推。这种只有一个位置是1、其他位置都是0的向量就叫one-hot。

```python
from torch import nn

model = nn.Sequential(nn.Linear(64, 64), nn.ReLU(), nn.Linear(64, 10))
w = torch.eye(10)[:classes]
scores = F.normalize(model(x)) @ w.T
loss = F.cross_entropy(16 * scores, y)
```

设定也很简单。老模型只学0、1、2、3四个数字，新模型多学4和5，两边各自从头训练。测试时建两个检索库，里面的测试图片两个模型都没学过，差别只在类别。一个库放0到3，这几个类别两边训练时都见过，另一个库放6到9，两边全都没学过。这和开头Market-1501的情况一样，训练时费了老大劲把751个人分开，真正拿去考的恰恰是**另外那750个人**。

检索方式是每张图轮流当query，在自己所在的库里找余弦相似度最高的一张，看数字对不对得上，**记得把图片自己剔除掉**。假如拿同一个模型查同一个库，自己跟自己比，得分总能拿到1，代码里漏掉这一步，跑出100%也不奇怪。下面是固定one-hot类中心的一次结果，可以直接在页面里翻着看。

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
<script defer src="/assets/js/triplet.js?v=grad"></script>

默认停在测试文件第7张图，是个6。老模型查老库，找到第1756张，是个6。新模型把库全重抽一遍再查，找到第67张，也是6。偷懒只给query换新模型去查老库，结果找出来第1326张，是个 **8**。[^digits]

单看一张6不算数，我把0到9的顺序循环轮换了10遍，比如第二轮老模型学1到4、新模型学1到6，依此类推，每种分法再换5对随机种子重跑，下面是[50组结果](/assets/downloads/fixed_centers.csv)的平均值。表里的“新查旧”表示query用新模型抽，底库依然保留老模型的feature。

| FC层的处理方法 | 见过，新查旧 | 没见过，新查旧 |
| --- | ---: | ---: |
| 各自随机初始化，参与训练 | 24.59% | 24.77% |
| 共用随机初值，参与训练 | 96.00% | 43.18% |
| one-hot初始化，参与训练 | 96.07% | 46.22% |
| 固定one-hot，不参与训练 | 96.23% | 46.10% |

固定好类中心到底有没有用？看右边一列，两个模型都没见过的数字，新查旧的准确率从24.77%提到了46.10%，看着提高了不少。可如果干脆不换模型呢？

回查同一批实验记录，还是最后一行，还是没见过的这4个数字，老模型查老库有 **91.15%**，新模型查新库有 **91.17%**。**升级前能找对九成，升级后只能找对不到一半。** 这时候跟我说24.77%提高到了46.10%，估计没人肯换。反倒是左边“见过”这一列，连one-hot都不用，只要两个模型对同一类别共用一份随机初值，新查旧就已经有96.00%。

至于最后两行，倒不用盯着46.22%和46.10%分高下。光看最后一行，把每种分法的5次结果先平均，换一拨数字就能从34.59%晃到55.10%。

为什么固定好类中心，还是会发生张三李四互换的事情？看看`w = torch.eye(10)[:classes]`这一行就明白了。老模型只学过0到3，4个类中心只用到了前4维。用`old`和`new`分别存放老模型和新模型算出来的10维单位向量。现在只把老模型最后4维倒过来排一下

```python
changed = old.clone()
changed[:, 6:] = old[:, 6:].flip(1)
w = torch.eye(10, device=old.device, dtype=old.dtype)[:4]
torch.testing.assert_close(changed @ w.T, old @ w.T)
torch.testing.assert_close(changed @ changed.T, old @ old.T)
```

前一个式子说明，老模型拿去做分类，4个得分纹丝不动。后一个式子说明，老库里的照片两两比较，相似度也纹丝不动。可一旦算`new @ changed.T`，新模型第7维的数要跟老模型原来第10维的数相乘，分数就可能变了。分类的loss完全一样，只看训练日志根本发现不了。

**钉住4个类中心，只管住了那4个方向。** 剩下几个方向怎么排，老模型的分类成绩根本反映不出来。这个反例能说明为什么没有保证，实测掉点还可能有别的原因。真到了512维空间塞进上百万人的实际人脸训练里，想找这么几个空着的坐标轴可没这么容易。[实验代码](/assets/downloads/fixed_centers.py)放在这里，有兴趣的同学可以自己改着试。

这个问题后来有了个专门的名字，叫特征的向后兼容学习（backward-compatible representation learning）。[BCT](https://arxiv.org/abs/2003.11942)把老模型训好的分类器冻住拿过来，额外约束新模型抽出的feature也能被老分类器认出来。当年一门心思想把最后那个FC层切碎，训练完了赶快扔掉，反正上线以后用不到，按这套思路，如果还打算换模型又不想把整个库重算一遍，这个老分类器倒是可以先留着。

另一条路线还是在类中心和分类输出上做文章。[CoReS](https://arxiv.org/abs/2111.07632)预先把类中心安排在正单纯形的顶点上。今年6月的[这篇文章](https://arxiv.org/pdf/2606.12488#page=3)在特定前提下给出了证明，其中定理1假定模型更新后各类在球面上占据的区域会收缩，结论也成立在平均意义下。到10月份，又有人[直接拿两个分类器的logits或softmax输出做对齐](https://arxiv.org/abs/2610.29550)，连扩充类别后原本的单纯形跟着变化的情况也一并考虑进去了。

不过8×8的手写数字配上两层全连接毕竟太简单，而且上面四组用的都是分类损失。如果换成人脸照片，单独用triplet loss来训练呢？

## 0x08 人脸检索中的正交对齐实验

做验证其实不必非等攒够一亿张脸，40个人也足够在单卡T4上把现象跑出来。

我翻出了一个比我那两篇博客老得多的[人脸数据库](https://www.cl.cam.ac.uk/research/dtg/attarchive/facedatabase.html)，由AT&T Laboratories Cambridge在1992到1994年间拍摄，一共40个人，每人10张黑白照片，压缩包还不到4MB。

划分方式照着刚才的套路来。老模型学前16个人，新模型再加8个人凑成24人，剩下16个人两边都没见过。每个人先固定留出4张做测试，其余6张只在这个人参与训练时才拿出来。网络只用了两层卷积，输出40维feature，在Colab的单张T4上把新老模型各自从头训练一遍。[^faces]

这回我把当年删掉的triplet loss加了回来，并且专门留了一组彻底不要分类器，只用batch hard triplet loss训练。

先看纯triplet loss这一组在两边都没见过的那16个人上的表现。老模型查老库，第一名找对人的比例是 **92.34%**，新模型查新库也有 **91.72%**，可一旦拿新模型直接查老库，一下子就跌成了 **5.94%**。

算一下瞎猜能有多少。16个人每人4张测试照，一共64张，拿掉自己还剩63张，里面只有3张属于同一个人。随便拿个随机数发生器从这63张里等概率挑一张，猜中的概率也有3/63，约为4.76%。也就是说，两个模型各自都能认对九成以上的人，直接混用，只比闭着眼睛挑高了1.18个百分点。

不改模型参数，也不动老库，先把上面张三李四那个例子倒过来想一下。假如知道新老模型把两维交换了，查库前只要给它换回来就行了。到了40维，怎么知道该怎么换？找一批两个模型都认识的照片，让它们挨个儿对一下。老模型训练时用过的那16个人、每人6张，一共96张照片，新模型训练时同样用过，和测试集完全隔离。按同样的顺序把这96张照片分别用新老模型抽一遍feature，得到两个 $$96\times40$$ 的矩阵，新模型的记为 $$A$$，老模型的记为 $$B$$。不许把向量拉长、压短，也不许改掉任意两个向量的夹角，只许把整套坐标一起旋转或翻转。用矩阵来写，就是找一个正交矩阵 $$R$$ 让 $$AR$$ 尽量贴近 $$B$$。这就是经典的[正交Procrustes问题](https://docs.scipy.org/doc/scipy/reference/generated/scipy.linalg.orthogonal_procrustes.html)，用一次奇异值分解（SVD）就能求出这个矩阵。下面顺便把查库也写出来，`new`和`old`按相同顺序放着64张测试照的归一化feature，每人4张挨着放

```python
U, _, Vh = torch.linalg.svd(A.T @ B)
R = U @ Vh
scores = (new @ R) @ old.T
scores.fill_diagonal_(-torch.inf)
best = scores.argmax(dim=1)
qid = torch.arange(len(new), device=new.device)
hits = (best // 4 == qid // 4).sum()
```

注意`R`乘在哪儿。新来的查询照片乘一下就行了，老库原封不动。第0到3张属于同一个人，第4到7张属于另一个人，所以把图片下标整除4就得到了人的编号。至于`fill_diagonal_`，前面特意交代过，64张照片自己查自己，要把完全相同的那张排除掉。

限定正交变换还有个好处。要是两边都是新模型，同时乘上 $$R$$ 以后，内积里的 $$RR^\top$$ 正好变成单位矩阵，原本新查新的成绩一点儿也不会受影响。

每次把这40个人的顺序循环移动8位，轮换5次，每次换两对随机种子。这样每种训练方法各有10对新老模型，每一对都单独求一个 $$R$$。下面仍然只看两个模型在训练和求变换矩阵时都没见过的那16个人。每次用64张照片轮流去查另外63张，前后加起来一共查了640次

| 训练方法 | 老查老 | 新查新 | 新查旧 | 对齐后 |
| --- | ---: | ---: | ---: | ---: |
| 随机初始化FC，参与训练 | 87.34% | 90.00% | 5.16% | 75.31% |
| 固定one-hot | 90.31% | 89.06% | 67.03% | 78.44% |
| 只用triplet loss | 92.34% | 91.72% | 5.94% | 80.00% |
| 固定one-hot加triplet loss | 92.81% | 89.53% | 55.94% | 75.78% |

还是看第三行。640次里面，新查旧只找对了38次，乘上那个 $$40\times40$$ 的矩阵以后，找对了512次。老库一张照片都没重抽，两个模型的参数一个都没改，平白多找对了474次。

那这个新模型可以上线了吗？先别忙着看5.94%涨到80%，回头看看第一列，原来老查老能找对591次。

**折腾了半天，比什么都不改还少找对了79次。**

要是只打算换掉查询端的模型，拿来跟“对齐后”这列比的，恰恰应该是最左边的“老查老”。这组实验要是真做上线决策，旧模型先留着。

再对比第二行和第四行。在固定one-hot上加上triplet loss后，单模型“老查老”确实从90.31%涨到了92.81%，可不经对齐直接“新查旧”反倒从67.03%掉到了55.94%，连对齐后也略低一点。只拿单个模型测检索效果，这次改进看上去是赚了。一旦要混着查，就得重新算账。

当然，这40个人轮换着翻来覆去用了好几遍，640次查询里重复出现了不少照片。离开这个小数据集，两个大网络之间的空间差异还能不能靠一个正交矩阵凑合一下，就不好说了，即使在这里，80.00%离新模型自己的91.72%也还差着一截。[实验代码](/assets/downloads/face_retrieval.py)和[每次命中的具体张数](/assets/downloads/face_retrieval.csv)都放在这里，方便复算。

当年写模型并行的Demo，费了老大劲，想把最后那个矩阵乘法拆开来算。结果这回好不容易把分类器给去掉了，又给自己加了个矩阵乘法……

## 0x09 选型与训练（省流版）
{: id="0x09-省流版"}

到2026年12月，做人脸验证可以先把triplet loss去掉。换成行人检索，这一行代码值不值得留，得看同一批照片怎么采、怎么比。

**人脸验证和检索**，先拿人脸专用的预训练iResNet-50跑基线，做好人脸对齐，抽512维L2归一化feature，用内积比对。自己训练选ArcFace或CosFace，默认不叠triplet loss。训练集和验证集按人分开，1:1场景固定误认率比通过率，1:N场景则在接近线上规模的库里定好阈值，用库外人测误报，用库内人比找对率。

**行人re-id**，可以直接微调DINOv3 ViT-B/16这类视觉大模型，配ID分类交叉熵。批采样按P×K组织，也就是每批取P个人、每人K张图，至少2人、每人至少2张。同一份预训练权重、同一种采样方法，其余参数也不动，分别跑一遍加和不加batch hard triplet loss的版本。验证集上mAP稳定提高，Rank-1也没掉，就把这项留下来。

**分布式框架**，在NVIDIA显卡上跑PyTorch，用`torchrun`起进程，NCCL做通信，主干网络交给DDP。主干的权重、梯度和优化器状态合起来单卡放不下，再考虑FSDP2或ZeRO-3。Horovod已归档，老任务可以先固定环境，新项目不建议再用。

**百万类人脸训练**，用InsightFace的`PartialFC_V2`按人切分分类器，单独放在DDP外面。`sample_rate=1`就是分片全算。只想省logits的显存、一个类别也不想少算，可以另做分块和反向重算。全算太慢，再参考WebFace42M的R100配置，先试0.2，保留所有正类，随机抽负类补足。拿0.1和0.3做对照，比每秒能跑多少张图、峰值显存和同一误认率下的通过率。分母都变了，训练loss就别拿来比了。

**老库换模型**，同一批照片至少测三次。老查老，记下线上原来的成绩。新查新，看看把底库全部重算一遍能提高多少。新查旧，看看只换查询端会发生什么。准备上线哪种做法，就拿它和老查老比，低于原来的通过率或检索命中率，先别切流量。

如果觉得本文对您有帮助，欢迎打赏我一杯咖啡钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)

[^random]: 这是用构造的特征和logits做的单样本实验，没拿Market-1501重新训练。原来估算人脸FC层显存用的是512维，GitHub上那个re-id Demo实际用的是256维。随机实验的种子为2019，代码在下文的`parallel_ce.py`里。

[^t4]: 这两组构造数据的实验共用0x05节的代码，Colab单张Tesla T4，PyTorch 2.14.1，CUDA 13.0。下文FC层的计时包括抽样，预热3次，每次计算完同步，取15次的中位数。额外显存用`torch.cuda.max_memory_allocated()`减去开始时已经分配的显存，输入和完整的权重矩阵等共391.63 MiB另算。未计入前面的网络、归一化、优化器和跨卡通信。这是单卡上分块与采样的对比，没有调用Cut Cross-Entropy的专用kernel。

[^queue]: 500是原文第3.2节举例用的batch大小。队列里的配对会重复用到同一张照片，这2.5亿个分数不能当成2.5亿次独立的测试。

[^gb]: 为了和原文保持一致，这里按1GB等于10亿字节计算。只算权重和一份logits，表格中的数字不能当成训练时的峰值显存。

[^torch]: 这组分片校验用PyTorch 2.11.0，在CPU上通过Gloo核对了类别分片交叉熵的数值和梯度，不涉及多机多卡吞吐测试。`loss_parallel`还是实验性接口。另一个容易混淆的接口是PyTorch 2.16文档里的[linear_cross_entropy](https://docs.pytorch.org/docs/2.16/generated/torch.nn.functional.linear_cross_entropy.html)，传入[分块选项](https://docs.pytorch.org/docs/2.16/generated/torch.nn.LinearCrossEntropyOptions.html)后可以沿batch维分块算普通线性层和交叉熵，默认的`options=None`走参考实现。要插入ArcFace一类针对正确类别的特殊处理，还得另外考虑。

[^digits]: 图片按[Alpaydin和Kaynak的原始数据](https://doi.org/10.24432/C50P49)重新绘制并附上检索结果，数据许可为[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原始训练集和测试集的书写者不重叠。示例为第0轮分组，随机种子0和1，两边分别训练25个epoch。下载[数据压缩包](https://archive.ics.uci.edu/static/public/80/optical+recognition+of+handwritten+digits.zip)后运行`python fixed_centers.py digits.zip`即可复算，`digits.zip`替换成下载的文件名。

[^faces]: 人和每个人的照片分别打乱一次。把92×112的灰度图宽高各缩小一半，逐张标准化。训练时一次把所有训练图片都送进去，Adam学习率0.001，走60步。分类用归一化以后乘16的内积做softmax，triplet用上文的余弦版本，margin为0.2，两项合用时直接相加。没有预训练。测试用的是每个人留出来的4张照片，在训练和求变换矩阵时都没有使用它们。正交矩阵可能包含镜像翻转，代码用CPU上的双精度SVD求解。
