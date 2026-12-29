---
author: 宾狗
date: 2026-12-29 13:00+08:00
layout: post
title: "上亿类人脸训练的显存优化——从模型并行到Partial FC"
description: "给751个人硬凑了300万个类别，后面三张显卡真的在做无用功吗？从模型并行到Partial FC，算一算显存省在了哪里。"
illustration: ram
math: true
categories:
- 工程
tags:
- 深度学习
- 模型并行
- 显存优化
---

* content
{:toc}

<!--end-toc-->

当年写[《如何支撑上亿类别的人脸训练？》](/blog/2019/09/05/gpu-memory-balanced-model-parallel/)的时候，给大家推荐了一个行人重识别的数据集，训练集里一共751个人。

说好的上亿呢？

这个好办，给程序加个`num_classes`参数，想要多少类自己填。末了我还特地解释了一下

> ……所以这个参数可以手动设定一个比较大的值，这样后几张显卡相当于在做无用功，不过用来测试效果还是可以的……

翻回去看了一下当年的命令行，我填的是300万。照着当时的参数，随手给一张照片编了几个分数。四张显卡里，后面三张连一个正确答案都没分到，倒分走了七成多的概率。

<!--more-->

至于做行人重识别还用不用triplet loss，换了模型还能不能查老库，单独写在[《从FaceNet到DINOv3，triplet loss还有用吗？》](/blog/2026/12/29/triplet-loss-revisited/){: #triplet-post}里。

## 0x00 类别数对 softmax 的影响

行人重识别，简称re-id。比方说同一个人从楼下进门，过了一会儿出现在楼道的另一个摄像头里，换了个角度，脸也看不清了，能不能从一堆行人的照片里把他找出来？

一般的做法是用神经网络把每张照片变成一串数，这串数就是照片的特征，下面还叫它feature。查人的时候，给两串数算一下相似度，按从高到低排个序就行了。训练的时候怎么让网络知道哪两串数应该比较像呢？

可以先让它做选择题。训练集里有751个人，就在网络最后接一个有751个输出的全连接层，简称FC。每个人在这一层里有一行自己的权重，拿照片的feature和这751行权重挨个儿算内积（对应位置的数相乘再加起来），得到751个分数，也就是下面说的logits。训练数据里给出照片上这个人的编号，叫做label。对这张照片来说，这个人就是正类，另外750个人叫做负类。

为了方便大家复现多卡显存不均衡的现象，当年我从项目里剥离了一个[Demo](https://github.com/bindog/pytorch-model-parallel/tree/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10)，推荐大家拿Market-1501跑一下。它的训练集里只有[751个人](https://proceedings.mlr.press/v95/zhang18b/zhang18b.pdf#page=7)。想要把4张GTX 1080 Ti的显存撑爆，最省事的办法就是给程序加个参数，硬把类别数改大。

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

<script defer src="/assets/js/triplet.js?v=split"></script>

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

## 0x01 分类器分片与 Partial FC
{: id="0x04-分类器分片与-partial-fc"}

前面那两百多万个类别是我硬凑的，一行代码就能把它们打发掉。万一训练集里真有这么多人呢？

接着算当年那篇博客里留下的例子。给1000万人每人留一行512维的权重，用单精度浮点数（FP32）存，每个数占4个字节，最后一个FC层就得占1000万×512×4个字节，也就是20.48GB。把这张表按行切成8份，每张卡管125万人，只要2.56GB。当年我只算了权重这一块，紧跟着还有更大的一块开销。

假定每张卡一次送进去128张图片，这128张就是本卡的一个batch。FC层以前负责抽feature的那部分网络叫做主干，每张卡都放一份一模一样的主干，各算各的128张，这叫数据并行。到了FC层，每张卡上只有八分之一的权重，这叫模型并行。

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

以前做行人检索，专挑跟我长得最像的那个人，拿他的照片来训练网络区分我俩，这叫难例挖掘（hard mining）。现在每步随机扔掉约九成负类，精度真不会崩吗？直接看[CVPR 2022论文的表1](https://arxiv.org/pdf/2203.15565#page=6)。同样用ResNet-50，看ICCV21-MFR里All那一列。打个比方，给门禁定个阈值，外人来试100万次，平均只能混进来一次。再看看自己人有多大的机会能进去，表里的数值越高越好。

| 训练集 | 全部 | 抽10% | 抽30% |
| --- | ---: | ---: | ---: |
| WebFace4M | 86.25% | 85.76% | 86.85% |
| WebFace42M | 93.86% | 93.95% | 94.03% |

同样扔掉九成负类，第一行比全算低了0.49个百分点，第二行反倒高了0.09个百分点。两个训练集各自最好的结果都出在抽30%的那一列。

WebFace4M和WebFace42M里的4M、42M指的是图片数，人数大约分别是20万和200万。同样抽10%，前者每步只剩2万类，后者还有20万类，刚好赶上WebFace4M全量训练的类别数。所以只报一个“抽了10%”，还真看不出一次给这张照片找了多少个对手。要是再砍得狠一点，在WebFace4M上干脆只留batch里出现过的类别、同时把batch开到8K，指标就掉到了74.11%（不过这一组连batch_size也跟着改了）。

往深一层想，大规模人脸库里很难完全杜绝标错，万一同一个人的照片被拆成了两个不同ID，hard mining会非常敬业地把这个“最像”的负样本翻出来，硬逼着网络把他俩推开，随机采样反倒多了一点躲过去的运气。论文里也专门做过把同一个人拆成多个ID的噪声实验来印证这一点。

正样本这边也有类似的麻烦，如果某张照片糊得连自己都认不出，死磕这张最不像本人的照片，反倒可能把梯度带偏。我们前面做L2归一化时随手丢掉了feature的模，[AdaFace](https://arxiv.org/abs/2204.00964)又把它捡了回来，拿模长粗略估计图像质量来动态调margin，清晰的照片多照顾难例，模糊的就别硬拧着来了。

[表6](https://arxiv.org/pdf/2203.15565#page=7)的吞吐对比也很直白。同样是8张V100、ResNet-100、200万类、batch_size为128，用上Partial FC后显存从18.9GB降到11.8GB，吞吐从每秒2463张提到3552张。下面1000万类那一组从502张提到2497张，快了将近5倍，不过那组换成了合成数据，batch_size也从16提到了64。

## 0x02 两机16卡的 Partial FC
{: id="两机16卡的-partial-fc"}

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

反向传播时，各卡把自己那一份FC权重的梯度留下来。至于开头那张照片，16张卡都对它的feature求了导，得把这16份梯度加起来还给`rank 0`。InsightFace里用了多次`reduce`，每次把和送回指定的卡。后面校验梯度的代码用`reduce_scatter`，把4096张照片的梯度分别求和，按原来的顺序每卡领回256份。再往前传，主干的参数梯度由DDP同步，最后各进程调一次`optimizer.step()`，各自更新主干和手里的那一份FC。

看[存盘代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/train_v2.py#L216-L229)时容易有个疑问，目录下有`model.pt`，怎么有时还多出16个`checkpoint_gpu_*.pt`？`rank 0`存下的`model.pt`只有主干权重，用来抽特征够了。如果还要接着训，记得在开跑前把`save_all_states`打开。这样才会每个rank各存一份，带上自己的FC分片和优化器状态，恢复时也照原来的分法读回来。

今年12月3日更新的[最早那篇Partial FC论文](https://arxiv.org/abs/2010.05222v5)在[新版表2](https://arxiv.org/pdf/2010.05222v5#page=6)里测了单机8张H800（ViT-S/16，BF16，AdamW，全局batch_size为2048，合成数据）。同样抽10%，拿每卡复制分类器的DP-PFC和按类分片的MP-PFC比，100万类时profiler记下的每步NCCL耗时分别是147.1 ms和213.0 ms，单看NCCL通信这一段，分片反而慢些。

类别升到3200万时反过来了，DP-PFC的NCCL耗时涨到1129.0 ms，MP-PFC只有158.3 ms。DP-PFC每步要跨卡同步复制分类器的梯度，类别越多通信越重，MP-PFC传的还是feature、label、每样本标量和feature梯度，卡数、batch大小和特征维度固定时，这部分数据量不随类别数膨胀。继续往上加，MP-PFC在6400万类还能跑，1.28亿类OOM，只切分不抽样和DP-PFC在6400万类就都OOM了。看到大家做压测时依然喜欢手动把`num_classes`往大了调，倒有种莫名的亲切感。

要是连单卡分到的那一份权重也塞不进显存，可以把没抽中的90%挪到内存里按需搬运，但这里有个并发小坑。假定这一步用到类别1、2、3，下一步要用3、4、5。为了掩盖内存到显存的拷贝耗时，趁GPU还在算当前步，另开一条CUDA stream提前把下一步要用的权重拷过来，这时候应该拷哪几行？

只能拷4和5，第3行千万别急着从内存拷。等当前步的`optimizer.step()`执行完，直接用显存里刚更新好的第3行就行，提前从内存拷过来，下一步用到的就是更新前的值。[新版的图5](https://arxiv.org/pdf/2010.05222v5#page=5)画的就是这套流水线。顺便留意一下前提，它假定没被选中的行本轮不更新，如果直接把整张大矩阵交给带weight decay的优化器，哪怕某行梯度全为0，参数也可能变。另外上面8张H800的压测，作者专门注明了权重和优化器状态都还留在显存里，并没有开启这项卸载。

要是连每人一行的FC权重都不想存呢？把同一个人的几张照片的feature做加权平均，拿这个向量当临时的类中心，放进一个队列里。队列满了就把最早的踢掉，这就是[AttFC](https://arxiv.org/abs/2503.06839)的做法。这个月另一篇做差分隐私微调的论文[FaceDiP](https://arxiv.org/abs/2612.19012)走得更远，直接用当前这一步采到的照片feature现算类中心，用完就扔。不过，假如每人只有一张照片，自己跟自己平均，又绕回原点了。

## 0x03 Horovod、DDP 和 FSDP2
{: id="horovodddp-和-fsdp2"}

翻了翻自己当年留在[dist分支](https://github.com/bindog/pytorch-model-parallel/blob/0a9e94f168eea72e438afcf873013e333d42e5fa/train.py#L162-L183)上的代码，发现最后那个全连接层的变量名居然叫`part_fc`，再多敲三个字母就叫`partial_fc`了……可惜当时分给我多少个类别我就老老实实算多少个，一个都没少。

当时用的还是Apex，`model`和`part_fc`一块儿传给了`amp.initialize`，往下数几行，到了`model = DDP(model, delay_allreduce=True)`，就只剩下`model`了。现在看[TransFace](https://github.com/DanJun6737/TransFace/blob/fb6cd56d04c7ea525e328219f5d5066adac03ada/train.py#L73-L105)的代码，换成了PyTorch自带的DDP，这一点倒是没变。[CVLface](https://github.com/mk-minchul/CVLface/blob/308142aa50adf2e187711354f7524635d3414f1e/cvlface/research/recognition/code/run_v1/classifiers/partial_fc/__init__.py#L5-L18)干脆在Partial FC里面写了句`self.apply_ddp = False`。

说到多机训练，顺便查了一下Horovod。点开[项目主页](https://github.com/horovod/horovod)一看，名字后面多了个`(inactive)`，今年9月份就归档了。现在还有多少人在用，我就不得而知了。倒是以前用Horovod跑OpenCLIP的同学，升级到4.x得改一下启动脚本了。[迁移说明](https://github.com/mlfoundations/open_clip/blob/7d8fd0dac57c45b099a6bbf2190ff2abff9f003a/docs/MIGRATING_3_TO_4.md#L9-L12)里头一条就是删掉`--horovod`，剩下DDP和FSDP2两种选择。

PyTorch还有个全分片数据并行的实现，叫[FSDP2](https://docs.pytorch.org/docs/2.16/distributed/fsdp.fully_shard.html)，平时可以把参数、梯度和优化器状态都切成8份，各自存一份。既然参数也能切，我那个`part_fc`是不是就可以删掉了？

还是前面1000万类的例子。假如最后一层就写成`nn.Linear(512, 10000000, bias=False)`，0号卡送进去128个feature，出来的自然是个128×1000万的矩阵。光靠自己手里那125万人的权重，剩下875万列哪儿来的？

FSDP2在算这一层之前，找另外7张卡要了875万人的权重（17.92GB），临到做矩阵乘法，0号卡上又凑齐了20.48GB。再看前面的模型并行，同样是找另外7张卡要东西，要的却是896个feature（1.75 MiB），加上自己的128个，乘完得到一个1024×125万的矩阵。

所以同样是切成8份，**FSDP2在做这次乘法前要补齐的是权重，我们当年要补齐的是feature。** 这就是我那个`part_fc`暂时还删不掉的原因。

当然，如果主干网络的参数、梯度和优化器状态加起来就已经放不下了，光折腾最后一层也没用。比如[DINOv3](https://github.com/facebookresearch/dinov3/blob/6876159a11b4df116f30f667f8c9888617df0751/dinov3/fsdp/ac_compile_parallelize.py#L110-L122)把ViT的各个block挨个儿`fully_shard`了一遍，[Qwen3-VL-4B的微调脚本](https://github.com/QwenLM/Qwen3-VL/blob/96588727e44c78b25ba03ea03b8e12f7e64fd0da/qwen-vl-finetune/scripts/sft_qwen3_4b.sh#L8-L32)用的则是[DeepSpeed ZeRO-3](https://deepspeed.readthedocs.io/en/latest/zero3.html)。算到哪个block再把哪个block的参数凑齐，用完还可以再拆开。偏偏我们这里光一个`Linear`就有20.48GB……

至于上面两种做法各自算出来的logits，128×1000万，1024×125万，绕了半天居然都是5.12GB。后一个再用Partial FC抽10%，才降到512MB。

## 0x04 分块交叉熵的显存开销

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

光算显存没意思，我在Colab上申请了一张T4试了一下。随机生成20万个512维单位向量当作20万个人的权重。挑前128个人，每人构造4个feature，跟他自己的权重向量算出来的余弦相似度都是0.75。这样一共512个feature，用FP32算AM-softmax，margin还是0.35，scale还是30。

从归一化好的feature和权重出发，一路算到这两个矩阵的梯度为止，全用PyTorch现成算子拼出来，[代码放在这里](/assets/downloads/colab_ce.py)。表里扣掉了计算开始前已经占用的显存。[^timing]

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

## 0x05 分布式交叉熵与梯度缩放
{: id="0x05-交叉熵分块与梯度缩放"}

显存算完了，再来省一次通信。顺便把当年Demo里那个`compute_loss`开关给删了。

原来的[train.py](https://github.com/bindog/pytorch-model-parallel/blob/6dbb69d6c9cd6a4a5e575e9cb5fe0430b4ed2d10/train.py#L50-L62)每10步才算一次loss，因为反向传播只需要softmax和label，打印loss还得跨卡把正确类别的概率收集起来。翻了一下[Partial FC的代码](https://github.com/deepinsight/insightface/blob/c183a873e3c9e049d384ecb4c819da0da9b3084b/recognition/arcface_torch/partial_fc_v2.py#L177-L196)，也是先同步最大值，再同步指数和，最后再同步一次正确类别的概率。

这里再看一眼交叉熵的公式。所有得分都减去最大值 $$m$$，把分子的对数拆出来，就有

$$
L=\log\sum_j e^{z_j-m}-(z_y-m)
$$

最大值同步完以后，正确类别所在的那张卡手上已经有了 $$z_y-m$$，别的卡在对应位置填0，直接搭第二趟`all_reduce`的顺风车就行了。下面用FP32来算，`z`是本卡分到的几列logits，`y`是全局类别编号，`start`是本卡第一个类别的起始编号。这套按`start`直接相减找列号的写法，只适用于未采样、按连续区间切分类别的情形，如果像前面Partial FC那样做过抽样，就得先把正类编号重映射成抽样后的局部列号。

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

### DDP 对主干梯度的影响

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

当年嫌类别不够，给751个人硬凑了300万类。这回嫌类别太多，又想方设法往外删。兜了一圈，**想测显存，盯着显存看就行了。想看模型有没有长进，还是得拿照片去认认人。**

## 0x06 大规模人脸训练（省流版）
{: id="0x09-省流版"}

**分布式框架**，在NVIDIA显卡上跑PyTorch，用`torchrun`起进程，NCCL做通信，主干网络交给DDP。主干的权重、梯度和优化器状态合起来单卡放不下，再考虑FSDP2或ZeRO-3。Horovod已归档，老任务可以先固定环境，新项目不建议再用。

**百万类人脸训练**，用InsightFace的`PartialFC_V2`按人切分分类器，单独放在DDP外面。`sample_rate=1`就是分片全算。只想省logits的显存、一个类别也不想少算，可以另做分块和反向重算。全算太慢，再参考WebFace42M的R100配置，先试0.2，保留所有正类，随机抽负类补足。拿0.1和0.3做对照，比每秒能跑多少张图、峰值显存和同一误认率下的通过率。分母都变了，训练loss就别拿来比了。

**数值校验**，先把类别数和batch缩小到单卡能全算，拿普通的`F.cross_entropy`当标准答案。固定输入、权重和抽中的类别，逐项对比loss、FC梯度和主干梯度。再把loss乘上7，检查每一处梯度有没有跟着放大7倍。

人脸验证和行人检索分别选什么loss，换了模型以后怎么测老库，见[另一篇的省流版](/blog/2026/12/29/triplet-loss-revisited/#0x06-省流版)。

如果觉得本文对您有帮助，欢迎打赏我一杯咖啡钱~

![支持作者的打赏二维码](/assets/images/qrcode.png)

[^random]: 这是用构造的特征和logits做的单样本实验，没拿Market-1501重新训练。原来估算人脸FC层显存用的是512维，GitHub上那个re-id Demo实际用的是256维。随机实验的种子为2019，代码在下文的`parallel_ce.py`里。

[^gb]: 为了和原文保持一致，这里按1GB等于10亿字节计算。只算权重和一份logits，表格中的数字不能当成训练时的峰值显存。

[^torch]: 这组分片校验用PyTorch 2.11.0，在CPU上通过Gloo核对了类别分片交叉熵的数值和梯度，不涉及多机多卡吞吐测试。`loss_parallel`还是实验性接口。另一个容易混淆的接口是PyTorch 2.16文档里的[linear_cross_entropy](https://docs.pytorch.org/docs/2.16/generated/torch.nn.functional.linear_cross_entropy.html)，传入[分块选项](https://docs.pytorch.org/docs/2.16/generated/torch.nn.LinearCrossEntropyOptions.html)后可以沿batch维分块算普通线性层和交叉熵，默认的`options=None`走参考实现。要插入ArcFace一类针对正确类别的特殊处理，还得另外考虑。

[^timing]: Colab单张Tesla T4，PyTorch 2.14.1，CUDA 13.0。FC层的计时包括抽样，预热3次，每次计算完同步，取15次的中位数。额外显存用`torch.cuda.max_memory_allocated()`减去开始时已经分配的显存，输入和完整的权重矩阵等共391.63 MiB另算。未计入前面的网络、归一化、优化器和跨卡通信。这是单卡上分块与采样的对比，没有调用Cut Cross-Entropy的专用kernel。
