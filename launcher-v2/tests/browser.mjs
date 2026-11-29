import assert from "node:assert/strict";
import fs from "node:fs/promises";

// Run against the existing Vite server and a temporary headless Chromium instance.
const base = process.env.KOS_TEST_URL ?? "http://127.0.0.1:8443";
const debug = process.env.KOS_CDP_URL ?? "http://127.0.0.1:9223";
const target = await (await fetch(`${debug}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener("open", resolve, { once: true }));
let nextId = 0;
const pending = new Map();
const externalRequests = [];
const exceptions = [];
const logs = [];
ws.addEventListener("message", (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const entry = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) entry?.reject(new Error(JSON.stringify(message.error)));
    else entry?.resolve(message.result);
  }
  if (
    message.method === "Network.requestWillBeSent" &&
    /^https?:/.test(message.params.request.url) &&
    !message.params.request.url.startsWith(base)
  )
    externalRequests.push(message.params.request.url);
  if (message.method === "Runtime.exceptionThrown")
    exceptions.push(message.params.exceptionDetails.text);
  if (message.method === "Runtime.consoleAPICalled")
    logs.push(message.params.args.map((arg) => arg.value).join(" "));
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function read(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function until(expression) {
  for (let i = 0; i < 100; i++) {
    if (await read(expression)) return;
    await wait(30);
  }
  throw new Error(`Timed out: ${expression}`);
}
async function navigate(path = "/") {
  await send("Page.navigate", { url: `${base}${path}` });
  await until(
    `!!document.querySelector('[data-focus]') && !!document.activeElement?.hasAttribute('data-focus') && !document.querySelector('.loading-page')`,
  );
  await wait(240);
}
async function press(key) {
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
  });
  await wait(220);
}
async function focused() {
  return read("document.activeElement.id");
}
async function verifyFocus() {
  const result = await read(`(() => {
    const active = document.activeElement;
    const r = active.getBoundingClientRect();
    return { count: document.querySelectorAll('[data-focus]:focus').length, id: active.id,
      visible: r.width > 0 && r.height > 0 && !active.closest('[inert]'),
      safe: r.left >= innerWidth * .05 && r.right <= innerWidth * .95 && r.top >= innerHeight * .05 && r.bottom <= innerHeight * .95 };
  })()`);
  assert.equal(result.count, 1, JSON.stringify(result));
  assert.equal(result.visible, true, JSON.stringify(result));
  assert.equal(result.safe, true, JSON.stringify(result));
}
async function measureHome() {
  return read(`(() => {
    const h = innerHeight;
    const measure = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return [r.x/h,r.y/h,r.width/h,r.height/h] };
    const safe = [...document.querySelectorAll('.topbar,.home-library,.hero,.your-space,.hint-bar')].every(el => { const r=el.getBoundingClientRect(); return r.left>=innerWidth*.05-.1 && r.right<=innerWidth*.95+.1 && r.top>=h*.05-.1 && r.bottom<=h*.95+.1 });
    return { safe, scroll: document.documentElement.scrollHeight === innerHeight && document.documentElement.scrollWidth === innerWidth,
      widgetsAboveHints: document.querySelector('.your-space').getBoundingClientRect().bottom < document.querySelector('.hint-bar').getBoundingClientRect().top,
      font: getComputedStyle(document.body).fontFamily, cursor: getComputedStyle(document.body).cursor,
      normalized: [measure('.home-tile'),measure('.hero'),measure('.widget-grid')], broken: [...document.images].filter(i=>i.complete && !i.naturalWidth).length };
  })()`);
}
try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Page.bringToFront");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  const sizes = [
    [2560, 1440],
    [3840, 2160],
  ];
  const measurements = [];
  for (const [width, height] of sizes) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await navigate();
    await verifyFocus();
    const measurement = await measureHome();
    assert.equal(measurement.safe, true, JSON.stringify(measurement));
    assert.equal(measurement.scroll, true);
    assert.equal(measurement.widgetsAboveHints, true);
    assert.equal(measurement.broken, 0);
    assert.match(measurement.font, /Inter/);
    assert.equal(measurement.cursor, "none");
    measurements.push(measurement.normalized.flat());
    if (process.env.KOS_TEST_SCREENSHOT && width === 2560) {
      const screenshot = await send("Page.captureScreenshot", { format: "png" });
      await fs.writeFile("/tmp/kos-home-1440p.png", Buffer.from(screenshot.data, "base64"));
    }
    for (let i = 0; i < 10; i++) {
      await press("ArrowRight");
      await verifyFocus();
    }
    assert.equal(await focused(), "tile-10");
    await press("ArrowDown");
    assert.equal(await focused(), "hero-play");
    await verifyFocus();
    await press("ArrowDown");
    assert.equal(await focused(), "widget-library");
    await press("Enter");
    assert.match(await focused(), /^library-/);
    await verifyFocus();
    await press("y");
    assert.match(await focused(), /^sort-/);
    await press("ArrowDown");
    await press("Enter");
    await verifyFocus();
    await press("Escape");
    assert.equal(await focused(), "widget-library", "home remembers the focused widget");
    await press("e");
    assert.match(await focused(), /^library-/);
    await press("e");
    assert.equal(await focused(), "store-netflix");
    await verifyFocus();
    await press("q");
    assert.match(await focused(), /^library-/);
    await press("p");
    assert.equal(await focused(), "power-sleep");
    await press("ArrowDown");
    assert.equal(await focused(), "power-restart");
    const before = logs.filter((line) => line === "power restart").length;
    await press("Enter");
    assert.equal(
      await read(
        `document.getElementById('power-restart').textContent.includes('Onaylamak için tekrar A')`,
      ),
      true,
    );
    assert.equal(logs.filter((line) => line === "power restart").length, before);
    await press("Enter");
    assert.equal(logs.filter((line) => line === "power restart").length, before + 1);
    await press("Escape");
    await verifyFocus();
    await press("Escape");
    await press("ArrowUp");
    await press("ArrowUp");
    await press("ArrowUp");
    assert.equal(await focused(), "profile");
    await press("Enter");
    assert.match(await focused(), /^category-/);
    for (let i = 0; i < 6; i++) {
      await verifyFocus();
      await press("ArrowRight");
      assert.match(await focused(), /^setting-/);
      await verifyFocus();
      await press("ArrowLeft");
      assert.match(await focused(), /^category-/);
      if (i < 5) await press("ArrowDown");
    }
    await press("Escape");
    assert.equal(await focused(), "profile");
    console.log(
      `${width}x${height}: safe area, controller navigation, dialogs and focus memory passed`,
    );
  }
  for (let i = 0; i < measurements[0].length; i++)
    assert.ok(
      Math.abs(measurements[0][i] - measurements[1][i]) < 0.002,
      `viewport-height scaling must match: ${JSON.stringify(measurements)}`,
    );
  await navigate("/?state=empty");
  await press("e");
  assert.equal(await focused(), "empty-store");
  await verifyFocus();
  assert.equal(await read(`document.querySelectorAll('.library-card').length`), 0);
  await navigate("/?state=running");
  assert.match(await read(`document.getElementById('hero-play').textContent`), /Oyuna dön/);
  await navigate("/?state=offline");
  assert.equal(await read(`document.body.textContent.includes('İnternet bağlantısı yok')`), true);
  await send("Page.navigate", { url: `${base}/?state=loading` });
  await until(
    `!!document.querySelector('.loading-page') && document.activeElement.id === 'loading-continue'`,
  );
  await verifyFocus();
  await press("Enter");
  await until(`!document.querySelector('.loading-page') && document.activeElement.id === 'tile-0'`);
  await send("Network.setCacheDisabled", { cacheDisabled: true });
  await send("Network.setBlockedURLs", { urls: [`${base}/api/art/*`] });
  await navigate("/");
  await until(`document.querySelectorAll('.home-tile .art-failed').length === 5`);
  assert.equal(
    await read(`document.querySelectorAll('.home-tile .art-failed img').length`),
    0,
    "failed images must not leave broken image elements",
  );
  assert.match(
    await read(`document.querySelector('.home-tile .art-fallback').textContent`),
    /Ghost of Tsushima/,
  );
  await send("Network.setBlockedURLs", { urls: [] });
  for (const [width, height] of sizes) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await navigate("/menu.html");
    await verifyFocus();
    const quick = await read(
      `({ root: getComputedStyle(document.body).backgroundColor, dock: getComputedStyle(document.querySelector('.quick-dock')).backgroundColor, hints: !!document.querySelector('.hint-bar'), home: !!document.querySelector('.kos-shell') })`,
    );
    assert.equal(quick.root, "rgba(0, 0, 0, 0)");
    assert.equal(quick.dock, "rgb(20, 20, 23)");
    assert.equal(quick.hints, false);
    assert.equal(quick.home, false);
    await press("ArrowRight");
    assert.equal(await focused(), "quick-volume");
    await press("Enter");
    assert.equal(await focused(), "quick-volume-minus");
    await press("Enter");
    assert.ok(logs.includes("setVolume 67"));
    await press("Escape");
    assert.equal(await focused(), "quick-volume");
    await press("ArrowRight");
    await press("Enter");
    assert.equal(await focused(), "quick-output-0");
    await press("ArrowDown");
    await press("Enter");
    assert.ok(logs.includes("setOutput Kumanda kulaklığı"));
    await press("p");
    assert.equal(await focused(), "power-sleep");
    await press("Escape");
    await verifyFocus();
    console.log(
      `${width}x${height}: transparent Quick Menu, opaque content and shared navigation passed`,
    );
  }
  await navigate("/menu.html?state=empty");
  assert.match(await read(`document.getElementById('quick-game').textContent`), /Açık oyun yok/);
  assert.deepEqual(externalRequests, [], "runtime must make no internet requests");
  assert.deepEqual(exceptions, [], "runtime must have no uncaught errors");
  console.log(
    "PASS: both resolutions, sample states, no external requests and no runtime exceptions",
  );
} finally {
  ws.close();
  await fetch(`${debug}/json/close/${target.id}`);
}
