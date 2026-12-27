// Run with node --experimental-default-type=module _maintenance/maze.test.mjs
import { strict as assert } from "node:assert";
import { maze } from "../assets/js/maze.js";

for (const method of [
  "random-traversal",
  "randomized-depth-first-traversal",
  "randomized-prims",
  "wilsons",
]) {
  for (const [width, height] of [
    [1, 1],
    [1, 7],
    [7, 1],
    [3, 4],
    [79, 41],
  ]) {
    for (const preview of [false, true]) {
      const reached = new Set([width * (height - 1)]);
      for (const [from, to, kind] of maze(method, width, height, preview)) {
        const dx = Math.abs((from % width) - (to % width));
        const dy = Math.abs(Math.floor(from / width) - Math.floor(to / width));
        assert.equal(dx + dy, 1);
        assert.ok(to >= 0 && to < width * height);
        if (kind === "passage") {
          assert.ok(reached.has(from) && !reached.has(to));
          reached.add(to);
        } else assert.ok(preview && ["erase", "frontier"].includes(kind));
      }
      assert.equal(reached.size, width * height, method);
    }
  }
}
