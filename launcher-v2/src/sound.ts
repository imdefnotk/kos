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
  | "launch";

type Player = {
  play: (name: string) => boolean;
  setOn: (on: boolean) => void;
  isOn: () => boolean;
};

declare global {
  interface Window {
    KOSUiSound?: Player;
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
