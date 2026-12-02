// K.OS Home (Yeni) sounds. Uses the same sound player and files as Klasik and
// the Quick Menu (/js/uisound.js, /audio/ui/*.ogg), so there is one set of
// sounds and one "Arayüz sesleri" switch (saved as kos.uiSounds) for both looks.
// Outside K.OS (Figma or a plain browser) the player is missing and nothing plays.

export type SoundName =
  | "move"
  | "select"
  | "back"
  | "tab"
  | "toggle-on"
  | "toggle-off"
  | "menu-open"
  | "menu-close"
  | "notify"
  | "error"
  | "launch"
  | "edge";

import { watchPresses } from "./input";

// Round 23: Yeni's home screen music (launcher/audio/kos-yeni-ambient.ogg,
// made by art/make_yeni_ambient.py), played by Klasik's music player
// (/js/audio.js) with the same "Arka plan müziği" setting (kos.music) and level
// (kos.musicLevel). It fades out while a game or app is open in front.
type Music = {
  start: (opts: { music: boolean; level: string; ui: boolean; dir: string; track: string }) => void;
  wake: () => void;
  setMusic: (on: boolean) => void;
  duck: (on: boolean) => void;
};

type Player = {
  play: (name: string) => boolean;
  wake?: () => void;
  setOn: (on: boolean) => void;
  isOn: () => boolean;
};

declare global {
  interface Window {
    KOSUiSound?: Player;
    KOSAudio?: Music;
  }
}

let loading = false;

function ensurePlayer() {
  if (window.KOSUiSound || loading) return;
  loading = true;
  const script = document.createElement("script");
  script.src = "/js/uisound.js";
  script.async = true;
  document.head.appendChild(script);
}

ensurePlayer();

function saved<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : (JSON.parse(value) as T);
  } catch {
    return fallback;
  }
}

export function musicOn(): boolean {
  return saved<boolean>("kos.music", true) !== false;
}

export function setMusicOn(on: boolean): void {
  try {
    localStorage.setItem("kos.music", JSON.stringify(on));
  } catch {
    // storage unavailable: the switch lasts until the page reloads
  }
  window.KOSAudio?.setMusic(on);
}

// Music fades out while a game or app is open in front. Losing the focus alone
// is not enough (Steam's small start-up windows take it for a moment), so the
// helper is asked, as Klasik does; without the helper, losing focus is enough.
async function busyElsewhere(): Promise<boolean> {
  try {
    const r = await fetch("/api/running", { signal: AbortSignal.timeout(3000) });
    const j = await r.json();
    return !!(j && (j.appid || j.webapps || j.starting));
  } catch {
    return true;
  }
}
async function syncDuck() {
  const away = !document.hasFocus() && (await busyElsewhere());
  window.KOSAudio?.duck(document.hidden || (away && !document.hasFocus())); // still away after the check
}

// Only on K.OS Home itself (not in the Quick Menu window, which is menu.html)
if (!location.pathname.endsWith("menu.html")) {
  const script = document.createElement("script");
  script.src = "/js/audio.js";
  script.async = true;
  script.onload = () => {
    window.KOSAudio?.start({
      music: musicOn(),
      level: saved("kos.musicLevel", "orta"),
      ui: false, // Yeni's button sounds come from /js/uisound.js
      dir: "/audio/",
      track: "kos-yeni-ambient.ogg",
    });
    syncDuck();
  };
  document.head.appendChild(script);
  window.addEventListener("blur", syncDuck);
  window.addEventListener("focus", syncDuck);
  document.addEventListener("visibilitychange", syncDuck);
  setInterval(() => {
    if (!document.hasFocus()) syncDuck();
  }, 3000);
}
// Controller presses are not key presses for the browser, so they wake the
// sound player themselves (round 13a): the first sound after a pause is never lost
watchPresses(() => {
  window.KOSUiSound?.wake?.();
  window.KOSAudio?.wake();
});

export function playSound(sound: SoundName): void {
  window.KOSUiSound?.play(sound);
}

export function setSoundsOn(on: boolean): void {
  try {
    localStorage.setItem("kos.uiSounds", JSON.stringify(on));
  } catch {
    // storage unavailable: the switch lasts until the page reloads
  }
  window.KOSUiSound?.setOn(on);
}

export function soundsOn(): boolean {
  try {
    const value = localStorage.getItem("kos.uiSounds");
    return value === null ? true : JSON.parse(value) !== false;
  } catch {
    return true;
  }
}
