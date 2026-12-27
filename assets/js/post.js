const article = document.querySelector("article");

// Kramdown wraps TeX in \(…\) or \[…\]. Keep all other dollar signs literal.
if (window.renderMathInElement) {
  renderMathInElement(article, {
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
    ],
    strict: "ignore",
  });
}

for (const table of article.querySelectorAll("table:not(.rouge-table)")) {
  const frame = document.createElement("div");
  frame.className = "table-scroll";
  table.before(frame);
  frame.append(table);
}

// Allow keyboard scrolling only where the content is actually wider.
const scrollable = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    if (target.scrollWidth > target.clientWidth + 1) target.tabIndex = 0;
    else target.removeAttribute("tabindex");
  }
});
for (const box of article.querySelectorAll("pre, .katex-display, .table-scroll")) {
  scrollable.observe(box);
}

const toc = document.querySelector(".toc details");
if (toc) {
  const narrow = matchMedia("(max-width: 58rem)");
  const resize = () => {
    toc.open = !narrow.matches;
  };
  resize();
  narrow.addEventListener("change", resize);
  toc.addEventListener("click", (event) => {
    if (narrow.matches && event.target.closest("a")) toc.open = false;
  });

  const nav = toc.querySelector("nav");
  const chapters = Array.from(nav.querySelectorAll("a"), (link) => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
  })).reverse();
  let current;
  function markChapter() {
    if (narrow.matches || !toc.open) return;
    const active = chapters.find((c) => c.heading?.getBoundingClientRect().top <= 48)?.link;
    if (active === current) return;
    current?.removeAttribute("aria-current");
    current = active;
    if (!current) return;
    current.setAttribute("aria-current", "location");
    const item = current.getBoundingClientRect();
    const box = nav.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom) {
      nav.scrollTop += item.top - box.top - box.height / 3;
    }
  }
  document.addEventListener("scroll", markChapter, { passive: true });
  toc.addEventListener("toggle", markChapter);
  window.addEventListener("load", markChapter);
}
