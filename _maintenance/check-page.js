// Run via agent-browser eval on an article or index page. Restore all open states.
(async () => {
  await document.fonts.ready;
  const select = (s) => [...document.querySelectorAll(s)];
  const errors = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  const listings = select(".prose details.listing");
  check(select("article pre").length === listings.length, "missing code header");
  let lines = 0;
  for (const [i, listing] of listings.entries()) {
    const header = listing.querySelector("summary");
    const pre = listing.querySelector("pre");
    const gutter = listing.querySelector(".gutter");
    const copy = listing.parentElement.querySelector(".copy");
    check(copy && copy.getBoundingClientRect().left > header.querySelector(".icon-chevron").getBoundingClientRect().right, "copy overlap " + i);
    const original = pre.textContent;
    const open = listing.open;
    if (!open) header.click();
    const count = original.split("\n").length - Number(original.endsWith("\n"));
    const numbers = gutter.dataset.lines.split("\n");
    check(numbers.length === count && numbers.every((n, j) => +n === j + 1), "numbers " + i);
    check(header.querySelector(".line-count").textContent === count + " 行", "count " + i);
    const style = getComputedStyle(pre);
    check(Math.abs(pre.clientHeight - gutter.clientHeight) < 2, "line height " + i);
    check(getComputedStyle(gutter).lineHeight === style.lineHeight, "gutter " + i);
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
  check(!document.querySelector("article img[srcset]:not(.zoom img, a img)"), "missing zoom");
  for (const svg of select("svg.pixel-art, svg.icon:not(dialog:not([open]) svg)")) {
    check(svg.getBBox().width > 0, "icon " + svg.querySelector("use")?.getAttribute("href"));
  }
  check(!document.querySelector(".katex-error"), "KaTeX");
  check(!/\\\(|\\\[/.test(document.querySelector(".toc")?.innerText || ""), "TOC formula");
  check(document.documentElement.scrollWidth <= innerWidth, "viewport overflow");
  return { blocks: listings.length, lines, errors };
})()
