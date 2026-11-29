// Developer mode (round 13a). Turned on by ?dev=1 in the address, or on the
// console by clicking the RIGHT STICK three times quickly (saved as kos.dev,
// the page reloads). Shows buttons that are not connected to the console yet
// and the developer overlay: smoothness (frames per second), the time from a
// button press to the next screen update, and the last button. Players never
// see any of this.
import { watchPresses } from "./input";

function stored() {
  try {
    return localStorage.getItem("kos.dev") === "1";
  } catch {
    return false;
  }
}
export const DEV = (() => {
  try {
    return new URLSearchParams(window.location.search).has("dev") || stored();
  } catch {
    return false;
  }
})();

// Right stick clicked three times within 1.5 s: developer mode on or off
let clicks: number[] = [];
watchPresses((button) => {
  if (button !== "RS") return;
  const now = performance.now();
  clicks = [...clicks.filter((t) => now - t < 1500), now];
  if (clicks.length < 3) return;
  clicks = [];
  try {
    if (stored()) localStorage.removeItem("kos.dev");
    else localStorage.setItem("kos.dev", "1");
  } catch {
    return;
  }
  window.location.reload();
});
