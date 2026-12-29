"""torchrun --standalone --nproc-per-node=4 parallel_ce.py  (CPU / Gloo)"""
from math import exp

import torch
import torch.distributed as dist
from torch.distributed.device_mesh import init_device_mesh
from torch.distributed.tensor import DTensor, Shard
from torch.distributed.tensor.parallel import loss_parallel
from torch.nn import functional as F
from torch.nn.parallel import DistributedDataParallel


class ParallelCE(torch.autograd.Function):
    """Mean cross entropy for class shards, replicated integer targets, no smoothing."""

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
    def backward(ctx, upstream):
        p, rows, cols = ctx.saved_tensors
        scale = upstream / p.size(0)
        grad = p * scale
        grad[rows, cols] -= scale
        return grad, None, None


def check(z, y, mesh):
    # Only the test oracle has a full tensor. Neither parallel loss gathers logits.
    z.requires_grad_()
    ref = F.cross_entropy(z, y)
    (7 * ref).backward()
    rank, size = dist.get_rank(), dist.get_world_size()
    local = z.detach().chunk(size, 1)[rank].contiguous().requires_grad_()
    start = rank * ((z.size(1) + size - 1) // size)
    expected = z.grad.chunk(size, 1)[rank]
    for method in ("packed", "native"):
        local.grad = None
        if method == "packed":
            loss = ParallelCE.apply(local, y, start)
            (7 * loss).backward()
        else:
            shard = DTensor.from_local(local, mesh, [Shard(1)], shape=z.shape, stride=z.stride())
            with loss_parallel():
                loss = F.cross_entropy(shard, y)
                (7 * loss).backward()
            loss = loss.to_local()
        torch.testing.assert_close(loss, ref, rtol=1e-10, atol=1e-12)
        torch.testing.assert_close(local.grad, expected, rtol=1e-10, atol=1e-12)
    if rank == 0:
        print(f"{tuple(z.shape)}  loss={ref.item():.10f}  packed/native gradients OK")
    return ref.detach()


def check_ddp():
    """One global mean, a sharded AM-softmax head, and a replicated encoder."""
    torch.manual_seed(2019)
    rank, size = dist.get_rank(), dist.get_world_size()
    x = torch.randn(16, 5, dtype=torch.float64)
    w = torch.randn(12, 7, dtype=torch.float64, requires_grad=True)
    y = torch.arange(len(x)) % len(w)
    encoder = torch.nn.Linear(5, 7, bias=False, dtype=x.dtype)

    def logits(features, weights, start):
        z = F.linear(F.normalize(features), F.normalize(weights))
        rows, = torch.where((start <= y) & (y < start + len(weights)))
        z[rows, y[rows] - start] -= 0.35
        return 30 * z

    ref = F.cross_entropy(logits(encoder(x), w, 0), y)
    d_encoder, d_fc = torch.autograd.grad(ref, (encoder.weight, w))
    ddp = DistributedDataParallel(encoder)
    local = w.detach().chunk(size)[rank].requires_grad_()
    start = rank * len(local)
    for factor in (1, size):
        ddp.zero_grad()
        local.grad = None
        f = ddp(x.chunk(size)[rank])
        features = f.new_empty(len(x), f.size(1))
        dist.all_gather_into_tensor(features, f.detach())
        z = logits(features.requires_grad_(), local, start)
        loss = ParallelCE.apply(z, y, start)
        loss.backward()
        grad = torch.empty_like(f)
        dist.reduce_scatter_tensor(grad, features.grad, op=dist.ReduceOp.SUM)
        f.backward(grad * factor)  # Only the encoder goes through DDP's average.
        torch.testing.assert_close(loss, ref)
        torch.testing.assert_close(local.grad, d_fc.chunk(size)[rank])
        torch.testing.assert_close(encoder.weight.grad, d_encoder * (factor / size))
        if rank == 0:
            ratio = encoder.weight.grad.norm() / d_encoder.norm()
            print(f"feature grad x{factor}: loss OK, FC grad OK, encoder grad ratio={ratio:.4f}")


def random_centers():
    # Same distribution as the demo, with a fixed unit feature and target cosine.
    torch.manual_seed(2019)
    x = torch.full((256,), 1 / 16)
    z = torch.empty(3_000_000, dtype=torch.float64)
    z[0] = 12
    for block in z[1:].split(8192):
        w = torch.empty(len(block), 256).uniform_(-1, 1)
        block.copy_(30 * (F.normalize(w) @ x))
    p = z.softmax(0)
    assert p.argmax().item() == 0
    print(f"random: max negative={z[1:].max():.6f}  p(target)={p[0]:.8f}  "
          f"p(ranks 1-3)={p[750000:].sum():.8f}")


if __name__ == "__main__":
    torch.set_num_threads(1)
    dist.init_process_group("gloo")
    try:
        rank = dist.get_rank()
        assert dist.get_world_size() == 4
        mesh = init_device_mesh("cpu", (4,))
        for count in (751, 3_000_000):
            z = torch.zeros(1, count, dtype=torch.float64)
            z[0, 0] = 12
            ref = check(z, torch.tensor([0]), mesh)
            if count == 751:
                initial_loss, initial_grad = ref, z.grad
            share = z.grad[0, (count + 3) // 4:].sum().item() / 7
            assert abs(share - (count - (count + 3) // 4) / (exp(12) + count - 1)) < 1e-10
            if rank == 0:
                print(f"p(target)={1 + z.grad[0, 0].item()/7:.8f}  p(ranks 1-3)={share:.8f}")
        masked = z.detach()
        masked[:, 751:] = -torch.inf
        torch.testing.assert_close(check(masked, torch.tensor([0]), mesh), initial_loss)
        torch.testing.assert_close(masked.grad[:, :751], initial_grad)
        assert not masked.grad[:, 751:].count_nonzero()
        if rank == 0:
            print("masked: same loss and gradients as 751, all extra gradients zero")
        torch.manual_seed(2019)
        z = torch.randn(8, 15, dtype=torch.float64) * 30
        z[0, 0] = -1000  # An underflowed target probability must still give a finite loss.
        check(z, torch.tensor([0, 4, 8, 14, 0, 3, 7, 12]), mesh)
        check_ddp()
    finally:
        dist.destroy_process_group()
    if rank == 0:
        random_centers()
