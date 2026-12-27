"""Subset unmodified LXGW WenKai Screen v1.530 fonts for web delivery (FontTools + Brotli)."""
from pathlib import Path
import hashlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

repo = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
dest = repo / "assets/fonts"
regular = source / "LXGWWenKaiScreen.ttf"
mono = source / "LXGWWenKaiMonoScreen.ttf"


def subset_font(file, characters, name):
    font = TTFont(file, recalcTimestamp=False)
    wanted = set(map(ord, characters)) & font.getBestCmap().keys()
    options = subset.Options()
    options.hinting = False
    keep = subset.Subsetter(options)
    keep.populate(unicodes=wanted)
    keep.subset(font)
    font.flavor = "woff2"
    output = dest / (name + ".woff2")
    font.save(output)
    assert wanted <= TTFont(output).getBestCmap().keys()
    print(name, len(wanted), output.stat().st_size)


assert hashlib.sha256(regular.read_bytes()).hexdigest() == "abd13364163e3cd84372b333f2fdcee9efb848634668f1c0ce5788dcd059ee61"
assert hashlib.sha256(mono.read_bytes()).hexdigest() == "5588b8631e47250b335dd049907b823845ef709af625ff33bafe3ec98b48d71f"
latin = set(map(chr, range(32, 256)))
common = set(latin)
body = set()
for path in (repo / "_posts").glob("*.md"):
    _, meta, article = path.read_text().split("---\n", 2)
    common.update(meta)
    body.update(article)
for pattern in ["*.html", "_config.yml", "404.md", "_layouts/*", "_includes/*", "page/*", "assets/js/post.js", "assets/js/algorithms.js", "txs/*.html"]:
    for path in repo.glob(pattern):
        common.update(path.read_text())

subset_font(regular, common, "screen")
subset_font(regular, body - common, "articles")
subset_font(mono, latin, "mono")
