// Is K.OS Home in front? The window's focus, except under gamescope: there the
// window rarely has the keyboard focus, so Home thought it was behind a game
// (animations paused, music down). The shell tells the truth there (round 28).
let shell: boolean | null = null;
const watchers = new Set<() => void>();

export const homeFocused = () => shell ?? document.hasFocus();

window.kos?.onFront?.((front) => {
  shell = front;
  for (const watcher of watchers) watcher();
});

// cb runs whenever homeFocused() may have changed
export function watchFront(cb: () => void) {
  const dom = () => {
    if (shell === null) cb();
  };
  watchers.add(cb);
  window.addEventListener("blur", dom);
  window.addEventListener("focus", dom);
  return () => {
    watchers.delete(cb);
    window.removeEventListener("blur", dom);
    window.removeEventListener("focus", dom);
  };
}
