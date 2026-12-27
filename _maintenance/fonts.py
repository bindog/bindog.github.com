"""Build the site's WOFF2 subsets from Noto Sans SC and Inter (FontTools + Brotli)."""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

repo = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
dest = repo / "assets/fonts"


def write_subset(path, checksum, name, characters):
    path = source / path
    assert hashlib.sha256(path.read_bytes()).hexdigest() == checksum, path
    font = TTFont(path, recalcTimestamp=False)
    wanted = font.getBestCmap().keys() & characters
    options = subset.Options()
    options.name_IDs += [13, 14]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=wanted)
    subsetter.subset(font)
    font.flavor = "woff2"
    output = dest / (name + ".woff2")
    font.save(output)
    test = TTFont(output)
    assert wanted <= test.getBestCmap().keys()
    assert "wght" in {axis.axisTag for axis in test["fvar"].axes}
    print(name, len(wanted), output.stat().st_size)


latin = set(range(0x250)) | set(range(0x1E00, 0x1F00))
write_subset("InterVariable.woff2", "693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3", "inter", latin)
write_subset("InterVariable-Italic.woff2", "e564f652916db6c139570fefb9524a77c4d48f30c92928de9db19b6b5c7a262a", "inter-italic", latin)

# Keep the index independent of the much larger article font.
common = set(range(0x3000, 0x3040)) | set(range(0xFF01, 0xFF60)) | set(map(ord, "·‘’“”…—–"))
body = set()
for post in (repo / "_posts").glob("*.md"):
    _, meta, prose = post.read_text().split("---\n", 2)
    common.update(map(ord, meta))
    body.update(map(ord, prose))
for pattern in ("*.html", "_config.yml", "404.md", "_layouts/*", "_includes/*", "page/*",
                "assets/js/post.js", "assets/js/algorithms.js", "assets/js/greeting.js", "txs/*.html"):
    for path in repo.glob(pattern):
        common.update(map(ord, path.read_text()))

noto = "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da"
write_subset("NotoSansSC.ttf", noto, "noto-sans-sc", common - latin)
write_subset("NotoSansSC.ttf", noto, "noto-sans-sc-text", body - common - latin)
