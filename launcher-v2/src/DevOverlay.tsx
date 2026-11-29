// Developer overlay (round 13a, only in developer mode, see dev.ts).
// FPS: frames drawn in the last second (60 is smooth on a 60 Hz screen).
// Tepki: time from a controller press to the next frame that could show it.
// Yavaş kare: frames that took longer than 25 ms in the last 5 seconds.
import { useEffect, useState } from "react";
import { watchPresses, type PadButton } from "./input";

export function DevOverlay() {
  const [info, setInfo] = useState({ fps: 0, latency: 0, slow: 0, last: "-" });
  useEffect(() => {
    let alive = true;
    let frames: number[] = [];
    let slowFrames: number[] = [];
    let previous = performance.now();
    let pressAt = 0;
    let latency = 0;
    let last: PadButton | "-" = "-";
    let shown = 0;
    const stop = watchPresses((button) => {
      pressAt = performance.now();
      last = button;
    });
    const tick = (now: number) => {
      if (!alive) return;
      if (now - previous > 25) slowFrames.push(now);
      previous = now;
      frames.push(now);
      frames = frames.filter((t) => now - t < 1000);
      slowFrames = slowFrames.filter((t) => now - t < 5000);
      if (pressAt) {
        // two frames later the press has reached the screen
        const at = pressAt;
        pressAt = 0;
        requestAnimationFrame(() =>
          requestAnimationFrame((painted) => {
            latency = Math.round(painted - at);
          }),
        );
      }
      if (now - shown > 250) {
        shown = now;
        setInfo({ fps: frames.length, latency, slow: slowFrames.length, last });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return (
    <div className="k-dev" aria-hidden="true">
      <b>GELİŞTİRİCİ</b>
      <span>FPS {info.fps}</span>
      <span>Tepki {info.latency} ms</span>
      <span>Yavaş kare {info.slow}</span>
      <span>Son tuş {info.last}</span>
    </div>
  );
}
