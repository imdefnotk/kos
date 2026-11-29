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
  xbox: "xcloud",
  browser: "browser",
  steam: "steam",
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
