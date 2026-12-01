// The app dock's outline as one SVG path (units: rem). Its top edge is a
// liquid hill that rises around the chosen app, wide enough for the grown
// icon, its focus frame and its name. DockShape.tsx moves the hill's centre
// from app to app every frame (so it travels as one shape instead of fading
// between two), and stretches its trailing side a little while it moves.

export const DOCK = {
  pad: 2.4, // side padding: the grown first/last app and its frame stay inside
  app: 5.9, // one app
  gap: 2, // between apps
  height: 14.1, // whole dock box (the hill's room)
  bar: 8.9, // the bar when resting
  top: 0.3, // the hill's top, from the box top
  grown: 1.373, // the chosen app's scale (yeni.css .k-dock-app.is-selected)
  air: 1.1, // room around the grown icon and its name: focus frame 0.5 + air
  shoulder: 5.2, // width of each slope: wide and gentle, like a liquid surface
  radius: 2.6, // corners
  samples: 48, // points along the top edge
};

export function dockWidth(apps: number) {
  return DOCK.pad * 2 + apps * DOCK.app + Math.max(0, apps - 1) * DOCK.gap;
}

export function appCentre(chosen: number) {
  return DOCK.pad + chosen * (DOCK.app + DOCK.gap) + DOCK.app / 2;
}

// What the hill must hold for the chosen app: the grown icon and its name
// (labelWidth: the name's grown width in rem), as [left, right] in rem. The
// first app's name is lined up with the icon's left edge and the last one's
// with its right edge (yeni.css), so a long name never runs past the dock.
export function dockHold(apps: number, chosen: number, labelWidth: number): [number, number] {
  const cx = appCentre(chosen);
  const half = (DOCK.app / 2) * DOCK.grown;
  const left =
    apps === 1
      ? cx - labelWidth / 2
      : chosen === 0
        ? cx - half
        : chosen === apps - 1
          ? cx + half - labelWidth
          : cx - labelWidth / 2;
  return [Math.min(cx - half, left), Math.max(cx + half, left + labelWidth)];
}

// Where the hill should settle: its centre, how far its flat top reaches to
// each side of the centre (air included), and how high it rises (0 = flat bar).
export type DockPose = { pos: number; left: number; right: number; rise: number };
export function dockTarget(apps: number, chosen: number, labelWidth: number): DockPose {
  const c = Math.max(0, Math.min(apps - 1, chosen));
  const [a, b] = dockHold(apps, c, labelWidth);
  const pos = appCentre(c);
  return {
    pos,
    left: pos - a + DOCK.air,
    right: b - pos + DOCK.air,
    rise: chosen < 0 ? 0 : DOCK.height - DOCK.bar - DOCK.top,
  };
}

const r2 = (v: number) => Math.round(v * 100) / 100;
// 0 -> 1 with zero slope and zero curve at both ends: the base flows out of
// the bar, the top rounds over, no edge anywhere
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

// The outline for one pose. Every path has the same commands in the same
// order, whatever the pose.
export function dockPath(apps: number, pose: DockPose) {
  const { height: H, bar, shoulder, radius: r, samples } = DOCK;
  const W = dockWidth(apps);
  const rest = H - bar;
  const from = pose.pos - pose.left;
  const to = pose.pos + pose.right;
  const y = (x: number) => {
    const d = x < from ? from - x : x > to ? x - to : 0;
    const t = d >= shoulder ? 0 : 1 - smoother(d / shoulder);
    return rest - pose.rise * t;
  };
  const pts: [number, number][] = [];
  for (let i = 0; i < samples; i++) {
    const x = r + ((W - 2 * r) * i) / (samples - 1);
    pts.push([x, y(x)]);
  }
  // Catmull-Rom through the points, written as cubic curves
  let d = `M 0 ${r2(pts[0][1] + r)} C 0 ${r2(pts[0][1] + r * 0.45)} ${r2(r * 0.45)} ${r2(pts[0][1])} ${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 2)];
    const p1 = pts[i - 1];
    const p2 = pts[i];
    const p3 = pts[Math.min(pts.length - 1, i + 1)];
    d += ` C ${r2(p1[0] + (p2[0] - p0[0]) / 6)} ${r2(p1[1] + (p2[1] - p0[1]) / 6)} ${r2(p2[0] - (p3[0] - p1[0]) / 6)} ${r2(p2[1] - (p3[1] - p1[1]) / 6)} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  const last = pts[pts.length - 1];
  d += ` C ${r2(W - r * 0.45)} ${r2(last[1])} ${r2(W)} ${r2(last[1] + r * 0.45)} ${r2(W)} ${r2(last[1] + r)}`;
  d += ` L ${r2(W)} ${r2(H - r)} C ${r2(W)} ${r2(H - r * 0.45)} ${r2(W - r * 0.45)} ${r2(H)} ${r2(W - r)} ${r2(H)}`;
  d += ` L ${r2(r)} ${r2(H)} C ${r2(r * 0.45)} ${r2(H)} 0 ${r2(H - r * 0.45)} 0 ${r2(H - r)} Z`;
  return d;
}

// The apps around the chosen one make room: they shrink a little and drift
// aside, less the further away they are. distance: app index minus chosen.
export function neighbour(distance: number) {
  const n = Math.abs(distance);
  if (n === 0) return null;
  const scale = n === 1 ? 0.86 : n === 2 ? 0.92 : 0.96;
  const push = n === 1 ? 0.9 : n === 2 ? 0.45 : 0.2;
  return { scale, push: Math.sign(distance) * push };
}
