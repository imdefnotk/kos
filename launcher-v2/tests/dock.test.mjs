import test from "node:test";
import assert from "node:assert/strict";
import { DOCK, dockPath, dockWidth } from "../src/dock.ts";

const commands = (d) => d.replace(/[^A-Z]/g, "");
const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);

test("every choice gives the same commands (so the shape can animate)", () => {
  const shapes = [-1, 0, 2, 5].map((i) => commands(dockPath(6, i)));
  assert.ok(shapes.every((s) => s === shapes[0]));
});

test("the shape stays inside its box and never has NaN", () => {
  for (const i of [-1, 0, 3, 5]) {
    const n = numbers(dockPath(6, i));
    assert.ok(n.every((v) => Number.isFinite(v) && v >= 0 && v <= dockWidth(6) + 0.01));
  }
});

test("resting: a flat bar; chosen: the top rises over that app only", () => {
  const flat = numbers(dockPath(6, -1));
  const rest = DOCK.height - DOCK.bar;
  // every y on the top edge of the flat bar is at rest height (or a corner)
  assert.ok(flat.filter((v, i) => i % 2 === 1 && v < rest - 0.01).length === 0);
  // chosen first app: the hill top is reached at the left end, the right end stays low
  const first = dockPath(6, 0);
  const ys = numbers(first).filter((_, i) => i % 2 === 1);
  assert.ok(Math.min(...ys) <= DOCK.top + 0.01);
  assert.ok(first.includes(`L ${dockWidth(6)} ${DOCK.height - DOCK.radius}`));
});

test("a long name widens the hill but never runs past the dock ends", async () => {
  const { dockHold } = await import("../src/dock.ts");
  const W = dockWidth(6);
  for (const i of [0, 2, 5]) {
    const [a, b] = dockHold(6, i, 13.5);
    assert.ok(b - a >= 13.5 - 0.01, `holds the name, app ${i}`);
    if (i === 0) assert.ok(a >= 0.5, "first app: name starts inside");
    if (i === 5) assert.ok(b <= W - 0.5, "last app: name ends inside");
  }
});
