// Passages always run from an existing cell to a new one. The previews
// also need frontier edges, including those discarded when a loop closes.
const randomIndex = (n) => Math.floor(Math.random() * n);

function neighbors(i, width, size) {
  const cells = [];
  if (i % width) cells.push(i - 1);
  if (i % width < width - 1) cells.push(i + 1);
  if (i >= width) cells.push(i - width);
  if (i + width < size) cells.push(i + width);
  return cells;
}

// Replace the first entry in a min heap and move it down to its new level.
function popMinimum(heap) {
  const first = heap[0];
  const tail = heap.pop();
  if (heap.length) {
    let i = 0;
    while (2 * i + 1 < heap.length) {
      let child = 2 * i + 1;
      if (child + 1 < heap.length && heap[child + 1].weight < heap[child].weight) child++;
      if (tail.weight <= heap[child].weight) break;
      heap[i] = heap[child];
      i = child;
    }
    heap[i] = tail;
  }
  return first;
}

function pushEdge(heap, edge) {
  let i = heap.length;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent].weight <= edge.weight) break;
    heap[i] = heap[parent];
    i = parent;
  }
  heap[i] = edge;
}

function* wilson(visited, width, preview) {
  // Walk until the path reaches the tree. Erase a loop as soon as it forms.
  const position = new Int32Array(visited.length).fill(-1);
  for (let start = 0; start < visited.length; start++) {
    if (visited[start]) continue;
    const path = [start];
    position[start] = 0;
    let current = start;
    while (!visited[current]) {
      const options = neighbors(current, width, visited.length);
      const next = options[randomIndex(options.length)];
      if (position[next] >= 0) {
        while (path.length > position[next] + 1) {
          const end = path.pop();
          position[end] = -1;
          if (preview) yield [path.at(-1), end, "erase"];
        }
      } else {
        if (preview) yield [current, next, "frontier"];
        position[next] = path.length;
        path.push(next);
      }
      current = next;
    }
    position[path.pop()] = -1;
    while (path.length) {
      const next = path.pop();
      visited[next] = 1;
      position[next] = -1;
      yield [current, next, "passage"];
      current = next;
    }
  }
}

export function* maze(method, width, height, preview = false) {
  const size = width * height;
  const visited = new Uint8Array(size);
  const root = size - width;
  visited[root] = 1;
  if (method === "wilsons") {
    yield* wilson(visited, width, preview);
    return;
  }
  const prim = method === "randomized-prims";
  const stack = method === "randomized-depth-first-traversal";
  const edges = [];
  function* expand(from) {
    const cells = neighbors(from, width, size);
    while (cells.length) {
      const to = cells.splice(randomIndex(cells.length), 1)[0];
      if (visited[to]) continue;
      if (prim) pushEdge(edges, { from, to, weight: Math.random() });
      else edges.push({ from, to });
      if (preview) yield [from, to, "frontier"];
    }
  }
  yield* expand(root);
  while (edges.length) {
    if (!prim && !stack) {
      const i = randomIndex(edges.length);
      const last = edges.length - 1;
      [edges[i], edges[last]] = [edges[last], edges[i]];
    }
    const { from, to } = prim ? popMinimum(edges) : edges.pop();
    if (visited[to]) {
      if (preview) yield [from, to, "erase"];
      continue;
    }
    visited[to] = 1;
    yield [from, to, "passage"];
    yield* expand(to);
  }
}
