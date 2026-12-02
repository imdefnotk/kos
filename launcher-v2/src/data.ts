import type { NewsData } from "./News";

export type Game = {
  appid: number;
  name: string;
  playtimeMin: number;
  lastPlayed: number;
  controller: "full" | "partial" | "none";
  sizeGB?: number;
  art: { portrait: string; hero: string; logo: string };
};

export type QuickMenuData = {
  game: { appid: number; name: string; playtimeMin: number } | null;
  webapps: string[];
  sound: { volume: number; muted: boolean; outputs: { name: string; active: boolean }[] };
  net: { online: boolean; wifi: string };
  batteries: { name: string; percent: number }[];
};

export const games: Game[] = [
  {
    appid: 2215430,
    name: "Ghost of Tsushima",
    playtimeMin: 2544,
    lastPlayed: 1762117200,
    controller: "full",
    art: {
      portrait: "/api/art/2215430/portrait",
      hero: "/api/art/2215430/hero",
      logo: "/api/art/2215430/logo",
    },
  },
  {
    appid: 2322010,
    name: "God of War Ragnarök",
    playtimeMin: 1580,
    lastPlayed: 1762030800,
    controller: "full",
    art: {
      portrait: "/api/art/2322010/portrait",
      hero: "/api/art/2322010/hero",
      logo: "/api/art/2322010/logo",
    },
  },
  {
    appid: 1817070,
    name: "Marvel’s Spider-Man",
    playtimeMin: 2186,
    lastPlayed: 1761944400,
    controller: "full",
    art: {
      portrait: "/api/art/1817070/portrait",
      hero: "/api/art/1817070/hero",
      logo: "/api/art/1817070/logo",
    },
  },
  {
    appid: 2420110,
    name: "Horizon Forbidden West",
    playtimeMin: 1114,
    lastPlayed: 1761858000,
    controller: "full",
    art: {
      portrait: "/api/art/2420110/portrait",
      hero: "/api/art/2420110/hero",
      logo: "/api/art/2420110/logo",
    },
  },
  {
    appid: 1245620,
    name: "ELDEN RING",
    playtimeMin: 4712,
    lastPlayed: 1761771600,
    controller: "partial",
    art: {
      portrait: "/api/art/1245620/portrait",
      hero: "/api/art/1245620/hero",
      logo: "/api/art/1245620/logo",
    },
  },
];

export const apps = [
  {
    id: "netflix",
    name: "Netflix",
    mark: "N",
    kind: "netflix",
    installed: true,
    description: "Dizi ve film izle.",
    needsNet: true,
  },
  {
    id: "hbo",
    name: "HBO Max",
    mark: "HBO",
    kind: "hbo",
    installed: false,
    description: "HBO dizileri, filmler ve belgeseller.",
    needsNet: true,
  },
  {
    id: "youtube",
    name: "YouTube",
    mark: "",
    kind: "youtube",
    installed: true,
    description: "Video izle. Kumandayla kullanılır.",
    needsNet: true,
  },
  {
    id: "spotify",
    name: "Spotify",
    mark: "",
    kind: "spotify",
    installed: true,
    description: "Müzik ve podcast dinle.",
    needsNet: true,
  },
  {
    id: "browser",
    name: "İnternet",
    mark: "",
    kind: "browser",
    installed: true,
    description: "Web'de gezin.",
    needsNet: true,
  },
  {
    id: "steam",
    name: "Steam",
    mark: "",
    kind: "steam",
    installed: true,
    description: "Steam mağazası ve kütüphanen.",
    needsNet: false,
  },
  {
    id: "heroic",
    name: "Heroic",
    mark: "",
    kind: "heroic",
    installed: true,
    description: "Epic, GOG ve Amazon oyunların.",
    needsNet: false,
  },
  {
    id: "windows",
    name: "Windows'a Geç",
    mark: "",
    kind: "windows",
    installed: true,
    description: "Bilgisayarı Windows ile yeniden başlatır.",
    needsNet: false,
  },
];

export const quickMenuData: QuickMenuData = {
  game: { appid: 2215430, name: "Ghost of Tsushima", playtimeMin: 2544 },
  webapps: ["Steam"],
  sound: {
    volume: 72,
    muted: false,
    outputs: [
      { name: "TV / HDMI", active: true },
      { name: "Kumanda kulaklığı", active: false },
    ],
  },
  net: { online: false, wifi: "Ev ağı" },
  batteries: [{ name: "Kablosuz kumanda", percent: 85 }],
};

export const systemSample = {
  profile: "Oyuncu 01",
  version: "0.9.0",
  storageUsedGB: 642.8,
  storageTotalGB: 1000,
  screenshots: 12,
};

// Round 27: Haberler in the browser preview (on the console the helper fills it)
export const sampleNews: NewsData = {
  at: 1796299200,
  deals: [
    { appid: 1174180, name: "Red Dead Redemption 2", discount: 75, price: 14.99, oldPrice: 59.99, currency: "USD", until: 1796666400, image: "/api/art/1174180/header" },
    { appid: 1091500, name: "Cyberpunk 2077", discount: 70, price: 13.49, oldPrice: 44.99, currency: "USD", until: 1796950800, image: "/api/art/1091500/header" },
    { appid: 1245620, name: "ELDEN RING", discount: 40, price: 35.99, oldPrice: 59.99, currency: "USD", until: 1796950800, image: "/api/art/1245620/header" },
    { appid: 374320, name: "DARK SOULS III", discount: 75, price: 14.99, oldPrice: 59.99, currency: "USD", until: 1796950800, image: "/api/art/374320/header" },
    { appid: 2420110, name: "Horizon Forbidden West Complete Edition", discount: 33, price: 39.99, oldPrice: 59.99, currency: "USD", until: 1796950800, image: "/api/art/2420110/header" },
  ],
  free: [
    { name: "Bread and Fred", when: "now", from: 1795708800, until: 1796313600, image: "", url: "https://store.epicgames.com/tr/free-games" },
    { name: "Firestone Idle RPG", when: "now", from: 1795708800, until: 1796313600, image: "", url: "https://store.epicgames.com/tr/free-games" },
    { name: "Strange Antiquities", when: "soon", from: 1796313600, until: 1796918400, image: "", url: "https://store.epicgames.com/tr/free-games" },
  ],
  updates: [
    { appid: 1245620, game: "ELDEN RING", title: "Patch 1.16 notes", text: "Balance changes for weapons and spells, fixes for online play and a few bosses.", date: 1796212800, url: "https://store.steampowered.com/news/app/1245620" },
    { appid: 2420110, game: "Horizon Forbidden West", title: "Update 1.5.80", text: "Better performance on more graphics cards and fixed stutter in Plainsong.", date: 1795953600, url: "https://store.steampowered.com/news/app/2420110" },
    { appid: 374320, game: "DARK SOULS III", title: "Servers are back", text: "Online play is open again on PC. Thanks for waiting.", date: 1795435200, url: "https://store.steampowered.com/news/app/374320" },
  ],
};
