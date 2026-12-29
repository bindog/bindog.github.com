"""Small retrieval experiment. Run locally or with colab run --gpu T4 --timeout 180.
Images: AT&T Laboratories Cambridge, The Database of Faces (ORL).
https://www.cl.cam.ac.uk/research/dtg/attarchive/facedatabase.html
No images, embeddings or model weights are saved.
"""
import hashlib
from io import BytesIO
from urllib.request import urlopen
from zipfile import ZipFile

from PIL import Image
import torch
from torch import nn
from torch.nn import functional as F


def images():
    url = "https://www.cl.cam.ac.uk/Research/DTG/attarchive/pub/data/att_faces.zip"
    with urlopen(url, timeout=45) as response:
        blob = response.read(4_000_000)
    if hashlib.sha256(blob).hexdigest() != "509d763bd2276aa054d260d7f1000e8be212738134f2f83d8ff13bc2adf1c8ec":
        raise ValueError("Unexpected AT&T archive")
    frames = []
    with ZipFile(BytesIO(blob)) as z:
        for person in range(1, 41):
            for photo in range(1, 11):
                with Image.open(BytesIO(z.read(f"s{person}/{photo}.pgm"))) as im:
                    assert im.size == (92, 112) and im.mode == "L"
                    frames.append(bytearray(im.tobytes()))
    x = torch.frombuffer(bytearray().join(frames), dtype=torch.uint8).float()
    x = F.avg_pool2d(x.view(400, 1, 112, 92), 2)
    x = (x - x.mean((2, 3), keepdim=True)) / x.std((2, 3), keepdim=True).clamp_min(1e-5)
    rng = torch.Generator().manual_seed(2019)
    people = torch.randperm(40, generator=rng)
    photos = torch.stack([torch.randperm(10, generator=rng) for _ in people])
    return x.view(40, 10, 1, 56, 46)[people[:, None], photos]


def train(data, classes, seed, mode):
    torch.manual_seed(seed)
    model = nn.Sequential(
        nn.Conv2d(1, 16, 5, stride=2, padding=2), nn.BatchNorm2d(16), nn.ReLU(),
        nn.Conv2d(16, 32, 3, stride=2, padding=1), nn.BatchNorm2d(32), nn.ReLU(),
        nn.AvgPool2d(2), nn.Flatten(), nn.Linear(32 * 7 * 6, 40)
    ).to(data.device)
    x = data[:classes, :6].flatten(0, 1)
    y = torch.arange(classes, device=x.device).repeat_interleave(6)
    same = y[:, None] == y[None, :]
    positive = same.clone().fill_diagonal_(False)
    parameters = list(model.parameters())
    if mode == "random":
        w = F.normalize(torch.randn(classes, 40, device=x.device)).requires_grad_()
        parameters.append(w)
    else:
        w = torch.eye(40, device=x.device)[:classes]
    opt = torch.optim.Adam(parameters, lr=.001)
    for _ in range(60):
        z = F.normalize(model(x))
        loss = 0
        if mode != "triplet":
            loss = F.cross_entropy(16 * (z @ F.normalize(w).T), y)
        if mode in ("triplet", "fixed+triplet"):
            sim = z @ z.T
            sp = sim.masked_fill(~positive, torch.inf).amin(1)
            sn = sim.masked_fill(same, -torch.inf).amax(1)
            loss = loss + F.relu(sn - sp + .2).mean()
        opt.zero_grad(set_to_none=True)
        loss.backward()
        opt.step()
    model.eval()
    with torch.no_grad():
        z = F.normalize(model(data.flatten(0, 1))).view(40, 10, 40)
        assert torch.isfinite(z).all()
        return z.cpu().double()


def evaluate(old, new):
    # Fit on the 96 training photos shared by the two models, with no test images.
    a, b = [z[:16, :6].flatten(0, 1) for z in (new, old)]
    u, _, vh = torch.linalg.svd(a.T @ b)
    r = u @ vh
    torch.testing.assert_close(r.T @ r, torch.eye(40, dtype=r.dtype))
    assert (a @ r - b).norm() <= (a - b).norm() + 1e-10
    result = []
    for group in (slice(0, 16), slice(24, 40)):
        o, n = [z[group, 6:].flatten(0, 1) for z in (old, new)]
        for q, g in ((o, o), (n, n), (n, o), (n @ r, o)):
            scores = (q @ g.T).fill_diagonal_(-torch.inf)
            hits = scores.argmax(1)
            assert scores.shape == (64, 64) and (hits != torch.arange(64)).all()
            result.append(int((hits // 4 == torch.arange(64) // 4).sum()))
    return result


if __name__ == "__main__":
    torch.set_num_threads(1)
    torch.backends.cudnn.deterministic = True
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"# torch={torch.__version__} device={torch.cuda.get_device_name() if device == 'cuda' else device}", flush=True)
    x = images().to(device)
    print("mode,fold,seed,seen_oo,seen_nn,seen_no,seen_aligned,unseen_oo,unseen_nn,unseen_no,unseen_aligned")
    for mode in ("random", "fixed", "triplet", "fixed+triplet"):
        for fold in range(5):
            data = x.roll(-8 * fold, 0)
            for seed in (2019 + 4 * fold, 2021 + 4 * fold):
                old = train(data, 16, seed, mode)
                new = train(data, 24, seed + 1, mode)
                print(mode, fold, seed, *evaluate(old, new), sep=",", flush=True)
