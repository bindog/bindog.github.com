const article = document.querySelector("article");

// Keep the full HarmonyOS font off the critical path on a reader's first visit.
const root = document.documentElement;
if (root.classList.contains("academic") && !navigator.connection?.saveData) {
  window.addEventListener("load", () => root.style.setProperty("--harmony", '"HarmonyOS Sans SC Web"'));
}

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
// Rouge tokens can span several source lines. Keep the actual newlines for copy and selection.
function numberLines(pre) {
  const code = pre.querySelector("code") || pre;
  const template = document.getElementById("code-line").content.firstElementChild;
  const rows = [];
  let row;
  for (const token of code.childNodes) {
    for (let text of token.textContent.match(/[^\n]*\n|[^\n]+$/g) || []) {
      if (!row) {
        row = template.cloneNode(true);
        rows.push(row);
        const number = row.firstElementChild;
        number.dataset.line = rows.length;
        number.setAttribute("aria-label", "高亮第 " + rows.length + " 行");
        // Keep indentation with the first word, even when a long identifier wraps.
        const indent = text.match(/^[ \t]+/)?.[0];
        if (indent) {
          const pad = document.createElement("span");
          pad.className = "indent";
          pad.textContent = indent;
          let columns = 0;
          for (const ch of indent) columns += ch === "\t" ? 4 - columns % 4 : 1;
          row.lastElementChild.style.setProperty("--columns", columns);
          row.lastElementChild.append(pad);
          text = text.slice(indent.length);
          if (!text) continue;
        }
      }
      const part = token.cloneNode();
      part.textContent = text;
      row.lastElementChild.append(part);
      if (text.endsWith("\n")) row = null;
    }
  }
  if (!rows.length) return 0;
  code.replaceChildren(...rows);
  pre.style.setProperty("--digits", String(rows.length).length + "ch");

  let active;
  let cursor = rows[0].firstElementChild;
  cursor.tabIndex = 0;
  function moveTo(number) {
    cursor.tabIndex = -1;
    cursor = number;
    cursor.tabIndex = 0;
  }
  function mark(number) {
    active?.setAttribute("aria-pressed", "false");
    active = active === number ? null : number;
    active?.setAttribute("aria-pressed", "true");
  }
  pre.addEventListener("click", (event) => {
    const line = event.target.closest(".code-line");
    if (!line || (!event.target.closest(".gutter") && !getSelection().isCollapsed)) return;
    moveTo(line.firstElementChild);
    mark(cursor);
  });
  pre.addEventListener("keydown", (event) => {
    if (event.key === "Escape") mark(null);
    if (!event.target.matches(".gutter") || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    const line = event.target.parentElement;
    const next = event.key === "ArrowUp" ? line.previousElementSibling : line.nextElementSibling;
    if (!next) return;
    event.preventDefault();
    moveTo(next.firstElementChild);
    cursor.focus();
  });
  return rows.length;
}

const template = document.getElementById("listing");
for (const pre of article.querySelectorAll("pre")) {
  const wrapper = pre.closest(".highlighter-rouge, figure.highlight") || pre;
  const lang = pre.querySelector("code")?.dataset.lang
    || wrapper.className.match(/language-([\w+-]+)/)?.[1]
    || "plaintext";
  const lines = numberLines(pre);
  const snippet = template.content.firstElementChild.cloneNode(true);
  const listing = snippet.querySelector(".listing");
  listing.querySelector(".language").textContent = languages[lang] || lang[0].toUpperCase() + lang.slice(1);
  listing.querySelector(".line-count").textContent = lines + " 行";
  wrapper.replaceWith(snippet);
  listing.querySelector(".source").append(pre);
  const wrap = snippet.querySelector(".line-wrap");
  wrap.addEventListener("click", () => {
    wrap.setAttribute("aria-pressed", !pre.classList.toggle("unwrapped"));
  });
  const copy = snippet.querySelector(".copy");
  const status = copy.querySelector("[role=status]");
  let reset;
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(pre.textContent);
      copy.classList.add("done");
      status.textContent = "已复制";
    } catch {
      copy.classList.remove("done");
      listing.open = true;
      window.getSelection().selectAllChildren(pre);
      status.textContent = "已选中";
    }
    clearTimeout(reset);
    reset = setTimeout(() => {
      copy.classList.remove("done");
      status.textContent = "复制";
    }, 1800);
  });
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
  const trail = toc.querySelector(".trail");
  const chapters = Array.from(nav.querySelectorAll("a"), (link) => ({
    link,
    heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
  })).reverse();
  let current;
  function markChapter() {
    const end = article.getBoundingClientRect().bottom + scrollY - innerHeight;
    const progress = end > 0 ? Math.max(0, Math.min(1, scrollY / end)) : 1;
    trail.style.setProperty("--read", progress);
    trail.style.setProperty("--stride", Math.floor(scrollY / 72) % 2 ? "100%" : "0%");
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
  window.addEventListener("resize", markChapter);
  new ResizeObserver(markChapter).observe(article);
}

// The numbered links still work without hovering, including on touchscreens.
for (const ref of article.querySelectorAll("a.footnote")) {
  const note = document.getElementById(decodeURIComponent(ref.hash.slice(1)));
  ref.setAttribute("aria-label", "脚注 " + ref.textContent);
  ref.setAttribute("aria-describedby", note.id);
  note.querySelector(".reversefootnote").setAttribute("aria-label", "返回正文");
  const preview = document.createElement("div");
  preview.className = "note-preview";
  preview.setAttribute("aria-hidden", "true");
  preview.textContent = note.innerText.trim().replace(/↩$/, "").trim();
  let timer;
  function hide() {
    clearTimeout(timer);
    preview.remove();
  }
  function show() {
    const r = ref.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    document.body.append(preview);
    const { width, height } = preview.getBoundingClientRect();
    preview.style.left = Math.max(12, Math.min(r.left - 20, innerWidth - width - 12)) + "px";
    preview.style.top = (r.top > height + 18 ? r.top - height - 6 : r.bottom + 6) + "px";
  }
  ref.addEventListener("pointerenter", (event) => {
    clearTimeout(timer);
    if (event.pointerType === "mouse") timer = setTimeout(show, 240);
  });
  ref.addEventListener("focus", () => {
    if (ref.matches(":focus-visible")) timer = setTimeout(show, 80);
  });
  ref.addEventListener("blur", hide);
  ref.addEventListener("pointerleave", () => {
    clearTimeout(timer);
    timer = setTimeout(hide, 160);
  });
  preview.addEventListener("pointerenter", () => clearTimeout(timer));
  preview.addEventListener("pointerleave", hide);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); });
  // A final scroll event can arrive after the pointer has settled on the link.
  window.addEventListener("scroll", () => preview.remove(), { passive: true });
  window.addEventListener("resize", hide);
}

// Use the original link if the optional viewer cannot load.
const photos = [...article.querySelectorAll("a.zoom")];
let opening = false;
for (const [index, link] of photos.entries()) {
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", async (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (opening || document.querySelector(".pswp")) return;
    opening = true;
    const module = await import("../vendor/photoswipe/photoswipe.esm.min.js").catch(() => null);
    opening = false;
    if (!module) {
      location.assign(link.href);
      return;
    }

    link.focus({ preventScroll: true });
    const sprite = document.querySelector(".site-header use").getAttribute("href").split("#")[0];
    const icon = name => `<svg aria-hidden="true" class="icon ${name}" viewBox="0 0 16 16"><use href="${sprite}#${name}"></use></svg>`;
    const gallery = new module.default({
      index,
      dataSource: photos.map(element => {
        const img = element.querySelector("img");
        return {
          element, src: element.href, msrc: element.href, alt: img.alt,
          width: Number(img.getAttribute("width")), height: Number(img.getAttribute("height")),
        };
      }),
      bgOpacity: .91,
      loop: false,
      preload: [0, 1],
      paddingFn: ({ x }) => ({ top: 58, bottom: 34, left: x > 900 ? 62 : 8, right: x > 900 ? 62 : 8 }),
      initialZoomLevel: ({ panAreaSize: area, elementSize: size }) => Math.min(1.5, area.x / size.x, area.y / size.y),
      secondaryZoomLevel: level => Math.max(1, 2 * level.initial),
      maxZoomLevel: level => Math.max(2, 4 * level.initial),
      showAnimationDuration: 180,
      hideAnimationDuration: 140,
      zoomAnimationDuration: 210,
      closeSVG: icon("close"),
      zoomSVG: icon("zoom-in") + icon("zoom-out"),
      arrowPrevSVG: icon("arrow"),
      arrowNextSVG: icon("arrow"),
      closeTitle: "关闭大图",
      zoomTitle: "放大或缩小",
      arrowPrevTitle: "上一张",
      arrowNextTitle: "下一张",
      errorMsg: "图片加载失败",
    });
    gallery.on("afterInit", () => {
      gallery.element.setAttribute("aria-label", "文章配图");
      gallery.element.setAttribute("aria-modal", "true");
      gallery.element.querySelector(".pswp__counter")?.setAttribute("aria-live", "polite");
    });
    gallery.init();
  });
}
