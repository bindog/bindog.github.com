"""Build the blog's OFL webfont subsets. Supply upstream fonts and a built Jekyll site."""
import hashlib
import re
import sys
from html import unescape
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

repo = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
site = Path(sys.argv[2]) if len(sys.argv) > 2 else repo / "_site"
dest = repo / "assets/fonts"
assert (site / "index.html").is_file(), "Build the site before collecting code characters"


def load(filename, checksum):
    path = source / filename
    assert hashlib.sha256(path.read_bytes()).hexdigest() == checksum, path
    return TTFont(path, recalcTimestamp=False)


def export(font, name, characters):
    wanted = font.getBestCmap().keys() & characters
    options = subset.Options()
    options.name_IDs += [13, 14, 16, 17]
    builder = subset.Subsetter(options)
    builder.populate(unicodes=wanted)
    builder.subset(font)
    if name.startswith("bindog-"):
        # Plex is a Reserved Font Name. Name each modified font independently.
        style = "Semibold" if font["OS/2"].usWeightClass == 600 else "Text"
        family = "Bindog Sans SC" + (" Extended" if "extended" in name else "")
        face = family + " " + style
        for key, value in {1: face, 3: name, 4: face, 6: face.replace(" ", ""), 16: family, 17: style}.items():
            font["name"].removeNames(nameID=key)
            font["name"].setName(value, key, 3, 1, 0x409)
    output = dest / (name + ".woff2")
    font.flavor = "woff2"
    font.save(output)
    test = TTFont(output)
    assert wanted <= test.getBestCmap().keys()
    if "fvar" in font:
        assert "wght" in {axis.axisTag for axis in test["fvar"].axes}
    print(name, len(wanted), output.stat().st_size)


latin = set(range(0x250)) | set(range(0x1E00, 0x1F00))
# Kramdown turns English apostrophes into ’. Falling back to a CJK face makes them full-width.
western = latin | {0x2018, 0x2019}
export(load("InterVariable.woff2", "693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3"), "inter", western)
export(load("InterVariable-Italic.woff2", "e564f652916db6c139570fefb9524a77c4d48f30c92928de9db19b6b5c7a262a"), "inter-italic", western)
export(load("STIXTwoText[wght].ttf", "7962b8b7811e6a896c9a91a0bccbb5241047770eb24d4997c5cb5fe21d5c0df2"), "stix-two-text", western)
export(load("STIXTwoText-Italic[wght].ttf", "88c0e2e316eaff56eddc9e51e4850317e2a1e490bbf758b2dec4793aedba9c74"), "stix-two-text-italic", western)

# Listing pages need only metadata, interface labels and common punctuation.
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

for weight, checksum in (
    ("Text", "1b27447b0022d243d0c0144c9e4fb40106aa10ec3deb21035de62aca6af01089"),
    ("SemiBold", "31c2e2375deec6d2ea3d371bec2d3cb2bfe43a51a9e8af986d5b25cd7cb279d3"),
):
    filename = "IBMPlexSansSC-" + weight + ".woff2"
    name = "bindog-sc-" + weight.lower()
    export(load(filename, checksum), name, common - latin)
    export(load(filename, checksum), name + "-extended", body - common - latin)

serif = load("NotoSerifSC[wght].ttf", "050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9")
export(serif, "noto-serif-sc", (common | body) - latin)

# The GBK table alone adds nearly 2,000 ideographs to the code font.
mono = latin | set(range(0x2500, 0x25A0))
code, tables = set(), set()
for page in site.rglob("*.html"):
    html = page.read_text()
    target = tables if 'class="prose extended-code"' in html else code
    for _, text in re.findall(r"<(pre|code|kbd|samp)\b[^>]*>(.*?)</\1>", html, re.S):
        target.update(map(ord, unescape(re.sub(r"<[^>]+>", "", text))))
regular = ("MapleMonoNormalNL-NF-CN-Regular.ttf", "446ba8586f8c99fc044da4b64b114028799c774cd07112b5cb7027bb551192f0")
maple = load(*regular)
cmap = maple.getBestCmap()
assert maple["hmtx"][cmap[ord("汉")]][0] == 2 * maple["hmtx"][cmap[ord("W")]][0]
export(maple, "maple-mono-latin", mono)
export(load(*regular), "maple-mono-sc", code - mono)
export(load(*regular), "maple-mono-sc-extended", tables - code - mono)
