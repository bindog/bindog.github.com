const article = document.querySelector("article");

// Kramdown wraps TeX in \(…\) or \[…\]. Keep all other dollar signs literal.
if (window.renderMathInElement) {
  renderMathInElement(document.querySelector(".reading"), {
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

// Jekyll's highlight tag and fenced Markdown store the language in different places.
const languages = {
  js: "JavaScript",
  javascript: "JavaScript",
  cpp: "C++",
  html: "HTML",
  plaintext: "文本",
};
const template = document.getElementById("listing");
for (const pre of article.querySelectorAll("pre")) {
  const wrapper = pre.closest(".highlighter-rouge, figure.highlight") || pre;
  const lang = pre.querySelector("code")?.dataset.lang
    || wrapper.className.match(/language-([\w+-]+)/)?.[1]
    || "plaintext";
  const lines = pre.textContent.replace(/\n$/, "").split("\n").length;
  const listing = template.content.firstElementChild.cloneNode(true);
  listing.querySelector(".language").textContent = languages[lang] || lang[0].toUpperCase() + lang.slice(1);
  listing.querySelector(".line-count").textContent = lines + " 行";
  // Keep line numbers outside the code so copying preserves whitespace and syntax.
  listing.querySelector(".gutter").dataset.lines = Array.from({ length: lines }, (_, i) => i + 1).join("\n");
  wrapper.replaceWith(listing);
  listing.querySelector(".source").append(pre);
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
