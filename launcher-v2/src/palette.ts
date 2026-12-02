// Sahne profile (round 15): the chosen game's own picture colors K.OS Home.
// A tiny copy of the picture is read once, its most vivid hue is picked, and a
// full set of profile colors (--k-*) is built from that hue with fixed
// lightness, so text stays readable whatever the picture looks like.

export type Swatch = { h: number; s: number }; // hue 0-360, saturation 0-1

// Hue of each app tile (their pictures are K.OS's own, these match them)
export const APP_SWATCH: Record<string, Swatch> = {
  netflix: { h: 356, s: 0.75 },
  hbo: { h: 262, s: 0.6 },
  youtube: { h: 8, s: 0.8 },
  spotify: { h: 142, s: 0.6 },
  browser: { h: 214, s: 0.65 },
  steam: { h: 208, s: 0.5 },
  heroic: { h: 190, s: 0.55 },
  windows: { h: 204, s: 0.7 },
};
export const NEUTRAL: Swatch = { h: 228, s: 0.12 };

// RGBA pixels -> the picture's most vivid hue. Hues are counted in 24 buckets,
// each pixel weighted by how colorful and how mid-bright it is, so a small red
// cape beats a big grey sky, and near-black or blown-out pixels count little.
export function pickSwatch(data: ArrayLike<number>): Swatch {
  const buckets = Array.from({ length: 24 }, () => ({ w: 0, x: 0, y: 0, s: 0 }));
  let total = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    if (d < 0.04) continue;
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    const w = s * s * (1 - Math.abs(2 * l - 1));
    const bucket = buckets[Math.floor(h / 15) % 24];
    // hue averaged as an angle (red sits on both ends of the circle)
    bucket.x += Math.cos((h * Math.PI) / 180) * w;
    bucket.y += Math.sin((h * Math.PI) / 180) * w;
    bucket.s += s * w;
    bucket.w += w;
    total += w;
  }
  // a bucket and its two neighbours, so one hue split over a border still wins
  let best = -1;
  let bestW = 0;
  for (let i = 0; i < 24; i++) {
    if (!buckets[i].w) continue; // an empty bucket never wins on its neighbours alone
    const w = buckets[(i + 23) % 24].w * 0.5 + buckets[i].w + buckets[(i + 1) % 24].w * 0.5;
    if (w > bestW) {
      bestW = w;
      best = i;
    }
  }
  if (best < 0 || total < 0.5) return NEUTRAL; // a grey or empty picture
  const b = buckets[best];
  const h = ((Math.atan2(b.y, b.x) * 180) / Math.PI + 360) % 360;
  return { h: Math.round(h), s: Math.min(1, b.s / b.w) };
}

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const hsl = (h: number, s: number, l: number, a = 1) =>
  a === 1 ? `hsl(${h} ${pct(s)} ${pct(l)})` : `hsl(${h} ${pct(s)} ${pct(l)} / ${a})`;

// Relative luminance (WCAG) of an HSL color
export function luminance(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(f(0)) + 0.7152 * lin(f(8)) + 0.0722 * lin(f(4));
}

// The profile colors for one hue. Lightness is set per role (never taken from
// the picture): white text on --k-base / --k-panel stays above 7:1. Blues and
// reds look darker at the same lightness, so the accent brightens until dark
// text on it is above 7:1 too.
export function paletteVars({ h, s }: Swatch): Record<string, string> {
  const c = Math.max(0.08, Math.min(0.9, s));
  const accentS = c < 0.2 ? c : Math.max(0.55, Math.min(0.85, c));
  const inkLum = luminance(h, c * 0.5, 0.05);
  let accentL = 0.7;
  while (accentL < 0.9 && (luminance(h, accentS, accentL) + 0.05) / (inkLum + 0.05) < 7.2) accentL += 0.01;
  return {
    "--k-base": hsl(h, c * 0.42, 0.055),
    "--k-panel": hsl(h, c * 0.32, 0.105),
    "--k-panel-2": hsl(h, c * 0.28, 0.145),
    "--k-glass": hsl(h, c * 0.32, 0.105, 0.94), // near solid: no glass (round 19)
    "--k-line": hsl(h, c * 0.4, 0.85, 0.16),
    "--k-accent": hsl(h, accentS, accentL),
    "--k-accent-ink": hsl(h, c * 0.5, 0.05),
    "--k-glow": hsl(h, accentS, 0.6, 0.42),
    "--k-soft": hsl(h, c * 0.5, 0.86),
    "--k-muted": hsl(h, c * 0.14, 0.72),
  };
}

// Picture -> swatch, once per picture. null: not readable (a picture from
// another site without permission, or a network error: tried again next time).
const cache = new Map<string, Promise<Swatch | null>>();
export function swatchOf(src: string): Promise<Swatch | null> {
  let found = cache.get(src);
  if (!found) {
    found = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 48;
          canvas.height = 27;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(pickSwatch(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
    cache.set(src, found);
    found.then((swatch) => {
      if (!swatch) cache.delete(src);
    });
  }
  return found;
}
