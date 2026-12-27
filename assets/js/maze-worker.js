import { maze } from "./maze.js";

// For the dense colour maps, one pixel represents an entire cell.
self.onmessage = ({ data: { method, width, height } }) => {
  const depth = new Uint32Array(width * height);
  for (const [from, to] of maze(method, width, height)) depth[to] = depth[from] + 1;
  self.postMessage(depth, [depth.buffer]);
};
