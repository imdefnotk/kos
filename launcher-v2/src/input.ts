export type PadButton =
  | "A"
  | "B"
  | "X"
  | "Y"
  | "LB"
  | "RB"
  | "LT"
  | "RT"
  | "VIEW"
  | "MENU"
  | "LS"
  | "RS"
  | "UP"
  | "DOWN"
  | "LEFT"
  | "RIGHT";
export type InputAction = PadButton;
type Unsubscribe = void | (() => void);
type KosBridge = {
  onPad: (callback: (button: PadButton | null, down: boolean) => void) => Unsubscribe;
  onPadLink: (callback: (linked: boolean, count: number) => void) => Unsubscribe;
  // K.OS Home shell extras (shell/preload.js)
  onOpen?: (callback: (what: string) => void) => void;
  homeReady?: () => void;
  // Quick Menu window only: close / home / keys, and show or hide from the shell
  menu?: (action: string, arg?: string) => void;
  onMenu?: (callback: (what: "show" | "hide" | "keyboard" | "apps") => void) => void;
  blur?: boolean; // the window manager blurs what is behind the Quick Menu (round 14)
  onFront?: (callback: (front: boolean) => void) => void; // gamescope only (front.ts)
};
declare global {
  interface Window {
    kos?: KosBridge;
  }
}

const keyboard: Record<string, PadButton> = {
  ArrowUp: "UP",
  ArrowDown: "DOWN",
  ArrowLeft: "LEFT",
  ArrowRight: "RIGHT",
  Enter: "A",
  Escape: "B",
  Backspace: "B",
  q: "LB",
  e: "RB",
  p: "MENU",
  x: "X",
  y: "Y",
};
const padButtons: PadButton[] = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "VIEW",
  "MENU",
  "LS",
  "RS",
  "UP",
  "DOWN",
  "LEFT",
  "RIGHT",
];
const directions = new Set<PadButton>(["UP", "DOWN", "LEFT", "RIGHT"]);
// One repeat feel for all of K.OS (round 13a, the same numbers are in Klasik's
// js/app.js and js/menu.js): first repeat after 400 ms, then every 120 ms,
// and every 70 ms once a direction has been held for more than 1 s.
export const REPEAT_FIRST_MS = 400;
export const REPEAT_MS = 120;
export const REPEAT_FAST_MS = 70;
export const REPEAT_FAST_AFTER_MS = 1000;
export function repeatGap(heldFor: number) {
  return heldFor > REPEAT_FAST_AFTER_MS ? REPEAT_FAST_MS : REPEAT_MS;
}
// Something that wants to know about every controller press (sound wake-up,
// the developer overlay, the idle timer)
const pressWatchers = new Set<(button: PadButton) => void>();
export function watchPresses(watcher: (button: PadButton) => void) {
  pressWatchers.add(watcher);
  return () => pressWatchers.delete(watcher);
}
// Holding a button (round 13b): watchHold(button, ms, cb) calls cb once when
// the button has been held that long. isHeld(button) says if it is down now.
type HoldWatcher = { button: PadButton; ms: number; cb: () => void };
const holdWatchers = new Set<HoldWatcher>();
export function watchHold(button: PadButton, ms: number, cb: () => void) {
  const watcher = { button, ms, cb };
  holdWatchers.add(watcher);
  return () => holdWatchers.delete(watcher);
}
let heldNow: () => Iterable<PadButton> = () => [];
export function isHeld(button: PadButton) {
  for (const value of heldNow()) if (value === button) return true;
  return false;
}
// A gate can swallow a press after the watchers saw it (round 13b: the first
// press after the idle dim only wakes the screen)
let inputGate: ((button: PadButton) => boolean) | null = null;
export function setInputGate(gate: (button: PadButton) => boolean) {
  inputGate = gate;
  return () => {
    if (inputGate === gate) inputGate = null;
  };
}
const listeners = new Set<(action: InputAction) => void>();
const linkListeners = new Set<(linked: boolean, count: number) => void>();
let stopInput: (() => void) | undefined;
let linkState = { linked: false, count: 0 };

export function subscribeInput(
  listener: (action: InputAction) => void,
  onLink?: (linked: boolean, count: number) => void,
) {
  listeners.add(listener);
  if (onLink) {
    linkListeners.add(onLink);
    onLink(linkState.linked, linkState.count);
  }
  if (!stopInput) stopInput = startInput();
  return () => {
    listeners.delete(listener);
    if (onLink) linkListeners.delete(onLink);
    if (!listeners.size) {
      stopInput?.();
      stopInput = undefined;
    }
  };
}

function emit(action: InputAction) {
  for (const listener of listeners) listener(action);
}

function startInput() {
  let alive = true;
  let externalLinked = false;
  let frame = 0;
  let browserCount = 0;
  const held = new Map<
    string,
    { button: PadButton; next: number; since: number; fired: Set<HoldWatcher> }
  >();
  heldNow = () => [...held.values()].map((value) => value.button);
  const keyboardHeld = new Map<string, PadButton>();
  const updateLink = (linked: boolean, count: number) => {
    if (linkState.linked === linked && linkState.count === count) return;
    linkState = { linked, count };
    for (const listener of linkListeners) listener(linked, count);
  };
  const releaseSource = (source: string) => {
    for (const key of held.keys()) if (key.startsWith(`${source}:`)) held.delete(key);
  };
  const press = (source: string, button: PadButton, down: boolean, now: number) => {
    if (!padButtons.includes(button)) return;
    const key = `${source}:${button}`;
    if (!down) {
      held.delete(key);
      return;
    }
    if (held.has(key)) return;
    held.set(key, { button, next: now + REPEAT_FIRST_MS, since: now, fired: new Set() });
    for (const watcher of pressWatchers) watcher(button);
    if (inputGate?.(button)) {
      // swallowed: no repeats and no hold for this press either
      held.set(key, { button, next: Infinity, since: Infinity, fired: new Set() });
      return;
    }
    emit(button);
  };
  const keydown = (event: KeyboardEvent) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const button = keyboard[key];
    if (!button || event.altKey || event.ctrlKey || event.metaKey) {
      if (event.key === "Tab" || event.key === " ") event.preventDefault();
      return;
    }
    event.preventDefault();
    if (event.repeat || keyboardHeld.has(event.code || key)) return;
    keyboardHeld.set(event.code || key, button);
    press("keyboard", button, true, performance.now());
  };
  const keyup = (event: KeyboardEvent) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const code = event.code || key;
    const button = keyboardHeld.get(code);
    if (button) {
      event.preventDefault();
      keyboardHeld.delete(code);
      if (![...keyboardHeld.values()].includes(button))
        press("keyboard", button, false, performance.now());
    }
  };
  const reset = () => {
    held.clear();
    keyboardHeld.clear();
  };
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  const bridge = window.kos;
  const removePad = bridge?.onPad((button, down) => {
    if (!alive) return;
    // The shell sends (null, false) when every button must count as released
    if (button === null) {
      releaseSource("external");
      return;
    }
    if (externalLinked) press("external", button, down, performance.now());
  });
  const removeLink = bridge?.onPadLink((linked, count) => {
    if (!alive) return;
    externalLinked = linked;
    releaseSource("gamepad");
    releaseSource("external");
    updateLink(linked || browserCount > 0, linked ? Math.max(1, count) : browserCount);
  });
  const poll = (now: number) => {
    if (!alive) return;
    if (!externalLinked) {
      const pads =
        typeof navigator.getGamepads === "function"
          ? Array.from(navigator.getGamepads()).filter((p): p is Gamepad => !!p?.connected)
          : [];
      browserCount = pads.length;
      updateLink(browserCount > 0, browserCount);
      const pad = pads[0];
      const down = new Set<PadButton>();
      if (pad) {
        pad.buttons.slice(0, 16).forEach((button, index) => {
          if (button.pressed || button.value > 0.55) down.add(padButtons[index]);
        });
        const x = pad.axes[0] ?? 0;
        const y = pad.axes[1] ?? 0;
        const xLimit = held.has("gamepad:LEFT") || held.has("gamepad:RIGHT") ? 0.35 : 0.55;
        const yLimit = held.has("gamepad:UP") || held.has("gamepad:DOWN") ? 0.35 : 0.55;
        if (Math.abs(x) >= Math.abs(y)) {
          if (x < -xLimit) down.add("LEFT");
          if (x > xLimit) down.add("RIGHT");
        } else {
          if (y < -yLimit) down.add("UP");
          if (y > yLimit) down.add("DOWN");
        }
      }
      for (const button of padButtons) press("gamepad", button, down.has(button), now);
    }
    for (const value of held.values()) {
      if (directions.has(value.button) && now >= value.next) {
        value.next = now + repeatGap(now - value.since);
        emit(value.button);
      }
      for (const watcher of holdWatchers) {
        if (watcher.button === value.button && value.since !== Infinity && now - value.since >= watcher.ms && !value.fired.has(watcher)) {
          value.fired.add(watcher);
          watcher.cb();
        }
      }
    }
    frame = requestAnimationFrame(poll);
  };
  frame = requestAnimationFrame(poll);
  return () => {
    alive = false;
    cancelAnimationFrame(frame);
    reset();
    window.removeEventListener("keydown", keydown);
    window.removeEventListener("keyup", keyup);
    window.removeEventListener("blur", reset);
    document.removeEventListener("visibilitychange", reset);
    if (typeof removePad === "function") removePad();
    if (typeof removeLink === "function") removeLink();
    linkState = { linked: false, count: 0 };
  };
}
