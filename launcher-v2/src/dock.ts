// Round 15b: the app dock's outline as one SVG path (units: rem). The top
// edge is a smooth hill that rises around the chosen app, so the grown icon,
// its name and its focus frame always sit inside the border; when the choice
// moves the hill glides with it (CSS transition on the path), and when the
// choice leaves the dock the hill settles back into a flat bar.
// Every path has the same commands in the same order, whatever the choice:
// that is what lets the browser animate one shape into the next.

export const DOCK = {
  pad: 2.4, // side padding: the grown first/last app and its frame stay inside
  app: 5.9, // one app
  gap: 2, // between apps
  height: 14.1, // whole dock box (the hill's room)
  bar: 8.9, // the bar when resting
  top: 0.3, // the hill's top, from the box top
  grown: 1.373, // the chosen app's scale (yeni.css .k-dock-app.is-selected)
  air: 1.1, // room around the grown icon and its name: focus frame 0.5 + air
  shoulder: 3.2, // width of each slope
  radius: 2.6, // corners
  samples: 40, // points along the top edge
};

export function dockWidth(apps: number) {
  return DOCK.pad * 2 + apps * DOCK.app + Math.max(0, apps - 1) * DOCK.gap;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

// What the hill must hold for the chosen app: the grown icon and its name
// (labelWidth: the name's grown width in rem). The first app's name is lined
// up with the icon's left edge and the last one's with its right edge
// (yeni.css), so a long name never runs past the ends of the dock.
export function dockHold(apps: number, chosen: number, labelWidth: number): [number, number] {
  const cx = DOCK.pad + chosen * (DOCK.app + DOCK.gap) + DOCK.app / 2;
  const half = (DOCK.app / 2) * DOCK.grown;
  const left =
    apps === 1 ? cx - labelWidth / 2 : chosen === 0 ? cx - half : chosen === apps - 1 ? cx + half - labelWidth : cx - labelWidth / 2;
  return [Math.min(cx - half, left), Math.max(cx + half, left + labelWidth)];
}

// chosen: index of the chosen app, or -1 when the choice is not in the dock
export function dockPath(apps: number, chosen: number, labelWidth = 0) {
  const { height: H, bar, top, air, shoulder, radius: r, samples } = DOCK;
  const W = dockWidth(apps);
  const rest = H - bar;
  const [a, b] = dockHold(apps, Math.max(0, chosen), labelWidth);
  const from = a - air;
  const to = b + air;
  const rise = chosen < 0 ? 0 : rest - top;
  // smoothstep falloff: flat on the plateau, an S-curve down the shoulder
  const y = (x: number) => {
    const d = x < from ? from - x : x > to ? x - to : -1;
    const t = d <= 0 ? 1 : d >= shoulder ? 0 : 1 - (d / shoulder) * (d / shoulder) * (3 - 2 * (d / shoulder));
    return rest - rise * t;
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
