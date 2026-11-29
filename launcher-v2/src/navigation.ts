import { useEffect, useLayoutEffect, useRef } from "react";
import { subscribeInput, type InputAction } from "./input";
import { playSound, type SoundName } from "./sound";

const focusMemory = new Map<string, string>();
export function rememberFocus(scope: string, id: string) {
  focusMemory.set(scope, id);
}
export function rememberedFocus(scope: string) {
  return focusMemory.get(scope);
}
export function focusId(scope: string, id: string) {
  const element = document.getElementById(id);
  if (element?.closest("[data-scope]")?.getAttribute("data-scope") !== scope) return false;
  element.focus({ preventScroll: true });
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
    candidates[0]?.focus({ preventScroll: true });
    return;
  }
  const explicit = current.getAttribute(`data-${direction.toLowerCase()}`);
  if (explicit) {
    if (explicit !== "#" && focusId(scope, explicit)) playSound("move");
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
    best.focus({ preventScroll: true });
    playSound("move");
  }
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
    const id = rememberedFocus(scope) ?? initialId;
    if (!id || !focusId(scope, id)) elements(scope)[0]?.focus({ preventScroll: true });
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
