import test from "node:test";
import assert from "node:assert/strict";
import { pickSwatch, paletteVars, NEUTRAL } from "../src/palette.ts";

const px = (rgb, n) => Array.from({ length: n }, () => [...rgb, 255]).flat();

test("a small vivid area beats a big grey one", () => {
  const data = [...px([120, 120, 125], 400), ...px([200, 30, 40], 40)];
  const { h, s } = pickSwatch(data);
  assert.ok(h >= 350 || h <= 5, `red expected, got ${h}`);
  assert.ok(s > 0.5);
});

test("red split over the 0/360 border stays red", () => {
  const data = [...px([210, 30, 60], 50), ...px([210, 60, 30], 50)];
  const { h } = pickSwatch(data);
  assert.ok(h >= 345 || h <= 15, `red expected, got ${h}`);
});

test("a grey or dark picture gives the neutral colors", () => {
  assert.deepEqual(pickSwatch(px([90, 90, 90], 300)), NEUTRAL);
  assert.deepEqual(pickSwatch(px([3, 2, 4], 300)), NEUTRAL);
  assert.deepEqual(pickSwatch([]), NEUTRAL);
});

// WCAG contrast of two "hsl(h s% l% [/ a])" colors (alpha ignored)
function lum(css) {
  const [h, s, l] = css.match(/[\d.]+/g).map(Number);
  const S = s / 100;
  const L = l / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n) => L - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(f(0)) + 0.7152 * lin(f(8)) + 0.0722 * lin(f(4));
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("every hue keeps text readable", () => {
  for (let h = 0; h < 360; h += 15) {
    for (const s of [0.1, 0.5, 1]) {
      const v = paletteVars({ h, s });
      assert.ok(ratio("hsl(0 0% 100%)", v["--k-base"]) > 7, `white on base, hue ${h}`);
      assert.ok(ratio("hsl(0 0% 100%)", v["--k-panel"]) > 7, `white on panel, hue ${h}`);
      assert.ok(ratio(v["--k-accent-ink"], v["--k-accent"]) > 7, `ink on accent, hue ${h}`);
      assert.ok(ratio(v["--k-muted"], v["--k-base"]) > 4.5, `muted on base, hue ${h}`);
    }
  }
});
