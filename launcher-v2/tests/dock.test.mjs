import test from "node:test";
import assert from "node:assert/strict";
import { DOCK, dockHold, dockPath, dockTarget, dockWidth, neighbour } from "../src/dock.ts";

const commands = (d) => d.replace(/[^A-Z]/g, "");
const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);
const ys = (d) => numbers(d).filter((_, i) => i % 2 === 1);

test("every pose gives the same commands (one shape that can move)", () => {
  const poses = [-1, 0, 2, 5].map((i) => dockTarget(6, i, 8));
  poses.push({ ...poses[2], pos: 17.3, left: 9, right: 6 }); // between two apps, stretched
  const shapes = poses.map((p) => commands(dockPath(6, p)));
  assert.ok(shapes.every((s) => s === shapes[0]));
});

test("the outline stays inside its box, no NaN", () => {
  for (const i of [-1, 0, 3, 5]) {
    const n = numbers(dockPath(6, dockTarget(6, i, 13.5)));
    assert.ok(n.every((v) => Number.isFinite(v) && v >= -0.01 && v <= dockWidth(6) + 0.01));
  }
});

test("resting is a flat bar; chosen rises to the top", () => {
  const rest = DOCK.height - DOCK.bar;
  assert.ok(ys(dockPath(6, dockTarget(6, -1, 0))).every((v) => v >= rest - 0.01));
  assert.ok(Math.min(...ys(dockPath(6, dockTarget(6, 0, 6)))) <= DOCK.top + 0.02);
});

test("one hill, never two: the top edge only rises then falls", () => {
  // halfway between two apps (as DockShape draws it) the edge still has one peak
  const p = dockTarget(6, 2, 8);
  // the points the curve passes through: the end point of each top-edge curve
  const top = dockPath(6, { ...p, pos: p.pos + 3.95 })
    .split(" C ")
    .slice(2, -1)
    .map((seg) => Number(seg.split(" ")[5]));
  let turns = 0;
  for (let i = 2; i < top.length; i++) {
    if (Math.sign(top[i] - top[i - 1]) * Math.sign(top[i - 1] - top[i - 2]) < 0) turns++;
  }
  assert.ok(turns <= 2, `turns ${turns}`);
});

test("a long name widens the hill but never runs past the dock ends", () => {
  const W = dockWidth(6);
  for (const i of [0, 2, 5]) {
    const [a, b] = dockHold(6, i, 13.5);
    assert.ok(b - a >= 13.5 - 0.01, `holds the name, app ${i}`);
    if (i === 0) assert.ok(a >= 0.5, "first app: name starts inside");
    if (i === 5) assert.ok(b <= W - 0.5, "last app: name ends inside");
  }
});

test("neighbours shrink and part, less the further away", () => {
  assert.equal(neighbour(0), null);
  assert.ok(neighbour(1).scale < neighbour(2).scale && neighbour(2).scale < neighbour(3).scale);
  assert.ok(neighbour(-1).push < 0 && neighbour(1).push > 0);
});
