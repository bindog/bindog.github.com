// Run via agent-browser eval on an article or index page. Restore all open states.
(async () => {
  await document.fonts.ready;
  const select = (s) => [...document.querySelectorAll(s)];
  const errors = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  const category = document.querySelector(".byline a[href*='/category/']");
  const academic = ["理论", "学术"].includes(category?.textContent);
  check(academic === document.documentElement.classList.contains("academic"), "category theme");
  const family = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
  if (category) {
    check(family("article.prose").includes(academic ? "STIX Two Text" : "IBM Plex Sans"), "body type");
    check(family("h1").includes(academic ? "HarmonyOS Sans SC" : "Bindog Sans SC"), "heading type");
    for (const node of select("article pre, article code")) {
      check(getComputedStyle(node).fontFamily.includes("Maple Mono Normal NL NF CN"), "code type");
    }
  }
  if (document.querySelector(".directory")) {
    const icon = (s) => document.querySelector(s + " use")?.getAttribute("href");
    const active = icon(".site-header [aria-current=page]");
    check(active && active === icon(".directory .page-heading"), "directory icon");
  }
  const related = select("#similar_posts a").map(a => a.pathname);
  check(!related.includes(location.pathname) && new Set(related).size === related.length, "related links");
  const listings = select(".prose details.listing");
  check(select("article pre").length === listings.length, "missing code header");
  let lines = 0;
  for (const [i, listing] of listings.entries()) {
    const header = listing.querySelector("summary");
    const pre = listing.querySelector("pre");
    const wrap = listing.parentElement.querySelector(".line-wrap");
    check(wrap && wrap.offsetHeight === header.offsetHeight &&
      wrap.getBoundingClientRect().left > header.querySelector(".icon-chevron").getBoundingClientRect().right, "toolbar overlap " + i);
    const original = pre.textContent;
    const open = listing.open;
    if (!open) header.click();
    const count = original ? original.split("\n").length - Number(original.endsWith("\n")) : 0;
    const numbers = [...pre.querySelectorAll(".gutter")];
    check(numbers.length === count && numbers.every((n, j) => +n.dataset.line === j + 1), "numbers " + i);
    check(numbers.every(n => n.tabIndex === -1 || n.tabIndex === 0) &&
      numbers.filter(n => n.tabIndex === 0).length === Math.min(count, 1), "keyboard " + i);
    check(header.querySelector(".line-count").textContent === count + " 行", "count " + i);
    const height = parseFloat(getComputedStyle(pre).lineHeight);
    check(numbers.every(n => n.clientHeight >= height && n.clientHeight === n.nextElementSibling.clientHeight), "line height " + i);
    check(wrap.ariaPressed === "true" && pre.scrollWidth <= pre.clientWidth + 1, "wrap " + i);
    const target = numbers.find(n => n.clientHeight > height) || numbers[0];
    if (target) {
      const background = () => getComputedStyle(target.parentElement).backgroundColor;
      const idle = background();
      target.nextElementSibling.click();
      check(target.ariaPressed === "true" && background() !== idle, "highlight " + i);
      wrap.click();
      check(wrap.ariaPressed === "false" && getComputedStyle(pre).whiteSpace === "pre" && target.ariaPressed === "true", "unwrap " + i);
      wrap.click();
      target.click();
      check(target.ariaPressed === "false" && background() === idle && wrap.ariaPressed === "true", "reset " + i);
    }
    check(pre.clientWidth > 0 && pre.scrollHeight <= pre.clientHeight + 1, "clipped " + i);
    header.click();
    check(!listing.open && listing.clientHeight === header.offsetHeight, "collapse " + i);
    if (open) header.click();
    check(listing.open === open && pre.textContent === original, "restore " + i);
    lines += count;
  }
  for (const ref of select("a.footnote")) {
    const note = document.getElementById(ref.hash.slice(1));
    const back = note?.querySelector(".reversefootnote");
    check(back?.hash === "#" + ref.parentElement.id, "footnote " + ref.hash);
  }
  for (const img of select("article img[srcset]")) {
    const { width, height } = img.getBoundingClientRect();
    check(img.closest("a.zoom")?.getAttribute("href") === img.srcset, "missing original " + img.alt);
    check(width > 0 && width <= img.closest("article").clientWidth + 1 &&
      Math.abs(height - width * img.getAttribute("height") / img.getAttribute("width")) < 1, "image fit " + img.alt);
  }
  for (const img of select("article .scan img")) {
    const square = img.parentElement.getBoundingClientRect();
    const box = img.closest(".support").getBoundingClientRect();
    check(img.closest("a")?.href === img.src && square.width >= 120 &&
      Math.abs(square.width - square.height) < 1 && box.left >= 0 && box.right <= innerWidth, "payment code");
  }
  check(!select("article > p").some(p => /^#{2,6}[^#]/.test(p.textContent)), "unparsed heading");
  for (const svg of select("svg.pixel-art, svg.icon")) {
    check(svg.getBBox().width > 0, "icon " + svg.querySelector("use")?.getAttribute("href"));
  }
  check(!document.querySelector(".katex-error"), "KaTeX");
  check(!/\\\(|\\\[/.test(document.querySelector(".toc")?.innerText || ""), "TOC formula");
  check(document.documentElement.scrollWidth <= innerWidth, "viewport overflow");
  return { blocks: listings.length, lines, errors };
})()
