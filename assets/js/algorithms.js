// Interactive figures for the 2014 Chinese walkthrough of Mike Bostock's
// Visualizing Algorithms (https://bost.ocks.org/mike/algorithms/).
import { maze } from "./maze.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const ink = "#142943",
  red = "#dd3146";
const width = 960;
const randomIndex = (n) => Math.floor(Math.random() * n);

function svg(id, height) {
  return d3
    .select("#" + id)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`);
}

function canvas(id, height, dark = false) {
  const surface = d3
    .select("#" + id)
    .append("canvas")
    .attr("width", width)
    .attr("height", height)
    .classed("maze", dark);
  return surface.node().getContext("2d");
}

// Each generator yields the time to hold its latest frame. Don't compute
// frames for figures outside the viewport, or resume a user-paused demo.
function animate(id, steps, posterFrames = 0) {
  const figure = document.getElementById(id);
  const button = document.createElement("button");
  const icon = d3.select(button).append("svg")
    .attr("class", "icon").attr("aria-hidden", "true")
    .attr("viewBox", "0 0 16 16").attr("width", 16).attr("height", 16)
    .append("use");
  const text = button.appendChild(document.createTextNode(""));
  const caption = figure.querySelector("figcaption");
  const title = caption.textContent;
  caption.append(button);
  let frames,
    timer,
    done = false,
    visible = false,
    paused = reduced.matches;
  function schedule() {
    // A still preview for motion-sensitive readers, drawn just once.
    if (visible && paused && !frames && posterFrames) {
      const preview = steps();
      for (let n = 0; n < posterFrames; n++) {
        if (preview.next().done) break;
      }
      posterFrames = 0;
    }
    const playing = !done && !paused && visible;
    const label = done ? "重播" : paused ? (frames ? "继续" : "播放") : "暂停";
    text.data = label;
    const action = done ? "replay" : paused ? "play" : "pause";
    icon.attr("href", new URL("../images/ui.svg#" + action, import.meta.url));
    button.setAttribute("aria-label", label + " · " + title);
    clearTimeout(timer);
    if (playing) tick();
  }
  function tick() {
    frames ??= steps();
    const frame = frames.next();
    if (frame.done) {
      done = true;
      schedule();
    } else timer = setTimeout(tick, frame.value);
  }
  button.addEventListener("click", () => {
    if (done) {
      frames = undefined;
      done = paused = false;
    } else paused = !paused;
    schedule();
  });
  reduced.addEventListener("change", () => {
    if (reduced.matches) {
      paused = true;
      schedule();
    }
  });
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    },
    { threshold: 0.1 },
  ).observe(figure);
  schedule();
}

function circle(ctx, [x, y], radius, color, outline) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.stroke();
  }
}
function segment(ctx, [x, y], [a, b], color) {
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a, b);
  ctx.stroke();
}

// Sampling. Use the same point generators for the overview and close-up.
function point(height) {
  return [Math.random() * width, Math.random() * height];
}

function* candidates(height, detail) {
  const first = point(height);
  const points = d3.quadtree([first]);
  yield { sample: first };
  for (let n = 1; n < (detail ? 1000 : 2000); n++) {
    let best,
      distance = -1;
    for (let i = 0; i < 10; i++) {
      const p = point(height);
      const q = points.find(...p);
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d > distance) {
        best = p;
        distance = d;
      }
      if (detail) yield { p, q, d, best };
    }
    points.add(best);
    yield { sample: best };
  }
}

function* poisson(height, detail) {
  const radius = detail ? 68 : 10.29;
  const active = [point(height)];
  const points = d3.quadtree(active);
  yield { sample: active[0] };
  while (active.length) {
    const i = randomIndex(active.length);
    const center = active[i];
    let added = false;
    for (let k = 0; k < 30; k++) {
      const angle = Math.random() * 2 * Math.PI;
      const r = radius * Math.sqrt(1 + 3 * Math.random());
      const p = [center[0] + r * Math.cos(angle), center[1] + r * Math.sin(angle)];
      if (p[0] < 0 || p[0] >= width || p[1] < 0 || p[1] >= height) continue;
      const close = points.find(...p, radius);
      if (detail) yield { p, center, close, radius };
      if (!close) {
        points.add(p);
        active.push(p);
        yield { sample: p };
        added = true;
        break;
      }
    }
    if (!added) {
      active[i] = active.at(-1);
      active.pop();
      if (detail) yield { retired: center };
    }
  }
}

function* uniform(height) {
  for (let i = 0; i < 2000; i++) yield { sample: point(height) };
}

for (const [id, algorithm] of [
  ["best-candidate", candidates],
  ["uniform-random", uniform],
  ["poisson-disc", poisson],
]) {
  const name = id + "-sampling";
  const ctx = canvas(name, 360);
  animate(
    name,
    function* () {
      ctx.clearRect(0, 0, width, 360);
      let n = 0;
      for (const { sample } of algorithm(360, false)) {
        circle(ctx, sample, 2.35, ink);
        if (++n % 10 === 0) yield 17;
      }
    },
    250,
  );
}

{
  const id = "best-candidate-explainer";
  const ctx = canvas(id, 500);
  animate(
    id,
    function* () {
      const samples = [],
        trials = [];
      for (const { sample, p, q, d, best } of candidates(500, true)) {
        if (sample) {
          samples.push(sample);
          trials.length = 0;
        } else trials.push({ p, q, d });
        ctx.clearRect(0, 0, width, 500);
        for (const t of trials) {
          const color = t.p === best ? red : "#98a8bb";
          circle(ctx, t.p, t.d, "transparent", color);
          segment(ctx, t.p, t.q, color);
          circle(ctx, t.p, 5, color);
        }
        for (const s of samples) circle(ctx, s, 4, ink);
        yield sample ? 340 : 420;
      }
    },
    21,
  );
}

{
  const id = "poisson-disc-explainer";
  const ctx = canvas(id, 480);
  animate(
    id,
    function* () {
      const samples = new Map(),
        trials = [];
      for (const { sample, retired, p, center, close, radius = 68 } of poisson(480, true)) {
        if (sample) samples.set(sample, red);
        if (retired) samples.set(retired, ink);
        if (p) trials.push({ p, close });
        else trials.length = 0;
        ctx.clearRect(0, 0, width, 480);
        for (const s of samples.keys()) circle(ctx, s, radius, "#e0e5ed");
        if (center) {
          ctx.beginPath();
          ctx.arc(...center, 2 * radius, 0, Math.PI * 2);
          ctx.arc(...center, radius, 0, Math.PI * 2, true);
          ctx.fillStyle = "#12365a35";
          ctx.fill("evenodd");
          ctx.strokeStyle = ink;
          ctx.stroke();
        }
        const step = radius / Math.SQRT2;
        for (let x = step; x < width; x += step) segment(ctx, [x, 0], [x, 480], "#647e9733");
        for (let y = step; y < 480; y += step) segment(ctx, [0, y], [width, y], "#647e9733");
        for (const { p, close } of trials) {
          if (close) segment(ctx, p, close, ink);
          circle(ctx, p, 5, "white", ink);
        }
        for (const [s, color] of samples) circle(ctx, s, 5, color);
        yield p ? 130 : 400;
      }
    },
    17,
  );
}

// Sorting. The value determines the angle of a bar, its array index the position.
const count = 120;
const ordered = d3.range(count);
function position(value, i, height = 60, row = 0) {
  const x = height + (i * (width - 2 * height)) / (count - 1);
  const angle = (90 * value) / (count - 1) - 45;
  return `translate(${x},${2 * height + 85 * row})rotate(${angle})`;
}
function bars(group, input, height = 60) {
  return group
    .append("g")
    .attr("class", "bars")
    .selectAll("line")
    .data(input)
    .join("line")
    .attr("y2", -height)
    .attr("transform", (value, i) => position(value, i, height));
}

function movingBars(id, input) {
  const lines = bars(svg(id, 180), input);
  function place(values, delay = 0) {
    const targets = lines.data(values, (d) => d);
    const view = delay ? targets.transition().duration(delay) : targets.interrupt();
    view.attr("transform", (value, i) => position(value, i));
    return targets;
  }
  return place;
}

{
  const id = "fisher-yates-shuffle";
  const place = movingBars(id, ordered);
  animate(id, function* () {
    const values = ordered.slice();
    place(values).attr("class", "dim");
    for (let i = count - 1; i >= 0; i--) {
      const j = randomIndex(i + 1);
      [values[i], values[j]] = [values[j], values[i]];
      const targets = place(values, 310).attr("class", (_, k) =>
        k === i || k === j ? "active" : k < i ? "dim" : null,
      );
      yield 365;
      targets.attr("class", (_, k) => (k < i ? "dim" : null));
    }
  });
}
{
  const id = "random-comparator-shuffle";
  const place = movingBars(id, ordered);
  animate(id, function* () {
    // Deliberately biased, as in the counterexample in the text.
    place(
      ordered.slice().sort(() => Math.random() - 0.5),
      500,
    );
    yield 540;
  });
}

function* quick(values, left = 0, right = values.length, depth = 0) {
  if (right - left < 2) return;
  const pivot = (left + right) >> 1;
  const value = values[pivot];
  yield { left, right, pivot, depth, value };
  function* swap(i, j) {
    if (i === j) return;
    [values[i], values[j]] = [values[j], values[i]];
    yield { i, j };
  }
  yield* swap(pivot, right - 1);
  let mid = left;
  for (let i = left; i < right - 1; i++) if (values[i] < value) yield* swap(i, mid++);
  yield* swap(mid, right - 1);
  yield* quick(values, left, mid, depth + 1);
  yield* quick(values, mid + 1, right, depth + 1);
}

function snapshots(id, rows) {
  const chart = svg(id, rows.length * 62 + 32);
  rows.forEach(({ values, classes }, i) => {
    bars(chart.append("g").attr("transform", "translate(0," + (i * 62 + 8) + ")"), values, 30).attr(
      "class",
      (_, k) => classes?.[k],
    );
  });
}
{
  const id = "quicksort";
  const input = d3.shuffle(ordered.slice());
  const place = movingBars(id, input);
  animate(id, function* () {
    const values = input.slice();
    place(values);
    let range;
    for (const action of quick(values)) {
      if (action.pivot != null) range = action;
      place(values, 86).attr("class", (d, k) =>
        d === range.value ? "active" : k < range.left || k >= range.right ? "dim" : null,
      );
      yield action.pivot != null ? 205 : 100;
    }
    place(values).attr("class", null);
  });

  const rows = [],
    values = input.slice();
  for (const { left, right, pivot, depth } of quick(values)) {
    if (pivot == null) continue;
    const row = (rows[depth] ??= { values: ordered.slice(), classes: Array(count).fill("dim") });
    for (let i = left; i < right; i++) {
      row.values[i] = values[i];
      row.classes[i] = i === pivot ? "active" : null;
    }
  }
  snapshots("quicksort-static", rows);
}

// For each exchange, cross the two coloured strands and leave the others straight.
{
  const values = d3.shuffle(d3.range(36));
  const x = (i) => 25 + i * 26;
  const color = d3.scaleSequential(
    [0, values.length - 1],
    d3.interpolateCubehelixLong("#b2f9e0", "#244690"),
  );
  const ribbons = values.map((d, i) => ({ value: d, path: "M" + x(i) + ",0" }));
  const swaps = [];
  let y = 0;
  for (const { i, j } of quick(values)) {
    if (i == null) continue;
    y += 18;
    const a = ribbons[i],
      b = ribbons[j];
    a.path += "V" + y + "M" + x(j) + "," + (y + 16);
    b.path += "V" + y + "M" + x(i) + "," + (y + 16);
    swaps.push({ value: a.value, path: "M" + x(i) + "," + y + "L" + x(j) + "," + (y + 16) });
    swaps.push({ value: b.value, path: "M" + x(j) + "," + y + "L" + x(i) + "," + (y + 16) });
    [ribbons[i], ribbons[j]] = [b, a];
    y += 16;
  }
  for (const band of ribbons) band.path += "V" + (y + 14);
  const quilt = svg("quicksort-quilt", y + 14)
    .attr("fill", "none")
    .attr("stroke-width", 14);
  quilt
    .selectAll("path")
    .data(ribbons)
    .join("path")
    .attr("d", (d) => d.path)
    .attr("stroke", (d) => color(d.value));
  const swapsView = quilt.append("g").selectAll("g").data(swaps).join("g");
  swapsView
    .append("path")
    .attr("d", (d) => d.path)
    .attr("stroke", "white")
    .attr("stroke-width", 17);
  swapsView
    .append("path")
    .attr("d", (d) => d.path)
    .attr("stroke", (d) => color(d.value));
}

function* mergePasses(values) {
  yield values;
  for (let m = 1; m < values.length; m *= 2) {
    const result = [];
    for (let left = 0; left < values.length; left += 2 * m) {
      const mid = Math.min(left + m, values.length),
        end = Math.min(left + 2 * m, values.length);
      let a = left,
        b = mid;
      while (a < mid || b < end) {
        result.push(b === end || (a < mid && values[a] <= values[b]) ? values[a++] : values[b++]);
      }
    }
    values = result;
    yield values;
  }
}

{
  const input = d3.shuffle(ordered.slice());
  const rows = Array.from(mergePasses(input), (values) => ({ values }));
  snapshots("mergesort-static", rows);
  const id = "mergesort";
  const chart = svg(id, 250);
  const lines = bars(chart, input);
  animate(id, function* () {
    for (const [index, { values }] of rows.entries()) {
      const targets = lines.data(values, (d) => d);
      if (!index) {
        targets.interrupt().attr("transform", (value, i) => position(value, i));
        yield 320;
        continue;
      }
      for (const [i, line] of targets.nodes().entries()) {
        d3.select(line)
          .transition()
          .duration(155)
          .attr("transform", position(values[i], i, 60, index % 2));
        yield 45;
      }
      yield 175;
    }
  });
}

// Maze previews have 79 × 41 cells. All roots start in the bottom left.
const cols = 79,
  rows = 41,
  start = cols * (rows - 1);
const center = (i) => [12 + (i % cols) * 12, 10 + Math.floor(i / cols) * 12];
const palette = d3
  .range(360)
  .map((i) => d3.cubehelix(i - 100, 0.85, 0.32 + 0.46 * Math.sin((Math.PI * i) / 360)).rgb());
const methods = ["random-traversal", "randomized-depth-first-traversal", "randomized-prims", "wilsons"];
function square(ctx, i, color) {
  const [x, y] = center(i);
  ctx.fillStyle = color;
  ctx.fillRect(x - 3, y - 3, 6, 6);
}
function edge(ctx, from, to, color) {
  const [x, y] = center(from),
    [u, v] = center(to);
  ctx.fillStyle = color;
  ctx.fillRect((x + u) / 2 - 3, (y + v) / 2 - 3, 6, 6);
}

for (const method of methods) {
  const ctx = canvas(method, 500, true);
  const walk = method === "wilsons";
  animate(
    method,
    function* () {
      ctx.clearRect(0, 0, width, 500);
      square(ctx, start, "white");
      let i = 0;
      for (const [from, to, kind] of maze(method, cols, rows, true)) {
        const color = kind === "passage" ? "#fff" : kind === "erase" ? "#101f39" : "#ff536b";
        edge(ctx, from, to, color);
        if (walk || kind === "passage") {
          // A walk can reach an already white cell. Keep that endpoint white.
          if (walk && kind === "frontier") square(ctx, from, color);
          else square(ctx, to, color);
        }
        if (++i % (walk ? 65 : 18) === 0) yield 16;
      }
    },
    215,
  );
}

{
  const id = "random-traversal-color-maze";
  const ctx = canvas(id, 500, true);
  const paths = Array.from(maze(methods[0], cols, rows));
  const depth = new Uint32Array(cols * rows);
  for (const [from, to] of paths) depth[to] = depth[from] + 1;
  paths.sort((a, b) => depth[a[1]] - depth[b[1]]);
  function draw() {
    square(ctx, start, "white");
    for (const [from, to] of paths) {
      square(ctx, to, "white");
      edge(ctx, from, to, "white");
    }
  }
  draw();
  animate(id, function* () {
    draw();
    square(ctx, start, palette[0]);
    let level = 0;
    for (const [from, to] of paths) {
      if (depth[to] !== level) {
        level = depth[to];
        yield 35;
      }
      const color = palette[(level * 3) % 360];
      square(ctx, to, color);
      edge(ctx, from, to, color);
    }
  });
}

for (const method of methods) {
  const id = method + "-color-flood";
  const height = 360;
  const ctx = canvas(id, height);
  if (reduced.matches) {
    // Draw a smaller maze as a still. Start the full-size worker only on play.
    const depths = new Uint32Array(160 * 60);
    for (const [from, to] of maze(method, 160, 60)) {
      depths[to] = depths[from] + 1;
      ctx.fillStyle = palette[(depths[to] * 6) % 360];
      ctx.fillRect((to % 160) * 6, Math.floor(to / 160) * 6, 6, 6);
    }
    ctx.fillStyle = palette[0];
    ctx.fillRect(0, 354, 6, 6);
  }
  let depth;
  animate(id, function* () {
    if (!depth) {
      let failed = false;
      const worker = new Worker(new URL("./maze-worker.js", import.meta.url), { type: "module" });
      worker.onmessage = (event) => {
        depth = event.data;
        worker.terminate();
      };
      worker.onerror = () => {
        failed = true;
        worker.terminate();
      };
      worker.postMessage({ method, width, height });
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = ink;
      ctx.font = '28px "LXGW WenKai Screen", "WenKai Articles", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("正在生成迷宫…", width / 2, height / 2);
      while (!depth && !failed) yield 60;
      ctx.clearRect(0, 0, width, height);
      if (failed) {
        ctx.fillText("迷宫生成失败，点击重播重试", width / 2, height / 2);
        return;
      }
    }
    const layers = [];
    depth.forEach((d, i) => (layers[d] ??= []).push(i));
    const image = ctx.createImageData(width, height);
    const step = Math.ceil(layers.length / 420);
    for (const [d, layer] of layers.entries()) {
      const color = palette[d % 360];
      for (const i of layer) {
        image.data[i * 4] = color.r;
        image.data[i * 4 + 1] = color.g;
        image.data[i * 4 + 2] = color.b;
        image.data[i * 4 + 3] = 255;
      }
      if (d % step === 0) {
        ctx.putImageData(image, 0, 0);
        yield 17;
      }
    }
    ctx.putImageData(image, 0, 0);
  });
}

function tree(method, id) {
  const cells = d3.range(cols * rows).map((i) => ({ i, children: [] }));
  for (const [from, to] of maze(method, cols, rows)) cells[from].children.push(cells[to]);
  const root = d3.hierarchy(cells[start]);
  d3.tree().size([480, 936])(root);
  document.getElementById(id + "-depth").textContent = root.height;
  return root;
}
{
  const id = "wilsons-tree";
  const root = tree("wilsons", id);
  const nodes = root.descendants(),
    links = root.links();
  const ctx = canvas(id, 500, true);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2.5;
  for (const n of nodes) [n.x0, n.y0] = center(n.data.i);
  function draw(frame) {
    for (const n of nodes) {
      const t = d3.easeQuadInOut(Math.max(0, Math.min(1, (frame - (n.depth * 240) / root.height) / 115)));
      n.u = n.x0 + (12 + n.y - n.x0) * t;
      n.v = n.y0 + (10 + n.x - n.y0) * t;
    }
    ctx.clearRect(0, 0, width, 500);
    ctx.beginPath();
    for (const { source, target } of links) {
      ctx.moveTo(source.u, source.v);
      ctx.lineTo(target.u, target.v);
    }
    ctx.stroke();
  }
  draw(0);
  animate(id, function* () {
    for (let i = 0; i <= 355; i++) {
      draw(i);
      yield 17;
    }
  });
}
{
  const id = "randomized-depth-first-tree";
  const root = tree(methods[1], id);
  svg(id, 500)
    .classed("maze", true)
    .append("path")
    .attr("transform", "translate(12,10)")
    .attr("stroke", "white")
    .attr("fill", "none")
    .attr("stroke-width", 2.5)
    .attr(
      "d",
      root
        .links()
        .map(({ source: a, target: b }) => "M" + a.y + "," + a.x + "L" + b.y + "," + b.x)
        .join(""),
    );
}
