"""python fixed_centers.py digits.zip

Use the original ZIP from UCI Optical Recognition of Handwritten Digits,
E. Alpaydin & C. Kaynak (1998), https://doi.org/10.24432/C50P49 (CC BY 4.0).
"""
import hashlib
import sys
from zipfile import ZipFile

import torch
from torch import nn
from torch.nn import functional as F


def digits(archive, name, digest):
    with archive.open("optdigits." + name) as split:
        data = split.read(1 << 20)  # Both official splits are smaller than 1 MiB.
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected UCI file: optdigits.{name}")
    rows = torch.tensor([list(map(int, line.split(b","))) for line in data.splitlines()])
    return rows[:, :-1] / 16, rows[:, -1]


def load(path):
    with ZipFile(path) as archive:
        x, y = digits(archive, "tra", "e1b683cc211604fe8fd8c4417e6a69f31380e0c61d4af22e93cc21e9257ffedd")
        test, labels = digits(archive, "tes", "6ebb3d2fee246a4e99363262ddf8a00a3c41bee6014c373ed9d9216ba7f651b8")
    assert (len(x), len(test)) == (3823, 1797)
    return x, y, test, labels


def train(x, y, test, classes, seed, mode):
    torch.manual_seed(seed)
    model = nn.Sequential(nn.Linear(64, 64), nn.ReLU(), nn.Linear(64, 10))
    if mode in ("random", "shared"):
        init = seed if mode == "random" else seed - seed % 2
        rng = torch.Generator().manual_seed(1000 + init)
        w = F.normalize(torch.randn(10, 10, generator=rng)[:classes])
    else:
        w = torch.eye(10)[:classes]
    parameters = list(model.parameters())
    if mode != "fixed":
        parameters.append(w.requires_grad_())
    optimizer = torch.optim.Adam(parameters, lr=0.003)
    # Keep minibatch order the same when only the classifier changes.
    rng = torch.Generator().manual_seed(seed)
    x, y = x[y < classes], y[y < classes]
    for _ in range(25):
        for i in torch.randperm(len(y), generator=rng).split(128):
            scores = F.normalize(model(x[i])) @ F.normalize(w).T
            loss = F.cross_entropy(16 * scores, y[i])
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
    with torch.no_grad():
        return F.normalize(model(test))


def rank1(query, gallery, labels):
    scores = query @ gallery.T
    scores.fill_diagonal_(-torch.inf)  # Never retrieve the query image itself.
    return (labels[scores.argmax(1)] == labels).double().mean() * 100


if __name__ == "__main__":
    torch.set_num_threads(1)
    x, y, test, labels = load(sys.argv[1])
    print("mode,shift,seed,seen_old_old,seen_new_new,seen_new_old,unseen_old_old,unseen_new_new,unseen_new_old")
    for mode in ("random", "shared", "one-hot", "fixed"):
        runs = []
        for shift in range(10):
            targets = (y - shift) % 10
            ids = (labels - shift) % 10
            groups = (ids < 4, ids >= 6)
            for seed in range(0, 10, 2):
                old = train(x, targets, test, 4, seed, mode)
                new = train(x, targets, test, 6, seed + 1, mode)
                scores = torch.stack([rank1(q[m], g[m], ids[m]) for m in groups
                                      for q, g in ((old, old), (new, new), (new, old))])
                assert torch.isfinite(scores).all()
                runs.append(scores)
                print(mode, shift, seed, *scores.tolist(), sep=",")
        print(mode, "mean", "", *torch.stack(runs).mean(0).tolist(), sep=",")
