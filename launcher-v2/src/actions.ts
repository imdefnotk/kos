// K.OS Home (Yeni): everything that makes the console do something goes to the
// K.OS Home helper (kos-home-helper.py, same address as this page). Every POST
// carries the X-KOS: 1 header, or the helper refuses it.
// Each action answers { ok, error? } and never throws, so the screen can say
// in plain words when something did not work.

export type Result = { ok: boolean; error?: string };

// Names used by this UI -> names the helper knows (LINUX_APPS in the helper)
const APP_IDS: Record<string, string> = {
  netflix: "netflix",
  hbo: "hbomax",
  youtube: "youtube",
  spotify: "spotify",
  browser: "browser",
  steam: "steam",
  heroic: "heroic",
};

async function post(path: string, body?: unknown, timeoutMs = 8000): Promise<Result> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: body === undefined ? { "X-KOS": "1" } : { "X-KOS": "1", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: ctrl.signal,
    });
    const data = await response.json().catch(() => ({}));
    return { ok: !!data.ok, error: data.error ? String(data.error) : undefined };
  } catch {
    return { ok: false, error: "helper" };
  } finally {
    clearTimeout(timer);
  }
}

export function launch(appid: number) {
  return post(`/api/launch/${appid}`);
}

export function openApp(id: string) {
  const helperId = APP_IDS[id];
  if (!helperId) return Promise.resolve<Result>({ ok: false, error: "unknown" });
  return post(`/api/open/${helperId}`);
}

// Round 27: Haberler (deals, free games, news of your games)
export async function news() {
  return getJson<import("./News").NewsData>("/api/news");
}
export function openNews(kind: "steam" | "page", value: number | string) {
  return post("/api/news/open", { kind, value });
}

export function resumeGame() {
  return post("/api/game/resume");
}

export function closeGame() {
  return post("/api/game/close");
}

// "windows" waits for kos-boot-windows, which can take a few seconds
export function power(action: "sleep" | "restart" | "off" | "windows") {
  return post(`/api/power/${action}`, {}, 25000);
}

// percent 0 to 100 (the helper takes 0 to 1)
// Volume (round 13a): only one request at a time and only the newest value.
// Fast presses used to send one request each; they could finish out of order
// and leave the console at a different volume than the bar showed.
let volumeBusy = false;
let volumeNext: number | null = null;
export async function setVolume(percent: number): Promise<Result> {
  volumeNext = Math.max(0, Math.min(100, percent));
  if (volumeBusy) return { ok: true };
  volumeBusy = true;
  let result: Result = { ok: true };
  try {
    while (volumeNext !== null) {
      const value = volumeNext;
      volumeNext = null;
      result = await post("/api/sound", { volume: value / 100 });
    }
  } finally {
    volumeBusy = false;
  }
  return result;
}
export function setVolumeOnce(percent: number) {
  return post("/api/sound", { volume: Math.max(0, Math.min(100, percent)) / 100 });
}

// id from /api/quick (sound.outputs[].id). A name (sample data) is not wired.
export function setOutput(id: number | string) {
  if (typeof id !== "number") return Promise.resolve<Result>({ ok: false, error: "not-wired" });
  return post("/api/sound", { output: id });
}

// Quick Menu (Yeni) only, not wired yet: Klasik's Quick Menu is used meanwhile
export function goHome() {
  return Promise.resolve<Result>({ ok: false, error: "not-wired" });
}

export function screenshot() {
  return post("/api/screenshot", {});
}

// Ayarlar > Ekran > Arayüz. After "klasik" the page goes to "/", which is Klasik.
export async function setUiTheme(theme: "klasik" | "yeni") {
  const result = await post("/api/ui-theme", { theme });
  if (result.ok && theme === "klasik") {
    setTimeout(() => window.location.assign("/"), 400);
  }
  return result;
}

// Quick Menu: mute, microphone mute ({ mute: "toggle" } / { micMute: "toggle" })
export function soundChange(change: Record<string, string>) {
  return post("/api/sound", change);
}

// Quick Menu: close a web app (Netflix, HBO Max ...) by its id from /api/quick
// Açık uygulamalar: "game" or a web app id to the front
export function switchTo(id: string) {
  return post("/api/switch", { id });
}

export function closeWebapp(id: string) {
  return post("/api/webapp/close", { id });
}

// Round 13b: "Tanı raporu" runs kos-diag (can take up to a minute or two)
export async function diag(): Promise<{ ok: boolean; copied: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 130000);
  try {
    const response = await fetch("/api/diag", {
      method: "POST",
      headers: { "X-KOS": "1" },
      cache: "no-store",
      signal: ctrl.signal,
    });
    const data = await response.json().catch(() => ({}));
    return { ok: !!data.ok, copied: !!data.copied };
  } catch {
    return { ok: false, copied: false };
  } finally {
    clearTimeout(timer);
  }
}

// Round 13b: when the newest screenshot was taken (unix seconds, 0 = none)
export async function latestShot(): Promise<number> {
  try {
    const response = await fetch("/api/screenshot/latest", { cache: "no-store" });
    const data = await response.json();
    return Number(data.taken) || 0;
  } catch {
    return 0;
  }
}

// Round 13c: Wi-Fi, Bluetooth and the A / B swap (helper: nmcli, bluetoothctl)
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(path, { cache: "no-store" });
    const data = await response.json();
    return data.ok ? (data as T) : null;
  } catch {
    return null;
  }
}

export type WifiNetwork = { ssid: string; signal: number; secure: boolean; current: boolean; known: boolean };
export async function wifiList() {
  return (await getJson<{ networks: WifiNetwork[] }>("/api/wifi"))?.networks ?? null;
}
// error "password": a password is needed (or the one given was wrong)
export function wifiDisconnect(ssid: string) {
  return post("/api/wifi/disconnect", { ssid }, 20000);
}

export function wifiForget(ssid: string) {
  return post("/api/wifi/forget", { ssid }, 20000);
}

export function btDisconnect(mac: string) {
  return post("/api/bluetooth/disconnect", { mac }, 20000);
}

export function btForget(mac: string) {
  return post("/api/bluetooth/forget", { mac }, 20000);
}

// Round 24: keyboard layout of the whole console, "tr" (Türkçe Q) or "us"
export async function keyboardLayout() {
  return (await getJson<{ layout: string }>("/api/keyboard"))?.layout ?? null;
}

export function setKeyboardLayout(layout: "tr" | "us") {
  return post("/api/keyboard", { layout });
}

export function wifiConnect(ssid: string, password = "") {
  return post("/api/wifi/connect", { ssid, password }, 80000); // helper: up to 20 + 45 + 10 s
}

export type BtDevice = { mac: string; name: string; paired: boolean; connected: boolean; battery: number | null };
export function btList() {
  return getJson<{ scanning: boolean; devices: BtDevice[] }>("/api/bluetooth");
}
export function btScan() {
  return post("/api/bluetooth/scan", {});
}
export function btPair(mac: string) {
  return post("/api/bluetooth/pair", { mac }, 70000);
}

// A / B swap per game: the game's own layout (or the standard one) with the A
// and B buttons traded. Swapping back to the plain standard layout removes it.
type Layout = { buttons: Record<string, { tap: string; hold: string | null }>; leftStick: string; rightStick: string };
type ControllerInfo = {
  config: { games: Record<string, { mode: string; layout?: Layout }> };
  presets: { standard: Layout };
};
export async function abSwapped(appid: number) {
  const info = await getJson<ControllerInfo>("/api/controller");
  if (!info) return null;
  const game = info.config.games[String(appid)];
  return game?.mode === "custom" && game.layout?.buttons.A?.tap === "pad:B";
}
export async function toggleAbSwap(appid: number): Promise<Result> {
  const info = await getJson<ControllerInfo>("/api/controller");
  if (!info) return { ok: false, error: "helper" };
  const game = info.config.games[String(appid)];
  // A keyboard layout (chosen in Klasik) is left alone, not silently replaced
  if (game?.mode === "keyboard") return { ok: false, error: "keyboard" };
  const base: Layout = JSON.parse(
    JSON.stringify(game?.mode === "custom" && game.layout ? game.layout : info.presets.standard),
  );
  const a = base.buttons.A.tap || "pad:A";
  const b = base.buttons.B.tap || "pad:B";
  base.buttons.A.tap = b === "pad:A" ? "" : b;
  base.buttons.B.tap = a === "pad:B" ? "" : a;
  const plain = JSON.stringify(base) === JSON.stringify(info.presets.standard);
  return post("/api/controller", {
    games: { [appid]: plain ? null : { mode: "custom", layout: base } },
  });
}
