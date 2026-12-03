import { useEffect, useLayoutEffect, useRef } from "react";
import { subscribeInput, watchPresses, type InputAction } from "./input";
import { playSound, type SoundName } from "./sound";

const focusMemory = new Map<string, string>();
// While the player is pressing buttons, <html> gets the class "k-input" (round
// 13a). The slow background drift pauses then, so the graphics card has more
// time for the moving focus. It comes back 1.2 s after the last press.
let inputTimer = 0;
watchPresses(() => {
  document.documentElement.classList.add("k-input");
  window.clearTimeout(inputTimer);
  inputTimer = window.setTimeout(() => document.documentElement.classList.remove("k-input"), 1200);
});
// End of a row or list (round 13a): the focused item nudges toward the press
// and springs back, with one soft low tick, so the press never feels lost.
export function bump(element: Element | null, direction: "UP" | "DOWN" | "LEFT" | "RIGHT") {
  if (!(element instanceof HTMLElement)) return;
  element.classList.remove("k-bump-UP", "k-bump-DOWN", "k-bump-LEFT", "k-bump-RIGHT");
  void element.offsetWidth; // restart the animation on quick repeats
  element.classList.add(`k-bump-${direction}`);
  window.setTimeout(() => element.classList.remove(`k-bump-${direction}`), 260);
  playSound("edge");
}
let lastOnce = { id: "", at: 0 };
// When the screen or a dialog changes, an A that comes right after belongs to
// the press before (a fast double press), not to the new screen. Without this,
// "Profil" pressed twice also opened the name keyboard in the new dialog.
const SCOPE_SETTLE_MS = 300;
let scopeAt = 0;
// A press you can see (round 13a): the button dips for a moment while it acts
export function pressed(element: Element | null) {
  if (!(element instanceof HTMLElement)) return;
  element.classList.remove("k-press");
  void element.offsetWidth;
  element.classList.add("k-press");
  window.setTimeout(() => element.classList.remove("k-press"), 180);
}
export function rememberFocus(scope: string, id: string) {
  focusMemory.set(scope, id);
}
export function rememberedFocus(scope: string) {
  return focusMemory.get(scope);
}
// Focus without moving the page; only a scrolling Ayarlar panel follows the
// chosen row (round 28: the Ses rows spilled out of the panel)
function focusOn(element: HTMLElement | undefined) {
  if (!element) return;
  element.focus({ preventScroll: true });
  const box = element.closest<HTMLElement>(".settings-content");
  if (!box || box.scrollHeight <= box.clientHeight) return;
  const r = element.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const pad = 32;
  const rows = box.querySelectorAll("[data-focus]");
  // the last row also shows the note under it
  if (rows[rows.length - 1] === element) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
  // and a top row shows the panel's title again
  else if (r.top - b.top + box.scrollTop < box.clientHeight / 2) box.scrollTo({ top: 0, behavior: "smooth" });
  else if (r.bottom > b.bottom - pad) box.scrollBy({ top: r.bottom - b.bottom + pad, behavior: "smooth" });
  else if (r.top < b.top + pad) box.scrollBy({ top: r.top - b.top - pad, behavior: "smooth" });
}
export function focusId(scope: string, id: string) {
  const element = document.getElementById(id);
  if (element?.closest("[data-scope]")?.getAttribute("data-scope") !== scope) return false;
  focusOn(element);
  return document.activeElement === element;
}
function elements(scope: string) {
  return [...document.querySelectorAll<HTMLElement>("[data-focus]")].filter((element) => {
    const rect = element.getBoundingClientRect();
    return (
      element.closest("[data-scope]")?.getAttribute("data-scope") === scope &&
      rect.width > 0 &&
      rect.height > 0 &&
      !element.hasAttribute("disabled")
    );
  });
}
export function moveFocus(scope: string, direction: "UP" | "DOWN" | "LEFT" | "RIGHT") {
  const current = document.activeElement as HTMLElement;
  const candidates = elements(scope);
  if (!candidates.includes(current)) {
    focusOn(candidates[0]);
    return;
  }
  const explicit = current.getAttribute(`data-${direction.toLowerCase()}`);
  if (explicit) {
    if (explicit !== "#" && focusId(scope, explicit)) playSound("move");
    else bump(current, direction);
    return;
  }
  const rect = current.getBoundingClientRect();
  const horizontal = direction === "LEFT" || direction === "RIGHT";
  const forward = direction === "RIGHT" || direction === "DOWN" ? 1 : -1;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  let best: HTMLElement | undefined;
  let score = Infinity;
  for (const element of candidates) {
    if (element === current) continue;
    const r = element.getBoundingClientRect();
    const dx = r.x + r.width / 2 - cx;
    const dy = r.y + r.height / 2 - cy;
    const primary = (horizontal ? dx : dy) * forward;
    if (primary < 1) continue;
    const cross = Math.abs(horizontal ? dy : dx);
    const overlap = horizontal
      ? Math.max(rect.top, r.top) < Math.min(rect.bottom, r.bottom)
      : Math.max(rect.left, r.left) < Math.min(rect.right, r.right);
    const distance = primary + cross * 2.5 + (overlap ? 0 : window.innerHeight * 2);
    if (distance < score) {
      score = distance;
      best = element;
    }
  }
  if (best) {
    focusOn(best);
    playSound("move");
  } else bump(current, direction);
}

export function useNavigation(
  scope: string,
  revision: string | number,
  onAction: (action: InputAction, id: string) => boolean | void,
  initialId?: string,
  onLink?: (linked: boolean, count: number) => void,
) {
  const latest = useRef({ scope, onAction, onLink });
  latest.current = { scope, onAction, onLink };
  useLayoutEffect(() => {
    scopeAt = performance.now();
  }, [scope]);
  useLayoutEffect(() => {
    const id = rememberedFocus(scope) ?? initialId;
    if (!id || !focusId(scope, id)) focusOn(elements(scope)[0]);
  }, [scope, revision, initialId]);
  useEffect(
    () =>
      subscribeInput(
        (action) => {
          const { scope: currentScope, onAction: handler } = latest.current;
          const active = document.activeElement as HTMLElement | null;
          if (handler(action, active?.id ?? "")) return;
          if (action === "UP" || action === "DOWN" || action === "LEFT" || action === "RIGHT")
            moveFocus(currentScope, action);
          if (
            action === "A" &&
            active?.closest("[data-scope]")?.getAttribute("data-scope") === currentScope &&
            active.hasAttribute("data-focus")
          ) {
            if (performance.now() - scopeAt < SCOPE_SETTLE_MS) return;
            // data-once (launch a game, open an app): a second A within 1.5 s
            // is ignored, so a double press never starts something twice
            if (active.hasAttribute("data-once")) {
              const now = performance.now();
              if (lastOnce.id === active.id && now - lastOnce.at < 1500) return;
              lastOnce = { id: active.id, at: now };
            }
            pressed(active);
            // data-sound on a button: its own sound ("none": the click plays it)
            const own = active.getAttribute("data-sound");
            if (own !== "none") playSound((own as SoundName | null) ?? "select");
            active.click();
          }
        },
        (linked, count) => latest.current.onLink?.(linked, count),
      ),
    [],
  );
}
