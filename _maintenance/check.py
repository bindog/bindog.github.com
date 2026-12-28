"""Check a built Jekyll site and its archived attachments using the standard library."""
import csv
import hashlib
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

repo = Path(__file__).resolve().parents[1]
site = Path(sys.argv[1] if len(sys.argv) > 1 else repo / "_site").resolve()
with (repo / "_data/images.csv").open() as stream:
    images = list(csv.DictReader(stream))

attachments = {}
for image in images:
    file = image["file"]
    uuid = image["uuid"]
    if file:
        data = (site / file.lstrip("/")).read_bytes()
        assert hashlib.sha256(data).hexdigest() == image["sha256"], file
    if uuid:
        assert uuid not in attachments, uuid
        attachments[uuid] = image
    if image["source"].startswith(("_posts/", "_drafts/")) and uuid:
        assert uuid in (repo / image["source"]).read_text(), image["source"]

seen = set()
ids = {}
links = []
site_url = "https://bindog.github.io"


class Page(HTMLParser):
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in ids[self.path], (self.path, a["id"])
            ids[self.path].add(a["id"])
        if tag == "a" and a.get("class") == "footnote":
            assert a.get("role") == "doc-noteref", self.path
        assert a.get("role") != "doc-endnote", self.path
        if tag == "img":
            assert a.get("alt") is not None, (self.path, a)
            src = a["src"]
            if src.startswith("https://github.com/"):
                uuid = src.rsplit("/", 1)[-1]
                image = attachments[uuid]
                for attr, field in [("srcset", "file"), ("width", "width"), ("height", "height")]:
                    assert a.get(attr) == image[field], (self.path, attr, uuid)
                seen.add(uuid)
            else:
                assert src.startswith(("/assets/", "data:")), (self.path, src)
        if tag == "link" and a.get("rel") == "canonical":
            assert a["href"] == site_url + self.path.removesuffix("index.html"), self.path
        if tag in ("script", "link", "img", "image", "source", "use", "a"):
            url = a.get("href") or a.get("src")
            if url:
                links.append((self.path, url))
                if tag not in ("a", "img"):
                    assert url.startswith(("/", "#", site_url + "/")) and not url.startswith("//"), url


for path in sorted(site.rglob("*.html")):
    page = Page()
    page.path = "/" + path.relative_to(site).as_posix()
    ids[page.path] = set()
    html = path.read_text()
    assert "clientSecret" not in html and "cdn.mathjax.org" not in html, page.path
    assert ('class="zoom"' in html) == ('/assets/vendor/photoswipe/photoswipe.css' in html), page.path
    if '<img src="/assets/images/qrcode.png"' in html:
        assert html.count('class="support"') == 1 and 'class="pay" href="/assets/images/qrcode.png"' in html, page.path
        drink = "tea" if "一杯奶茶钱" in html else "coffee"
        assert f'/assets/images/drinks.svg#{drink}' in html, page.path
    if "<article" in html and "<pre" in html:
        assert '<template id="listing">' in html, page.path
        assert '<template id="code-line">' in html, page.path
        assert 'class="line-wrap" aria-pressed="true"' in html, page.path
    page.feed(html)
    page.close()

posts = [url for url in ids if re.match(r"/blog/\d{4}/", url)]
assert len(posts) == len(list((repo / "_posts").glob("*.md"))), len(posts)
assert seen == {uid for uid, row in attachments.items() if row["file"]}, seen.symmetric_difference(attachments)
for path in (site / "assets/images").glob("*.svg"):
    root = ET.parse(path).getroot()
    if path.name in ("ui.svg", "topics.svg", "drinks.svg"):
        assert root.get("shape-rendering") == "crispEdges", path
        for vector in root.iter("{http://www.w3.org/2000/svg}path"):
            # Pixel silhouettes use integer coordinates and axis-aligned segments.
            assert re.fullmatch(r"[MmHhVvZz0-9, -]+", vector.attrib["d"]), path
    ids["/" + path.relative_to(site).as_posix()] = {
        el.attrib["id"] for el in root.iter() if "id" in el.attrib
    }
for path in site.rglob("*.css"):
    for url in re.findall(r"""url\(["']?([^"')]+)""", path.read_text()):
        assert not urlsplit(url).scheme, (path, url)
        links.append(("/" + path.relative_to(site).as_posix(), url))
for origin, href in links:
    link = urlsplit(urljoin(origin, href))
    if link.netloc and link.netloc != "bindog.github.io" or link.scheme not in ("", "https", "http"):
        continue
    dest = unquote(link.path)
    if (site / dest.lstrip("/")).is_dir():
        dest = dest.rstrip("/") + "/index.html"
    assert (site / dest.lstrip("/")).is_file(), (origin, href)
    if link.fragment and dest in ids:
        assert unquote(link.fragment) in ids[dest], (origin, href)

items = ET.parse(site / "feed.xml").findall("./channel/item")
assert len(items) == min(10, len(posts))
for item in items:
    url = item.findtext("link")
    assert url.startswith(site_url + "/blog/") and url == item.findtext("guid"), url
    assert urlsplit(url).path + "index.html" in posts, url
print(f"{sum(k.endswith('.html') for k in ids)} pages, {len(posts)} posts, {len(seen)} mirrored images, "
      f"{len(links)} links, {len(items)} RSS items checked")
