"""python colab_ce.py   or   colab run --gpu T4 --timeout 180 colab_ce.py

Single-device FP32 AM-softmax head. Inputs are already unit vectors.
Report gradients wrt these inputs, without a backbone or optimizer.
"""
import math
import statistics
import time

import torch
from torch.nn import functional as F


def data(b, c, d, device):
    torch.manual_seed(2019)
    w = F.normalize(torch.randn(c, d, device=device))
    y = torch.arange(b, device=device) // 4
    v = w[y]
    u = torch.randn_like(v)
    u = F.normalize(u - (u * v).sum(1, keepdim=True) * v)
    return .75 * v + math.sqrt(1 - .75**2) * u, w, y


def direct(x, w, y, ids=None):
    x, w = x.detach().requires_grad_(), w.detach().requires_grad_()
    active = w if ids is None else w.index_select(0, ids)
    z = x @ active.T
    z[torch.arange(len(x), device=x.device), y] -= .35
    loss = F.cross_entropy(z.mul_(30), y)
    return loss.detach(), *torch.autograd.grad(loss, (x, w))


@torch.no_grad()
def tiled(x, w, y, width):
    rows = torch.arange(len(x), device=x.device)

    def scores(start, block):
        local = y - start
        col = local.clamp(0, len(block) - 1)
        hit = (col == local).to(x.dtype)
        z = x @ block.T
        z[rows, col] -= .35 * hit
        return z.mul_(30), col, hit

    partial = []
    target = x.new_zeros(len(x))
    for start in range(0, len(w), width):
        z, col, hit = scores(start, w[start:start + width])
        target += z[rows, col] * hit
        partial.append(z.logsumexp(1))
        del z
    lse = torch.stack(partial).logsumexp(0)

    dx, dw = torch.zeros_like(x), torch.empty_like(w)
    for start in range(0, len(w), width):
        block = w[start:start + width]
        p, col, hit = scores(start, block)
        p.sub_(lse[:, None]).exp_()
        p[rows, col] -= hit
        p.mul_(30 / len(x))
        dx.addmm_(p, block)
        torch.mm(p.T, x, out=dw[start:start + width])
        del p
    return (lse - target).mean(), dx, dw


def draw(x, w):
    # The generator labels the first B/4 classes in order. Keep all of them.
    n = len(x) // 4
    negatives = torch.randperm(len(w) - n, device=w.device)[:len(w) // 10 - n]
    return torch.cat([torch.arange(n, device=w.device), negatives + n])


def triplets(x, y):
    # The same 512 queries always have their three positives. Only negatives change.
    previous = None
    for size in (32, 128, 512):
        v = x.reshape(-1, size, x.size(1))
        labels = y.reshape(-1, size)
        sim = v @ v.mT
        same = labels[:, :, None] == labels[:, None, :]
        pos = same & ~torch.eye(size, dtype=torch.bool, device=x.device)
        sp = sim.masked_fill(~pos, torch.inf).amin(-1)
        sn = sim.masked_fill(same, -torch.inf).amax(-1)
        loss = (sn - sp + .4).relu().flatten()
        if previous is not None:
            assert (loss >= previous - 1e-5).all()
        previous = loss
        print(f"triplet B={size} active={loss.gt(0).sum().item()}/{len(x)} "
              f"mean={loss.mean().item():.8f} mean_pos={sp.mean():.6f} mean_neg={sn.mean():.6f}")


def verify(x, w, y, width):
    base, dx, dw = direct(x, w, y)
    loss, tx, tw = tiled(x, w, y, width)
    torch.testing.assert_close(loss, base, atol=2e-5, rtol=1e-5)
    for name, got, ref in (("dX", tx, dx), ("dW", tw, dw)):
        err = (got - ref).norm() / ref.norm()
        assert err < 1e-4, (name, err)
        print(f"tiled {name} rel_l2={err.item():.3g}")
    del tx, tw, dw
    ids = draw(x, w)
    a, ax, aw = direct(x, w, y, ids)
    b, bx, bw = direct(x, w.index_select(0, ids), y)
    for got, ref in ((a, b), (ax, bx), (aw[ids], bw)):
        torch.testing.assert_close(got, ref)
    assert a < base and len(aw) == len(w) and len(bw) == len(ids)
    print(f"full loss={base.item():.6f} sampled loss={a.item():.6f} "
          f"sampled dX rel_l2={((ax - dx).norm() / dx.norm()).item():.4f}")


def benchmark(name, run):
    torch.manual_seed(2026)
    for _ in range(3):
        run()
    torch.cuda.synchronize()
    start = torch.cuda.memory_allocated()
    torch.cuda.reset_peak_memory_stats()
    times = []
    for _ in range(15):
        t = time.perf_counter()
        run()
        torch.cuda.synchronize()
        times.append(1000 * (time.perf_counter() - t))
    peak = (torch.cuda.max_memory_allocated() - start) / 2**20
    print(f"{name} peak_extra_MiB={peak:.2f} median_ms={statistics.median(times):.3f} "
          f"ms={[round(t, 3) for t in times]}", flush=True)


if __name__ == "__main__":
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"PyTorch {torch.__version__} CUDA {torch.version.cuda} device={device}")
    torch.backends.cuda.matmul.allow_tf32 = False
    torch.set_num_threads(1)
    # Exercise targets in different tiles and an uneven last tile.
    x, w, y = data(32, 103, 32, device)
    verify(x, w, y, 5)
    if device == "cuda":
        print(torch.cuda.get_device_name(), "B=512 C=200000 D=512 FP32")
        x, w, y = data(512, 200_000, 512, device)
        triplets(x, y)
        verify(x, w, y, 20_000)
        print(f"inputs_MiB={sum(a.numel() * a.element_size() for a in (x, w, y)) / 2**20:.2f}")
        benchmark("full", lambda: direct(x, w, y))
        benchmark("tiled", lambda: tiled(x, w, y, 20_000))
        benchmark("10%-dense-grad", lambda: direct(x, w, y, draw(x, w)))
        benchmark("10%-compact-grad", lambda: direct(x, w.index_select(0, draw(x, w)), y))
    else:
        print("Checked on CPU. CUDA benchmark skipped.")
