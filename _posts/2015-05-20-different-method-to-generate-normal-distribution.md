---
author: 宾狗
date: 2015-05-20 10:20+08:00
layout: post
title: "花式生成正态分布"
description: "从中心极限定理到 Box–Muller，比较几种把均匀随机数变成正态样本的方法。"
illustration: chart
math: true
categories:
- 学术
tags:
- 数学
---

* content
{:toc}

<!--end-toc-->

## 0x00 前言

>“So much of life, it seems to me, is determined by pure randomness.” – Sidney Poitier

在之前的博客中，或多或少都提到过一些随机、伪随机、随机数等等，但基本上只是直接使用，没有探寻背后的一些原理，刚好最近偶然看到`python`标准库中如何生成服从正态分布随机数的源码，所以本文就简单聊聊如何生成正态分布






## 0x01 知识回顾

为了防止你对接下来的内容一头雾水，我觉得还是有必要回顾一下我们曾经学过的高数和概率统计知识

### 均匀分布

很多生成器可以提供近似均匀分布在 $$[0,1)$$ 的伪随机数。底层算法有很多种。比如 [Python 标准库的 `random`](https://docs.python.org/3/library/random.html) 默认使用 Mersenne Twister。这里拿经典的线性同余法（linear congruential generator，LCG）来举例。

$$X_{n+1} = (aX_n + c ) \pmod{m}$$

其中$$X$$就是伪随机数序列，$$X_n$$是序列中第$$n$$个数，$$a,c,m$$是常数，$$a$$是乘数，$$c$$是增量，$$m$$是模，我们熟悉的随机种子`seed`是$$X_0$$

当 $$m>1$$ 时，这个序列最多走过 $$m$$ 个不同的状态。要让周期达到 $$m$$，需要下面三个条件。

- $$c,m$$互素
- $$m$$的所有质因数都能整除$$a-1$$
- 若 $$m$$ 是 4 的倍数，$$a-1$$ 也必须是 4 的倍数

不过这些约束怎么来的本文就暂不讨论了

我们以`Java`中`Random`的实现为例，为了便于理解，这里对代码进行了部分调整，只截取了相关的片段

{% highlight java %}

//这两个东西在本文后面讲正态分布的时候会涉及到
private double nextNextGaussian;
private boolean haveNextNextGaussian = false;

//随机数序列生成器种子
private final AtomicLong seed;

//线性同余发生器乘数a
private final static long multiplier = 0x5DEECE66DL;

//线性同余发生器加数c
private final static long addend = 0xBL;

//线性同余发生器模数m
private final static long mask = (1L << 48) - 1;

public Random(long seed) {
    this.seed = new AtomicLong(0L);
    setSeed(seed);
}

synchronized public void setSeed(long seed) {
    //实现线性同余算法
    seed = (seed ^ multiplier) & mask;
    //atomic set具有写入（分配）volatile 变量的内存效果（即具有内存可见性）
    this.seed.set(seed);
    //暂且忽略。。
    haveNextNextGaussian = false;
}

protected int next(int bits) {
    long oldseed, nextseed;
    AtomicLong seed = this.seed;
    //ompareAndSet 如果当前值==预期值，则以原子方式将该值设置为给定的更新值（利用了CPU的硬件原语CAS指令）
    do {
    //atomic get具有读取volatile 变量的内存效果
    oldseed = seed.get();
    //实现线性同余算法
    nextseed = (oldseed * multiplier + addend) & mask;
    } while (!seed.compareAndSet(oldseed, nextseed));
    //截取bits位整型
    return (int)(nextseed >>> (48 - bits));
}

{% endhighlight %}

有人可能会有疑惑，这个代码中的实现`nextseed = (oldseed * multiplier + addend) & mask`好像和递推公式不一样啊？那个模运算为什么变成了与运算？

注意，`x&[(1L << 48)–1]`与`x(mod 2^48)`是**等价**的。为什么呢？从二进制的角度来考虑这个问题就很清楚了。一个数`x`除以`2^n`，在二进制中相当于将`x`右移`n`位，商和余数分别在小数点左侧和右侧。如`23/8=2`，`23%8=7`，`23`的二进制表示为`10111`，除以`2^3=8`相当于右移3位，得到`10.111`，左侧为商`10`也就是2，右侧为余数`111`也就是7。也就是说如果一个数对`2^n`取余，那么只需要得到该数的低`n`位即可，很自然的想到如果能得到这样$$0\cdots0\underbrace{1 \cdots 1}_n$$一个二进制数，与原来的数做与运算即可，而`2^n-1`恰好可以得到这样的一个二进制数。如`2^3-1=7`→`111`，`2^7-1=127`→`1111111`。

现在回头看看`nextseed = (oldseed * multiplier + addend) & mask`这行代码可以理解了吧？

关于均匀分布的更多细节可以参考[JDK源码分析——从java.util.Random源码分析线性同余算法](http://www.yangyong.me/jdk%E6%BA%90%E7%A0%81%E5%88%86%E6%9E%90-%E4%BB%8Ejava-util-random%E6%BA%90%E7%A0%81%E5%88%86%E6%9E%90%E7%BA%BF%E6%80%A7%E5%90%8C%E4%BD%99%E7%AE%97%E6%B3%95/)

### 概率分布函数和概率密度函数

直接引用教材上的黑体字吧

>设随机变量$$X$$的分布函数为$$F(x)$$，若存在非负实函数$$f(x)$$，使对任意实数$$x$$，有$$F(x) = \int_{-\infty}^{x} f(t)\,dt$$，则称$$X$$为连续型随机变量，$$f(x)$$称为$$X$$的概率密度函数,简称概率密度或密度函数

看下面这张图也非常清楚，概率分布函数$$F(x)$$是**cumulative distribution function(CDF)**，概率密度函数$$f(x)$$是**probability density function(PDF)**

![正态分布的概率密度与累计概率](https://github.com/bindog/bindog.github.com/assets/8023481/119e9151-f67f-41bd-a421-7c400710022b)

刚才说到的均匀分布概率密度函数$$f(x)$$如下

$$f(x)=\begin{cases}\frac{1}{b - a} & \mathrm{for}\ a \le x \le b, \\[8pt]0 & \mathrm{for}\ x<a\ \mathrm{or}\ x>b\end{cases}$$

![单位区间上均匀分布的密度](https://github.com/bindog/bindog.github.com/assets/8023481/26f0369a-1ebe-495c-8fb6-e81431b1bbd3)

概率分布函数$$F(x)$$如下

$$F(x)=\begin{cases} 0 & \text{for } x < a \\ \frac{x-a}{b-a} & \text{for } x \in [a,b) \\ 1 & \text{for } x \ge b \end{cases}$$

![单位区间上均匀分布的分布函数](https://github.com/bindog/bindog.github.com/assets/8023481/e7bf6b58-6414-40d8-92b9-5b9987a19e67)

期望为$$\tfrac{1}{2}(a+b)$$，方差为$$\tfrac{1}{12}(b-a)^2$$

正态分布的概率密度函数$$f(x)$$如下

$$f(x) = \frac{1}{\sqrt{2\pi\sigma^2} } e^{ -\frac{(x-\mu)^2}{2\sigma^2} }$$

![标准正态分布的密度](https://github.com/bindog/bindog.github.com/assets/8023481/ea3cc974-e9ca-44f2-b78f-b20e78d75491)

标准正态分布中，$$\mu=0,\sigma=1$$，$$f(x) = \frac{1}{\sqrt{2\pi} } e^{ -\frac{x^2}{2} }$$

正态分布的概率分布函数不太好求，不信自己去积分试试…

### 中心极限定理

设 $$X_1,X_2,\ldots$$ 独立同分布，具有有限均值 $$\mu$$ 和有限正方差 $$0<\sigma^2<\infty$$。将前 $$n$$ 项的和标准化，得到的随机变量

$$Z_n=\frac{X_1+X_2+\cdots+X_n-n\mu}{\sigma \sqrt n}$$

具有渐近分布$$N(0,1)$$，也就是说当$$n \rightarrow \infty$$时，

$$
\begin{gathered}
P\left \{ \frac{X_1+X_2+\cdots+X_n-n\mu}{\sigma \sqrt n} \leq x \right \} \\
\longrightarrow \frac{1}{\sqrt{2\pi} } \int_{-\infty }^{x} e^{ -\frac{t^2}{2} } \, dt
\end{gathered}
$$

说人话就是，先把和减去它的均值，再除以它的标准差，得到的分布才趋近标准正态。原始的和一般不会收敛到一个固定的正态分布。

### 反变换法(Inverse transform sampling)

设 $$F$$ 是分布函数，$$U$$ 在 $$(0,1)$$ 上服从均匀分布。用广义逆 $$F^{-1}(u)=\inf\{x:F(x)\ge u\}$$，就算 $$F$$ 有跳跃，$$F^{-1}(U)$$ 也服从 $$F$$。

例如速率参数 $$\lambda>0$$ 的指数分布。在 $$x\ge 0$$ 时，$$F(x)=1-e^{-\lambda x}$$，在 $$x<0$$ 时，$$F(x)=0$$。所以 $$F^{-1}(u)=-\ln(1-u)/\lambda$$。写程序试试看。

{% highlight python %}

# -*- coding: utf-8 -*-
import matplotlib.pyplot as plt
import numpy as np

def getExponential(SampleSize,p_lambda):
    result = -np.log1p(-np.random.random(SampleSize)) / p_lambda
    return result

# 生成10000个数，观察它们的分布情况
SampleSize = 10000
es = getExponential(SampleSize, 1)
plt.hist(es,np.linspace(0,5,50),facecolor="green")
plt.show()

{% endhighlight %}

得到如下结果

![一万次反变换采样得到的指数分布直方图](https://github.com/user-attachments/assets/24adafea-f30d-4066-88ad-c5b20d0f8c05)

再对照一下三个不同速率参数的理论密度。上图的纵轴是每个区间里的样本数，下图的纵轴是密度。要直接比较高度，还得把频数除以样本总数和区间宽度。

![三个不同速率参数的指数分布密度](https://github.com/user-attachments/assets/c278e18f-dddf-4201-96c9-19e177f0d07a)

为什么这个办法管用？按广义逆的定义，$$F^{-1}(U)\le x$$ 和 $$U\le F(x)$$ 表示同一个事件，再用均匀分布的性质就行了。

$$
\begin{aligned}
P(F^{-1}(U)\le x)&=P(U\le F(x)) \\
&=F(x).
\end{aligned}
$$

### 雅可比矩阵与雅可比行列式

这个东西在高数课本中有，只怪当初学习不用功……

设$$\mathbf{f}:\mathbb{R}^n\rightarrow \mathbb{R}^m$$是一个向量函数，输入为$$\mathbf{x}\in \mathbb{R}^n$$，输出为$$\mathbf{f(x)}\in \mathbb{R}^m$$，雅可比矩阵可以写成如下形式：

$$
\begin{aligned}
J &=\frac{d\mathbf f}{d\mathbf x} = \begin{bmatrix} \dfrac{\partial \mathbf{f}}{\partial x_1} & \cdots & \dfrac{\partial \mathbf{f}}{\partial x_n} \end{bmatrix} \\
&=\begin{bmatrix} \dfrac{\partial f_1}{\partial x_1} & \cdots & \dfrac{\partial f_1}{\partial x_n}\\ \vdots & \ddots & \vdots\\ \dfrac{\partial f_m}{\partial x_1} & \cdots & \dfrac{\partial f_m}{\partial x_n} \end{bmatrix}
\end{aligned}
$$

当$$m=n$$时，雅可比矩阵为一个方阵，我们可以取它的行列式

$$ \left | J \right | =\begin{vmatrix} \dfrac{\partial f_1}{\partial x_1} & \cdots & \dfrac{\partial f_1}{\partial x_n}\\ \vdots & \ddots & \vdots\\ \dfrac{\partial f_m}{\partial x_1} & \cdots & \dfrac{\partial f_m}{\partial x_n} \end{vmatrix}$$

以咱们熟悉的平面直角坐标与极坐标转换为例吧，

$$\left\{\begin{matrix} x=r \cos \theta \\ y=r \sin \theta \end{matrix}\right.$$

求雅可比矩阵，

$$J=\begin{bmatrix} \frac{\partial x}{\partial r} & \frac{\partial x}{\partial \theta} \\ \frac{\partial y}{\partial r} & \frac{\partial y}{\partial \theta} \end{bmatrix} = \begin{bmatrix} {\mathrm{cos} \theta }&{-r\mathrm{sin} \theta}\\ {\mathrm{sin} \theta} & {r\mathrm{cos} \theta} \end{bmatrix}$$

取行列式

$$ \left | J \right | =r\mathrm{cos}^2 \theta+r\mathrm{sin}^2 \theta=r$$

回顾当初学习二重积分时，利用极坐标变换时的式子如下

$$
\begin{gathered}
\iint_D f(x,y)\,dx\,dy \\
=\iint_{D'} f(r\cos\theta,r\sin\theta)\,r\,dr\,d\theta.
\end{gathered}
$$

这里 $$D'$$ 是原积分域在极坐标下对应的区域。现在知道多出来的 $$r$$ 是怎么回事了吧？雅可比行列式的绝对值给出了微小面积的缩放倍数。

### 拒绝采样(Rejection Sampling)

这个方法有的时候也称接收-拒绝采样，使用场景是有些函数$$p(x)$$太复杂在程序中没法直接采样，那么可以设定一个程序可抽样的分布$$q(x)$$比如正态分布等等，然后按照一定的方法拒绝某些样本，达到接近$$p(x)$$分布的目的：

![拒绝采样的目标密度和包络](https://github.com/bindog/bindog.github.com/assets/8023481/e94f551c-cdea-4f21-8d65-decbf8c17c40)

具体操作如下，设定一个方便抽样的函数$$q(x)$$，以及一个常量$$k$$，使得$$p(x)$$总在$$kq(x)$$的下方。（参考上图）

- $$x$$轴方向：从$$q(x)$$分布抽样得到$$a$$
- $$y$$轴方向：从均匀分布$$(0, kq(a))$$中抽样得到$$u$$
- 如果刚好落到灰色区域：$$u>p(a)$$，拒绝；否则接受这次抽样
- 重复以上过程

证明过程就不细说了，知道怎么用就行了，感兴趣的可以看看这个文档

- [Rejection Sampling（替代失效的课件）](https://bookdown.org/rdpeng/advstatcomp/rejection-sampling.html)

不过在高维的情况下，拒绝采样会出现两个问题，第一是合适的$$q$$分布比较难以找到，第二是很难确定一个合理的$$k$$值。这两个问题会造成图中灰色区域的面积变大，从而**导致拒绝率很高，无用计算增加**。

## 0x02 暴力生成正态分布

用中心极限定理来模拟标准正态分布，最直观的做法就是把若干个独立同分布的变量相加，再标准化。别忘了前面说的有限方差条件。比如独立的标准柯西变量，无论取多少个，样本平均数仍服从标准柯西分布。

以最简单的均匀分布为例，看代码

{% highlight python %}

# -*- coding: utf-8 -*-
import matplotlib.pyplot as plt
import numpy as np

def getNormal(SampleSize,n):
    xsum = []
    for i in range(SampleSize):
        # 利用中心极限定理，[0,1)均匀分布期望为0.5，方差为1/12
        tsum = (np.mean(np.random.uniform(0,1,n))-0.5)*np.sqrt(12*n)
        xsum.append(tsum)
    return xsum

# 生成10000个数，观察它们的分布情况
SampleSize = 10000
# 观察n选不同值时，对最终结果的影响
N = [1,2,10,1000]

plt.figure(figsize=(10,20))
subi = 220
for index,n in enumerate(N):
    subi += 1
    plt.subplot(subi)
    normalsum = getNormal(SampleSize, n)
    # 绘制直方图
    plt.hist(normalsum,np.linspace(-4,4,80),facecolor="green",label="n={0}".format(n))
    plt.ylim([0,450])
    plt.legend()

plt.show()

{% endhighlight %}

得到结果如下图所示

![独立随机变量之和的直方图](https://github.com/bindog/bindog.github.com/assets/8023481/1b86be71-cfa9-41c1-ae84-4c29631dff44)

`n=1` 时得到的是平移、缩放后的均匀分布，`n=2` 时密度是三角形。随着 `n` 增大，直方图的中间部分越来越像钟形。不过有限个均匀变量的和有界，再怎么标准化也不会有真正的正态尾部。

但是这样生成正态分布速度是非常慢的，因为要生成若干个同分布随机变量，然后求和、计算，效率非常低。那有没有其他办法呢？

当然有！利用反变换法

## 0x03 反变换法生成正态分布

正态分布的概率分布函数(CDF)如下图所示，

![不同均值与方差的正态分布函数](https://github.com/bindog/bindog.github.com/assets/8023481/e8c03bc2-62a1-47b0-8c13-377ee9f8df62)

在`y`轴上产生服从(0,1)均匀分布的随机数，水平向右投影到曲线上，然后垂直向下投影到`x`轴，这样在`x`轴上就得到了正态分布。

标准正态分布的分位数可以数值求解。SciPy 提供了 `norm.ppf` 和 [`scipy.special.ndtri`](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.ndtri.html)。注意避开概率 0 和 1，否则会得到无穷大。

{% highlight python %}

# -*- coding: utf-8 -*-

import matplotlib.pyplot as plt
import numpy as np
from scipy.stats import norm

def getNormal(SampleSize):
    iid = np.random.random(SampleSize)
    while np.any(iid == 0):
        iid[iid == 0] = np.random.random(np.count_nonzero(iid == 0))
    result = norm.ppf(iid)
    return result

SampleSize = 10000000
normal = getNormal(SampleSize)
plt.hist(normal,np.linspace(-4,4,81),facecolor="green")
plt.show()

{% endhighlight %}

结果如下图所示，

![反变换采样的直方图](https://github.com/bindog/bindog.github.com/assets/8023481/1453210d-015c-4ef0-8049-6e6944bfe058)

上面的实验演示了两条思路。实际运行多快，还得看分位数实现是否做了向量化。接下来看看另一种巧妙的做法。

## 0x04 Box–Muller算法

说来也巧，某天闲的无聊突然很好奇`python`是如何生成服从正态分布的随机数的，于是就看了看`random.py`的代码，具体实现的代码就不贴了，大家自己去看，注释中有下面几行

{% highlight python %}

# When x and y are two variables from [0, 1), uniformly
# distributed, then
#
#    cos(2*pi*x)*sqrt(-2*log(1-y))
#    sin(2*pi*x)*sqrt(-2*log(1-y))
#
# are two *independent* variables with normal distribution

{% endhighlight %}

顿时感觉非常科幻，也就是说当$$x$$和$$y$$是两个独立且服从[0,1)均匀分布的随机变量时，$$\cos (2\pi x) \cdot \sqrt { - 2\ln (1 - y)}$$和$$\sin (2\pi x) \cdot \sqrt { - 2\ln (1 - y)}$$是两个独立且服从正态分布的随机变量！

后来查了查这个公式，发现这个方法叫做`Box–Muller`，其实本质上也是应用了反变换法，证明方法比较多，这里我们选取一种比较好理解的

先来看看二维的变量变换。设 $$X_1,X_2$$ 相互独立，都在 $$(0,1)$$ 上服从均匀分布。我们把第一个数变成半径，第二个数变成角度。

$$R=\sqrt{-2\ln X_1},\qquad \Theta=2\pi X_2.$$

再把极坐标变回直角坐标。

$$Y_1=R\cos\Theta,\qquad Y_2=R\sin\Theta.$$

> **2026 年校订**　原来的推导漏掉了雅可比行列式的绝对值，得出了负的概率密度。这里分两步算，也就不用担心反正切函数选错象限了。

对 $$r\ge 0$$，有

$$
\begin{aligned}
P(R\le r)&=P(X_1\ge e^{-r^2/2}) \\
&=1-e^{-r^2/2}.
\end{aligned}
$$

求导得 $$f_R(r)=r e^{-r^2/2}$$。角度 $$\Theta$$ 在 $$(0,2\pi)$$ 上均匀分布，又和半径相互独立，所以联合密度为

$$f_{R,\Theta}(r,\theta)=\frac{r}{2\pi}e^{-r^2/2}.$$

还记得前面极坐标换元时多出来的 $$r$$ 吗？面积元 $$dy_1\,dy_2=r\,dr\,d\theta$$，因此在 $$r>0$$ 时，换回直角坐标要把联合密度除以 $$r$$。

$$\begin{aligned}
f_{Y_1,Y_2}(y_1,y_2)
&=\frac{1}{2\pi}e^{-(y_1^2+y_2^2)/2}\\
&=\frac{e^{-y_1^2/2}}{\sqrt{2\pi}}\,
  \frac{e^{-y_2^2/2}}{\sqrt{2\pi}}.
\end{aligned}$$

这正好是两个标准正态密度的乘积。于是一次计算就得到了两个独立的标准正态变量！原点的概率为零，那里取连续延拓的密度值即可。



写程序实现一下

{% highlight python %}

# -*- coding: utf-8 -*-
import matplotlib.pyplot as plt
import numpy as np

def getNormal(SampleSize):
    pairs = (SampleSize + 1) // 2
    radius = np.sqrt(-2 * np.log1p(-np.random.random(pairs)))
    angle = 2 * np.pi * np.random.random(pairs)
    values = np.concatenate((radius * np.cos(angle), radius * np.sin(angle)))
    return values[:SampleSize]

# 生成10000000个数，观察它们的分布情况
SampleSize = 10000000
es = getNormal(SampleSize)
plt.hist(es,np.linspace(-4,4,80),facecolor="green")
plt.show()

{% endhighlight %}

得到的结果如下图所示，

![Box–Muller 方法生成的正态样本](https://github.com/bindog/bindog.github.com/assets/8023481/e449bcce-f0f7-4d29-8cba-15c29b35435f)

当时在我的机器上，1 千万个样本大约 1 秒就算完了。这里把切片改成了 Python 3 也能用的写法，即使样本数是奇数，也会返回指定数量。

ps:由于`Box–Muller`算法一次性生成了两个独立且服从正态分布的随机数，所以可以把其中一个保存起来，下次直接使用即可。本文刚开始的那段代码中`nextNextGaussian`就是用来保存它的~

## 0x05 Ziggurat Algorithm

`Box–Muller`算法虽然快了许多，但是由于用到了三角函数和对数函数，相对来说还是比较耗时的，如果想要更快一点有没有办法呢？

当然有，这就是`Ziggurat`算法，不仅可以用于快速生成正态分布，还可以生成指数分布等等。其基本思想就是利用**拒绝采样**，其高效的秘密在于构造了一个非常精妙的$$q(x)$$，看下面这张图

![Ziggurat 方法将密度曲线分层](https://github.com/bindog/bindog.github.com/assets/8023481/1499add7-9a52-4d89-b088-74bf7d97d5b4)

能不能只画一个矩形把曲线罩住？正态分布的正负两端一直延伸到无穷远，单个有限矩形连尾部都罩不住。要想保留完整的分布，就得另外处理尾部。

再看上图，层层叠起的矩形贴近密度曲线。大多数样本只要看它落在哪个区间，就能确定可以接受，少数落在边缘和尾部的样本才需要额外计算。

简单对图作一个解释：

- 我们用`R[i]`来表示一个矩形，`R[i]`的右边界为`x[i]`，上边界为`y[i]`。`S[i]`表示一个分割，当`i=0`时，`S[0]=R[0]+tail`，其他情况`S[i]==R[i]`
- 除了`R[0]`以外，其他每个矩形面积相等，设为定值`A`。`R[0]`的面积=A-`tail`的面积。这样保证从任何一个分割中抽样`(x,y)`的概率相等
- 当任意选定一个`R[i]`在其中抽样`(x,y)`，若`x<x[i+1]`，`y`必然在曲线下方，满足条件，接受`x`；若`x[i+1]<x<x[i]`，则还需要进一步判断。同样这里`R[0]`和`tail`中的样本需要进行特殊处理
- 这里为了方便解释，只用了几个矩形，在程序实现的时候，一般使用`128`或`256`个矩形

当时上传的三份实现已经无法下载。想对着源码看的同学，可以参考下面三个公开实现。不同版本在分层和尾部处理上各有取舍。

- [C · NumPy 的 random_standard_normal](https://github.com/numpy/numpy/blob/0eb560c6dffac4213394427ca40b6fa82ed58535/numpy/random/src/distributions/distributions.c)
- [C# · Redzen 的 ZigguratGaussian](https://github.com/colgreen/Redzen/blob/edd7e1986d2057f6cfa662ccc24ee70fe27fffcd/Redzen/Numerics/Distributions/Double/ZigguratGaussian.cs)
- [Java · Apache Commons RNG 的 ZigguratNormalizedGaussianSampler](https://github.com/apache/commons-rng/blob/8e2b415255d2c5100b681e7740d5caaa2e88ca78/commons-rng-sampling/src/main/java/org/apache/commons/rng/sampling/distribution/ZigguratNormalizedGaussianSampler.java)

最后对比一下`Ziggurat`算法与`Box-muller`算法的效率

![两种采样算法在当年硬件上的性能比较](https://github.com/bindog/bindog.github.com/assets/8023481/277ec751-0744-454a-9712-a2baeec355d8)

## 0x06 总结

这张性能图保留的是当年的测试结果，换一台机器或换一个库，速度排名可能会变。实际在 Python 中做模拟，可以先试试 NumPy 的 [Generator.standard_normal](https://numpy.org/doc/stable/reference/random/generated/numpy.random.Generator.standard_normal.html)，需要优化时再拿自己的数据做比较。

再说点题外话，作为一名普通的程序员，对于很多东西往往不需要了解的非常深入，说白了“会用就行了”。但是有的时候探寻其背后的原理往往能发现别人领会不到的数学之美，这也是写程序之余的一点乐趣吧~

如果你觉得本文对你有帮助，欢迎打赏我一杯咖啡钱，支持我写出更多好文章~

![支持作者的打赏二维码](/assets/images/qrcode.png)

## 0x07 参考资料

- [大数定律与中心极限定理（MIT 18.05 替代讲义）](https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/mit18_05_s22_class06-prep-b.pdf)
- [Jacobian 矩陣與行列式](https://ccjou.wordpress.com/2012/11/26/jacobian-%E7%9F%A9%E9%99%A3%E8%88%87%E8%A1%8C%E5%88%97%E5%BC%8F/)
- [从随机过程到马尔科夫链蒙特卡洛方法](http://www.cnblogs.com/daniel-D/p/3388724.html)
- [Python 伪随机数生成器说明（替代已失效的课件）](https://docs.python.org/3/library/random.html)
- [Box-Muller Transformation（替代已失效的变量变换讲义）](https://mathworld.wolfram.com/Box-MullerTransformation.html)
- [Box-Muller Transform Normality](http://math.stackexchange.com/questions/1005236/box-muller-transform-normality)
- [The Ziggurat Method for Generating Random Variables](https://www.jstatsoft.org/article/view/v005i08)
- [The Ziggurat Algorithm for Random Gaussian Sampling](http://heliosphan.org/zigguratalgorithm/zigguratalgorithm.html)



