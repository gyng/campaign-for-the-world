import assert from "node:assert/strict";
import { test } from "node:test";
import { Apart } from "../../web/src/sea/apart.ts";

const placed = (all, moved) => all.map((f) => [f.x + moved.get(f.id)[0], f.z + moved.get(f.id)[1]]);
const nearest = (at) =>
  Math.min(...at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))));
const settle = (all, gap) => {
  const apart = new Apart();
  let moved;
  for (let i = 0; i < 120; i++) moved = apart.update(all, gap, 1 / 60);
  return moved;
};

test("aircraft that lie on top of each other are drawn apart", () => {
  const all = Array.from({ length: 9 }, (_, i) => ({ id: i, x: i * 0.2, z: 0 }));
  assert.ok(nearest(placed(all, settle(all, 1))) > 0.7);
});
test("two in the very same place part", () => {
  const all = [1, 2].map((id) => ({ id, x: 3, z: 3 }));
  assert.ok(nearest(placed(all, settle(all, 1))) > 0.8);
});
test("whoever has room stays where they are", () => {
  const all = [0, 5, 10].map((x, id) => ({ id, x, z: 0 }));
  for (const [x, z] of settle(all, 1).values()) assert.ok(Math.hypot(x, z) < 1e-6);
});
