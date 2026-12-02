// Klasik has no build step, so nothing catches a broken script before the
// console does. One stray quote in app.js (2026-12-02) stopped fit() and left
// the screen a quarter off. Every Klasik script must at least parse.
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";

const dir = new URL("../../launcher/js/", import.meta.url);
for (const name of readdirSync(dir).filter((f) => f.endsWith(".js"))) {
  test(`Klasik ${name} parses`, () => {
    new vm.Script(readFileSync(new URL(name, dir), "utf8"), { filename: name });
  });
}
