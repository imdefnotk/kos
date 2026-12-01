// The dock's liquid outline (round 15c). The hill travels from app to app as
// one shape: every frame its centre, width and height move a share of the
// way to where they should settle (an ease-out with no overshoot, settled in
// about 0.3 s). While it travels, the trailing side stretches a little, like
// liquid being pulled along. The path is written straight to the element, so
// React does not re-render on every frame.
import { useEffect, useRef, useState } from "react";
import { DOCK, dockPath, dockTarget, dockWidth, type DockPose } from "./dock";

const EASE_MS = 70; // time constant: 95 percent of the way in about 0.21 s

export function DockShape({ apps, chosen, label }: { apps: number; chosen: number; label: number }) {
  const path = useRef<SVGPathElement>(null);
  const goal = dockTarget(apps, chosen, label);
  const now = useRef<DockPose | null>(null);
  const width = dockWidth(apps);
  const [first] = useState(() => dockPath(apps, goal));

  useEffect(() => {
    const el = path.current;
    if (!el) return;
    if (!now.current) now.current = { ...goal };
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    const step = (time: number) => {
      const s = now.current!;
      // the first frame's time can be a hair before "last": never step backwards
      const dt = Math.max(0, Math.min(64, time - last));
      last = time;
      const k = still ? 1 : 1 - Math.exp(-dt / EASE_MS);
      const before = s.pos;
      s.pos += (goal.pos - s.pos) * k;
      s.left += (goal.left - s.left) * k;
      s.right += (goal.right - s.right) * k;
      s.rise += (goal.rise - s.rise) * k;
      // trailing stretch: up to 2.4rem, from the speed of the centre
      const speed = (s.pos - before) / Math.max(1, dt); // rem per ms
      const drag = Math.min(2.4, Math.abs(speed) * 70);
      el.setAttribute(
        "d",
        dockPath(apps, {
          pos: s.pos,
          left: s.left + (speed > 0 ? drag : 0),
          right: s.right + (speed < 0 ? drag : 0),
          rise: s.rise,
        }),
      );
      const settled =
        Math.abs(goal.pos - s.pos) < 0.01 &&
        Math.abs(goal.left - s.left) < 0.01 &&
        Math.abs(goal.right - s.right) < 0.01 &&
        Math.abs(goal.rise - s.rise) < 0.01;
      if (!settled) frame = requestAnimationFrame(step);
      else el.setAttribute("d", dockPath(apps, (now.current = { ...goal })));
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [apps, goal.pos, goal.left, goal.right, goal.rise]);

  return (
    <svg className="k-dock-shape" viewBox={`0 0 ${width} ${DOCK.height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="k-dock-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="k-dock-fill-top" />
          <stop offset="1" className="k-dock-fill-bottom" />
        </linearGradient>
        <linearGradient id="k-dock-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="k-dock-edge-top" />
          <stop offset="1" className="k-dock-edge-bottom" />
        </linearGradient>
      </defs>
      {/* d is only set once by React (a constant first value); after that the
          frame loop alone writes it, so a re-render never yanks the shape */}
      <path ref={path} d={first} />
    </svg>
  );
}
