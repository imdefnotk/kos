// K.OS Home (Yeni): real data from the K.OS Home helper, in the shapes this UI
// uses (see data.ts). Every function answers null when the helper is not there
// (Figma preview or a plain browser), so the screens can fall back to samples.

import type { Game } from "./data";

type HelperGame = {
  appid: number;
  name: string;
  lastPlayed: number;
  playtimeMin: number;
  controller: string | null;
  sizeBytes?: number;
};

export type LiveLibrary = { steamFound: boolean; user: string; games: Game[] };

export type LiveQuick = {
  game: { appid: number; name: string; playtimeMin: number } | null;
  webapps: { id: string; name: string }[];
  sound: {
    volume: number; // 0 to 100
    muted: boolean;
    outputs: { id: number; name: string; active: boolean }[];
  } | null;
  net: { online: boolean; wifi: string; detail?: string } | null;
  batteries: { name: string; percent: number | null }[];
  pads: number;
  mic: { muted: boolean } | null;
  downloads: { name: string; percent: number }[];
};

async function get<T>(path: string): Promise<T | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const response = await fetch(path, { cache: "no-store", signal: ctrl.signal });
    if (!response.ok) return null;
    const data = await response.json();
    return data && data.ok ? (data as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Steam's controller_support: "full", "partial", or nothing
function controllerOf(value: string | null): Game["controller"] {
  if (value === "full") return "full";
  if (value === "partial") return "partial";
  return "none";
}

export async function loadLibrary(): Promise<LiveLibrary | null> {
  const data = await get<{ steamFound: boolean; user: string; games: HelperGame[] }>("/api/library");
  if (!data) return null;
  return {
    steamFound: !!data.steamFound,
    user: data.user || "",
    games: (data.games || []).map((g) => ({
      appid: g.appid,
      name: g.name,
      playtimeMin: g.playtimeMin || 0,
      lastPlayed: g.lastPlayed || 0,
      controller: controllerOf(g.controller),
      sizeGB: g.sizeBytes ? Math.round(g.sizeBytes / 1e9) : undefined,
      art: {
        portrait: `/api/art/${g.appid}/portrait`,
        hero: `/api/art/${g.appid}/hero`,
        logo: `/api/art/${g.appid}/logo`,
      },
    })),
  };
}

export async function loadRunning(): Promise<{ appid: number; name: string } | null> {
  // alive: the game's process is there right now. The helper keeps appid for
  // 10 s after a game ends (for the controller layout), but Home must not offer
  // "Oyuna dön" for a game that is already gone (round 14). While a game is
  // starting its process comes and goes (Proton setup), so appid alone counts.
  const data = await get<{ appid: number | null; name: string; alive?: boolean; starting?: boolean }>(
    "/api/running",
  );
  return data && data.appid && (data.alive !== false || data.starting)
    ? { appid: data.appid, name: data.name || "" }
    : null;
}

type HelperQuick = {
  game: { appid: number; name: string; playtimeMin: number } | null;
  webapps: { id: string; name: string }[];
  sound: {
    volume: number | null;
    muted: boolean;
    outputs: { id: number; name: string; default: boolean }[];
    mic?: { muted: boolean } | null;
  } | null;
  net: { type: string | null; name: string; online: string | null; signal?: number | null; ip?: string } | null;
  batteries: { name: string; percent: number | null }[];
  pads: unknown[];
  downloads?: { name: string; percent: number }[];
};

// nmcli connectivity: "none" (no network) and "limited" (network, no internet)
// are offline. "portal" stays online: a hotel or dorm Wi-Fi sign-in page needs
// İnternet to open. "unknown" (NetworkManager's check is off) never locks the
// apps either.
export function isOnline(connectivity: string | null) {
  return connectivity !== "none" && connectivity !== "limited";
}

// Round 24: "Kablolu, IP 192.168.1.20" or "Sinyal %72, IP 192.168.1.20"
function netDetail(net: NonNullable<HelperQuick["net"]>) {
  const parts = [
    net.type === "ethernet" ? "Kablolu" : net.signal != null ? `Sinyal %${net.signal}` : "",
    net.ip ? `IP ${net.ip}` : "",
  ];
  return parts.filter(Boolean).join(", ");
}

export async function loadQuick(): Promise<LiveQuick | null> {
  const q = await get<HelperQuick>("/api/quick");
  if (!q) return null;
  return {
    game: q.game ? { appid: q.game.appid, name: q.game.name, playtimeMin: q.game.playtimeMin || 0 } : null,
    webapps: q.webapps || [],
    sound: q.sound
      ? {
          volume: Math.round((q.sound.volume ?? 0) * 100),
          muted: !!q.sound.muted,
          outputs: (q.sound.outputs || []).map((o) => ({ id: o.id, name: o.name, active: !!o.default })),
        }
      : null,
    net: q.net ? { online: isOnline(q.net.online), wifi: q.net.name || "", detail: netDetail(q.net) } : null,
    batteries: q.batteries || [],
    pads: (q.pads || []).length,
    mic: q.sound?.mic ? { muted: !!q.sound.mic.muted } : null,
    downloads: q.downloads || [],
  };
}

export async function loadUiTheme(): Promise<"klasik" | "yeni" | null> {
  const data = await get<{ theme: string }>("/api/ui-theme");
  return data ? (data.theme === "yeni" ? "yeni" : "klasik") : null;
}

// Tell the K.OS Home shell that Yeni has drawn its first screen. Without this,
// the shell switches to Klasik after 10 seconds (shell/main.js, YENI_READY_MS).
export function signalReady() {
  window.kos?.homeReady?.();
}
