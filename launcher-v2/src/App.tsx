import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { games as sampleGames, apps as sampleApps, quickMenuData, systemSample, type Game } from "./data";
import * as actions from "./actions";
import { useNavigation, rememberFocus, rememberedFocus, bump } from "./navigation";
import { watchHold, watchPresses, setInputGate } from "./input";
import { musicOn, playSound, setMusicOn, setSoundsOn, soundsOn } from "./sound";
import { loadLibrary, loadQuick, loadRunning, signalReady, type LiveLibrary, type LiveQuick } from "./live";
import { T } from "./strings";
import { DEV } from "./dev";
import { DevOverlay } from "./DevOverlay";
import { readProfile, saveProfile, type Profile } from "./profile";
import { BluetoothPanel, WifiPanel, dialogBack } from "./connect";
import { APP_SWATCH, NEUTRAL, paletteVars, swatchOf } from "./palette";
import { DOCK, neighbour } from "./dock";
import { AccountMenu, Avatar, ProfilePanel, clipName, readUser, saveUser } from "./account";
import { oskActive } from "./osk";
import { DockShape } from "./DockShape";
import {
  AppMark,
  Art,
  FocusButton,
  GameOptions,
  Icon,
  Logo,
  PowerMenu,
  formatPlaytime,
} from "./ui";
import { SettingsView } from "./Settings";
import { NewsView } from "./News";
import { demoArt, useDemoArt } from "./demo";
import { homeFocused, watchFront } from "./front";

type Screen = "home" | "library" | "news" | "store" | "settings";
type Dialog = "power" | "windows" | "options" | "sort" | "capture" | "wifi" | "bluetooth" | "account" | "profile" | null;
type HomeItem =
  | { type: "game"; game: Game; resume: boolean }
  | { type: "app"; app: (typeof sampleApps)[number] };
export type Tone = "ok" | "error" | "notice";
const sections: { id: Screen; label: string }[] = [
  { id: "home", label: "Ana Ekran" },
  { id: "library", label: "Oyunlar" },
  { id: "news", label: "Haberler" },
  { id: "store", label: "Mağaza" },
];
const sorts = [
  { id: "recent", label: "Son oynanan" },
  { id: "name", label: "Ada göre" },
  { id: "time", label: "Oyun süresine göre" },
];
const HOME_VISIBLE = 7;
// K.OS web apps (kos-remote and Escape hold work there)
const WEB_APPS = new Set(["netflix", "hbomax", "youtube", "spotify", "browser"]);

// Round 13b: the line under a game's title says something true about it
// instead of the same slogan for every game
function shotAge(taken: number) {
  const minutes = Math.floor((Date.now() / 1000 - taken) / 60);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  return new Date(taken * 1000).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

function lastPlayedLine(lastPlayed: number) {
  if (!lastPlayed) return "Yüklü ve oynamaya hazır.";
  const then = new Date(lastPlayed * 1000);
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date()) - startOf(then)) / 86400000);
  if (days <= 0) return "Son oynama: bugün.";
  if (days === 1) return "Son oynama: dün.";
  if (days < 7) return `Son oynama: ${days} gün önce.`;
  return `Son oynama: ${then.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}.`;
}

// Round 13b: the game's own logo picture (from Steam) as the title when there
// is one; the text title stays for screen readers and when there is no logo
function HeroTitle({ name, logo }: { name: string; logo: string }) {
  const [failed, setFailed] = useState("");
  const [loaded, setLoaded] = useState("");
  const showLogo = !!logo && failed !== logo;
  return (
    <h1
      className={`k-title ${name.length > 13 ? "is-long" : ""} ${showLogo && loaded === logo ? "has-logo" : ""}`}
    >
      <span className="k-title-text">{name}</span>
      {showLogo && (
        <img
          className="k-title-logo"
          src={logo}
          alt=""
          decoding="async"
          onLoad={() => setLoaded(logo)}
          onError={() => setFailed(logo)}
        />
      )}
    </h1>
  );
}

export default function App() {
  useDemoArt(); // investor build pictures (demo.ts) redraw Home once known
  const [mode] = useState(() => new URLSearchParams(window.location.search).get("state"));
  const [loading, setLoading] = useState(true);
  const [screen, setScreen] = useState<Screen>("home");
  const [returnScreen, setReturnScreen] = useState<Screen>("home");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [homeIndex, setHomeIndex] = useState(0);
  const [contextGame, setContextGame] = useState<Game>(sampleGames[0]);
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState("network");
  const [volume, setVolume] = useState(quickMenuData.sound.volume);
  const [output, setOutput] = useState(
    quickMenuData.sound.outputs.find((item) => item.active)!.name,
  );
  const [toast, setToast] = useState("");
  const [time, setTime] = useState(new Date());
  const [controllerLink, setControllerLink] = useState({ linked: false, count: 0 });
  const [focused, setFocused] = useState("tile-0");
  // Round 13a: down from the rail goes back to the status pill you came from
  const [lastPill, setLastPill] = useState("pill-library");
  useEffect(() => {
    if (focused.startsWith("pill-")) setLastPill(focused);
  }, [focused]);
  // Real data from the K.OS Home helper. undefined: still asking; null: no helper
  // (Figma preview or a plain browser), then the sample data is shown instead.
  const [liveLib, setLiveLib] = useState<LiveLibrary | null | undefined>(undefined);
  const [liveRunning, setLiveRunning] = useState<{ appid: number; name: string } | null>(null);
  const [quick, setQuick] = useState<LiveQuick | null>(null);
  const [uiSounds, setUiSounds] = useState(soundsOn);
  const [music, setMusic] = useState(musicOn);
  // Color profile (Ayarlar > Ekran): mavi, kirmizi or grafit, shared with the Quick Menu
  const [profile, setProfileState] = useState(readProfile);
  const setProfile = (next: Profile) => {
    if (next === profile) return;
    saveProfile(next);
    // Round 16: the whole screen cross-fades to the new profile (yeni.css,
    // ::view-transition), instead of every color snapping at once
    const swap = () =>
      flushSync(() => {
        document.documentElement.dataset.profile = next;
        setProfileState(next);
      });
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      document.startViewTransition(swap);
    else swap();
  };
  useEffect(() => {
    document.documentElement.dataset.profile = profile;
  }, [profile]);
  // K. Core launch rings: a new key restarts the animation
  const [launchKey, setLaunchKey] = useState(0);
  // Round 14: the game being started. A full launch screen covers Home until
  // the game takes the screen (K.OS Home loses focus) or B is pressed.
  const [launching, setLaunching] = useState<Game | null>(null);
  const refreshNow = useRef(() => {});
  const live = !!liveLib;
  const library = live ? liveLib!.games : liveLib === undefined || mode === "empty" ? [] : sampleGames;
  const running = live
    ? liveRunning
      ? { appid: liveRunning.appid, name: liveRunning.name, playtimeMin: 0 }
      : null
    : mode === "running"
      ? quickMenuData.game
      : null;
  const online = live ? (quick?.net ? quick.net.online : true) : mode === "offline" ? false : quickMenuData.net.online;
  // Every app K.OS offers is in the image, so all are "installed" on the console
  const apps = live ? sampleApps.map((app) => ({ ...app, installed: true })) : sampleApps;
  const battery = live ? (quick?.batteries[0]?.percent ?? null) : quickMenuData.batteries[0].percent;
  // Round 17: the name chosen in Profil wins over the Steam name
  const [user, setUser] = useState(readUser);
  // Steam names can be 32 letters: shown like a chosen name, at most NAME_MAX
  const steamName = clipName(live ? liveLib!.user || systemSample.profile : systemSample.profile);
  const profileName = user.name || steamName;
  const outputs = live
    ? (quick?.sound?.outputs ?? [])
    : quickMenuData.sound.outputs.map((item, index) => ({ id: index, name: item.name, active: item.active }));
  const recent = [...library].sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 5);
  const homeGames = running
    ? [
        library.find((game) => game.appid === running.appid)!,
        ...recent.filter((game) => game.appid !== running.appid),
      ]
        .filter(Boolean)
        .slice(0, 5)
    : recent;
  const homeItems: HomeItem[] = [
    ...homeGames.map((game) => ({
      type: "game" as const,
      game,
      resume: game.appid === running?.appid,
    })),
    ...apps.map((app) => ({ type: "app" as const, app })),
  ];
  const selected = homeItems[Math.min(homeIndex, homeItems.length - 1)];
  // Round 13a: Home remembers the GAME (or app) you were on, not the slot
  // number. The library refreshes every 30 s and a game that starts moves to
  // the front, so the same slot can hold another game afterwards.
  const itemKey = (item: HomeItem | undefined) =>
    !item ? "" : item.type === "game" ? `g${item.game.appid}` : `a${item.app.id}`;
  const homeOrder = homeItems.map(itemKey).join(",");
  const selectedKeyRef = useRef("");
  const homeOrderRef = useRef(homeOrder);
  useLayoutEffect(() => {
    if (homeOrderRef.current !== homeOrder) {
      homeOrderRef.current = homeOrder;
      const at = homeItems.findIndex((item) => itemKey(item) === selectedKeyRef.current);
      if (at >= 0 && at !== homeIndex) {
        if (rememberedFocus("home")?.startsWith("tile-")) rememberFocus("home", `tile-${at}`);
        setHomeIndex(at);
        return;
      }
    }
    selectedKeyRef.current = itemKey(selected);
  }, [homeOrder, homeIndex]);
  // Round 13a: the hero text only plays its entrance when the player moves one
  // step at a time. Scrolling fast just swaps the text in place, so it does not
  // flash and jump on every step.
  const heroId = itemKey(selected);
  const lastHeroMove = useRef(0);
  const [heroKey, setHeroKey] = useState(heroId);
  useEffect(() => {
    const now = performance.now();
    const quick = now - lastHeroMove.current < 260;
    lastHeroMove.current = now;
    if (!quick) setHeroKey(heroId);
  }, [heroId]);
  const start = Math.max(
    0,
    Math.min(homeIndex - HOME_VISIBLE + 1, homeItems.length - HOME_VISIBLE),
  );
  const sorted = [...library].sort((a, b) =>
    sort === "name"
      ? a.name.localeCompare(b.name, "tr")
      : sort === "time"
        ? b.playtimeMin - a.playtimeMin
        : b.lastPlayed - a.lastPlayed,
  );
  const pageGames = sorted.slice(page * 5, page * 5 + 5);
  const selectedGame =
    screen === "library" ? contextGame : selected.type === "game" ? selected.game : null;
  const heroGame = selectedGame ?? null;
  // Round 13a: the big background picture follows the selection after a short
  // pause (140 ms), so scrolling fast does not start a new fade on every step
  const [artGame, setArtGame] = useState<Game | null>(heroGame);
  useEffect(() => {
    if (artGame?.appid === heroGame?.appid) return;
    const timer = window.setTimeout(() => setArtGame(heroGame), artGame ? 140 : 0);
    return () => window.clearTimeout(timer);
  }, [heroGame?.appid]);
  // Round 15b: the chosen app's name, measured (rem, grown), so the dock's
  // hill is wide enough to hold it
  const [dockLabel, setDockLabel] = useState(0);
  // Round 15c: the apps around the chosen one make room (src/dock.ts neighbour)
  const dockRoom = (itemIndex: number): CSSProperties | undefined => {
    if (homeIndex < homeGames.length) return undefined;
    const room = neighbour(itemIndex - homeIndex);
    return room ? { scale: String(room.scale), translate: `${room.push}rem 0` } : undefined;
  };
  const [fontsReady, setFontsReady] = useState(0);
  useEffect(() => {
    // the names get wider once Inter has loaded: measure again then
    document.fonts?.ready.then(() => setFontsReady((n) => n + 1));
  }, []);
  useLayoutEffect(() => {
    const label = document.querySelector<HTMLElement>(".k-dock-app.is-selected .k-dock-label");
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 1;
    setDockLabel(label ? (label.offsetWidth / rem) * DOCK.grown : 0);
  }, [homeIndex, apps.length, fontsReady]);
  // Round 15, Sahne: the colors follow the game picture on screen (or the
  // chosen app). Picked after the picture settles, so quick presses through
  // the rail never flicker the colors.
  const [sahneVars, setSahneVars] = useState(() => paletteVars(NEUTRAL));
  const sahneKey = artGame ? `g${artGame.appid}` : selected.type === "app" ? `a${selected.app.kind}` : "";
  useEffect(() => {
    if (profile !== "sahne" || !sahneKey) return;
    if (!artGame) {
      if (selected.type === "app") setSahneVars(paletteVars(APP_SWATCH[selected.app.kind] ?? NEUTRAL));
      return;
    }
    let stop = false;
    // The cover is tried when the big picture cannot be read (one that comes
    // from Steam's servers without permission to read its pixels)
    swatchOf(artGame.art.hero)
      .then((swatch) => swatch ?? swatchOf(artGame.art.portrait))
      .then((swatch) => {
        if (!stop) setSahneVars(paletteVars(swatch ?? NEUTRAL));
      });
    return () => {
      stop = true;
    };
  }, [profile, sahneKey]);
  // Only the current picture and the two before it stay loaded (round 13a):
  // a big library no longer keeps every game's full-screen art in memory.
  // Newest on top: it fades in over the old one, which is still fully there.
  const [artStack, setArtStack] = useState<number[]>([]);
  useEffect(() => {
    if (!artGame) return;
    setArtStack((stack) => [artGame.appid, ...stack.filter((id) => id !== artGame.appid)].slice(0, 3));
  }, [artGame?.appid]);
  const scope = loading ? "loading" : dialog ? `dialog-${dialog}` : screen;
  // A message at the bottom, with the matching sound for errors and notices
  const notify = (message: string, tone: Tone = "ok") => {
    setToast(message);
    if (tone === "error") playSound("error");
    if (tone === "notice") playSound("notify");
  };
  const openSettings = (nextCategory?: string) => {
    setReturnScreen(screen === "settings" ? returnScreen : screen);
    if (nextCategory) {
      setCategory(nextCategory);
      rememberFocus("settings", `category-${nextCategory}`);
    }
    setScreen("settings");
  };
  const chooseSection = (next: Screen) => {
    setDialog(null);
    setScreen(next);
    playSound("tab");
  };
  const activateGame = async (game: Game) => {
    if (!live) {
      notify(T.notWired, "error");
      return;
    }
    if (game.appid === running?.appid) {
      playSound("select");
      notify(T.resuming);
      const result = await actions.resumeGame();
      if (!result.ok) notify(T.resumeFailed, "error");
      return;
    }
    playSound("launch");
    setLaunchKey((key) => key + 1);
    setLaunching(game);
    const result = await actions.launch(game.appid);
    if (!result.ok) {
      setLaunching(null);
      notify(result.error === "helper" ? T.helperDown : T.launchFailed, "error");
    }
  };
  const activateApp = async (app: (typeof apps)[number]) => {
    if (app.id === "windows") {
      setDialog("windows");
      return;
    }
    if (!app.installed) {
      rememberFocus("store", `store-${app.id}`);
      setScreen("store");
      return;
    }
    await openAppNow(app);
  };
  const openAppNow = async (app: { id: string; name: string; needsNet: boolean }) => {
    if (!live) {
      notify(T.notWired, "error");
      return;
    }
    if (app.needsNet && !online) {
      notify(T.noInternet(app.name), "error");
      return;
    }
    notify(WEB_APPS.has(app.id) ? T.appOpeningWeb(app.name) : T.appOpening(app.name));
    const result = await actions.openApp(app.id);
    if (!result.ok)
      notify(
        result.error === "missing"
          ? T.appMissing(app.name)
          : result.error === "helper"
            ? T.helperDown
            : T.appFailed(app.name),
        "error",
      );
  };
  const activateSelected = () => {
    if (selected.type === "game") activateGame(selected.game);
    else if (!selected.app.installed) {
      rememberFocus("store", `store-${selected.app.id}`);
      setScreen("store");
    } else activateApp(selected.app);
  };
  useEffect(() => {
    if (mode === "loading") return;
    const timer = setTimeout(() => setLoading(false), 650);
    return () => clearTimeout(timer);
  }, [mode]);
  // Tell the K.OS Home shell that Yeni is on screen (else it falls back to Klasik)
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(signalReady));
    return () => cancelAnimationFrame(frame);
  }, []);
  // Library every 30 s, the running game every 3 s, system state every 5 s
  useEffect(() => {
    let stop = false;
    const library = async () => {
      const result = await loadLibrary();
      if (!stop) setLiveLib((previous) => (result ? result : previous ? previous : null));
    };
    const runningNow = async () => {
      const result = await loadRunning();
      if (!stop) setLiveRunning(result);
    };
    const system = async () => {
      const result = await loadQuick();
      if (!stop && result) setQuick(result);
    };
    refreshNow.current = () => {
      runningNow();
      system();
    };
    library();
    runningNow();
    system();
    const timers = [setInterval(library, 30000), setInterval(runningNow, 3000), setInterval(system, 5000)];
    return () => {
      stop = true;
      timers.forEach(clearInterval);
    };
  }, []);
  // Volume shown in Ayarlar follows the real one
  useEffect(() => {
    if (quick?.sound) setVolume(quick.sound.volume);
  }, [quick?.sound?.volume]);
  // Internet lost or back
  const [lastOnline, setLastOnline] = useState<boolean | null>(null);
  useEffect(() => {
    if (!live || !quick?.net) return;
    if (lastOnline !== null && lastOnline !== online) notify(online ? T.online : T.offline, "notice");
    setLastOnline(online);
  }, [online, live, quick?.net]);
  // The Steam tile "Windows'a Geç": the shell asks K.OS Home to show the power menu on it
  useEffect(() => {
    window.kos?.onOpen?.((what) => {
      if (what === "windows") setDialog("windows");
    });
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const neighborSources = useMemo(
    () =>
      homeItems
        .slice(Math.max(0, homeIndex - 1), homeIndex + 2)
        .flatMap((item) => (item.type === "game" ? [item.game.art.hero] : [])),
    [homeIndex, mode],
  );
  useEffect(() => {
    for (const src of neighborSources) {
      const image = new Image();
      image.src = src;
      image.decode?.().catch(() => {});
    }
  }, [neighborSources]);

  useNavigation(
    scope,
    `${homeIndex}:${sort}:${page}:${category}`,
    (action, id) => {
      // Round 14: the launch screen only answers B (back to Home) and the Xbox button
      if (launching && action !== "MENU") {
        if (action === "B") {
          setLaunching(null);
          playSound("back");
        }
        return true;
      }
      // Round 13b: the full-screen screenshot closes with any button
      if (shotOpen) {
        setShotOpen(false);
        playSound("back");
        return true;
      }
      if (loading) {
        if (action === "B") {
          setLoading(false);
          return true;
        }
        return false;
      }
      // Round 18: the on-screen keyboard reads the controller itself; B still goes back
      if (oskActive.current && action !== "B") return true;
      if (action === "MENU") {
        setDialog(dialog === "power" ? null : "power");
        return true;
      }
      if (action === "B") {
        playSound("back");
        // Round 13c: the Wi-Fi keyboard goes back to the list first
        if (dialog) {
          if (!dialogBack.current?.()) setDialog(null);
        }
        else if (screen === "settings") setScreen(returnScreen);
        else if (screen !== "home") setScreen("home");
        return true;
      }
      if (dialog) return false;
      if (action === "LB" || action === "RB") {
        const index = sections.findIndex(
          (section) => section.id === (screen === "settings" ? returnScreen : screen),
        );
        // No wrap-around anywhere (round 13a): at the end, a bump instead
        const nextIndex = index + (action === "RB" ? 1 : -1);
        if (nextIndex < 0 || nextIndex >= sections.length) {
          bump(document.querySelector(".section-nav .is-current"), action === "RB" ? "RIGHT" : "LEFT");
          return true;
        }
        chooseSection(sections[nextIndex].id);
        return true;
      }
      if (
        screen === "home" &&
        id.startsWith("tile-") &&
        (action === "LEFT" || action === "RIGHT")
      ) {
        const next = Math.max(
          0,
          Math.min(homeItems.length - 1, homeIndex + (action === "RIGHT" ? 1 : -1)),
        );
        if (next !== homeIndex) {
          rememberFocus("home", `tile-${next}`);
          setHomeIndex(next);
          playSound("move");
        } else bump(document.activeElement, action);
        return true;
      }
      if (
        action === "X" &&
        (screen === "library" || (screen === "home" && selected.type === "game"))
      ) {
        setContextGame(selectedGame ?? contextGame);
        setDialog("options");
        return true;
      }
      if (action === "Y" && screen === "library" && library.length) {
        setDialog("sort");
        return true;
      }
      return false;
    },
    loading
      ? "loading-continue"
      : dialog === "power"
        ? "power-sleep"
        : dialog === "windows"
          ? "power-windows"
          : dialog === "options"
            ? "option-launch"
            : dialog === "sort"
              ? `sort-${sort}`
              : dialog === "capture"
                ? "capture-back"
                : dialog === "wifi"
                  ? "wifi-0"
                  : dialog === "bluetooth"
                    ? "bt-0"
                  : dialog === "account"
                    ? "account-profile"
                  : dialog === "profile"
                    ? "profile-name"
                : screen === "home"
                  ? "tile-0"
                  : screen === "library"
                    ? library.length
                      ? `library-${sorted[0].appid}`
                      : "empty-store"
                    : screen === "store"
                      ? "store-netflix"
                      : screen === "news"
                        ? "news-0"
                        : `category-${category}`,
    (linked, count) => {
      setControllerLink((previous) => {
        if (previous.linked === linked && previous.count === count) return previous;
        // Round 13b: say which controller it is (1., 2. ...), also for the first one
        if (linked && (!previous.linked || count > previous.count))
          notify(`${Math.max(1, count)}. kumanda bağlandı.`, "notice");
        else if (previous.linked && (!linked || count < previous.count)) notify(T.padLost, "notice");
        return { linked, count };
      });
    },
  );

  // Round 13b: "Son kare" (newest screenshot), checked every 15 s
  const [shotTaken, setShotTaken] = useState(0);
  const [shotOpen, setShotOpen] = useState(false);
  useEffect(() => {
    if (!live) return;
    const check = () => actions.latestShot().then(setShotTaken);
    check();
    const timer = window.setInterval(check, 15000);
    return () => window.clearInterval(timer);
  }, [live]);

  // Round 13b: controller battery warnings, once at 15 percent and once at 5
  const batteryWarned = useRef(100);
  useEffect(() => {
    if (battery === null) return;
    if (battery > 20) batteryWarned.current = 100;
    else if (battery <= 5 && batteryWarned.current > 5) {
      batteryWarned.current = 5;
      notify(`Kumanda pili çok azaldı (%${battery}). Şarja tak.`, "error");
    } else if (battery <= 15 && batteryWarned.current > 15) {
      batteryWarned.current = 15;
      notify(`Kumanda pili azaldı (%${battery}).`, "notice");
    }
  }, [battery]);

  // Round 13b: hold B (0.7 s) anywhere = back to Ana Ekran
  const goHomeRef = useRef(() => {});
  goHomeRef.current = () => {
    if (screen === "home" && !dialog) return;
    setDialog(null);
    chooseSection("home");
    rememberFocus("home", `tile-${homeIndex}`);
  };
  useEffect(() => {
    const stop = watchHold("B", 700, () => goHomeRef.current());
    return () => {
      stop();
    };
  }, []);

  // Round 14: K.OS Home in front or not. Behind a game every animation rests
  // (more for the game), the launch screen goes away once the game has the
  // screen, and coming back from a game plays a short entrance.
  const [away, setAway] = useState(false);
  const [returning, setReturning] = useState(false);
  // Round 15: the same entrance plays once when the console first shows Home
  const entered = useRef(false);
  useEffect(() => {
    if (entered.current || liveLib === undefined) return;
    entered.current = true;
    setReturning(true);
    // no cleanup on purpose: a library refresh within 0.9 s must not cancel it
    window.setTimeout(() => setReturning(false), 900);
  }, [liveLib]);
  const leftForGame = useRef(false);
  const busyRef = useRef(false);
  busyRef.current = !!(running || launching);
  // The shell says when the Quick Menu opens: the focus it takes is not a game
  const menuSeen = useRef(false);
  useEffect(() => {
    window.kos?.onMenu?.((what) => {
      if (what === "show") menuSeen.current = true;
    });
  }, []);
  useEffect(() => {
    let launchTimer = 0;
    let returnTimer = 0;
    const onBlur = () => {
      setAway(true);
      leftForGame.current = busyRef.current;
      // the game (or Steam's window for it) is in front now
      launchTimer = window.setTimeout(() => {
        if (!homeFocused() && !menuSeen.current) setLaunching(null);
      }, 600);
    };
    const onFocus = () => {
      setAway(false);
      window.clearTimeout(launchTimer);
      refreshNow.current();
      const fromGame = leftForGame.current && !menuSeen.current;
      leftForGame.current = false;
      menuSeen.current = false;
      if (!fromGame) return;
      setReturning(true);
      window.clearTimeout(returnTimer);
      returnTimer = window.setTimeout(() => setReturning(false), 900);
    };
    let wasFront = homeFocused();
    const stop = watchFront(() => {
      const front = homeFocused();
      if (front === wasFront) return;
      wasFront = front;
      if (front) onFocus();
      else onBlur();
    });
    return () => {
      stop();
      window.clearTimeout(launchTimer);
      window.clearTimeout(returnTimer);
    };
  }, []);
  // A launch that never takes the screen (Steam stuck, game failed) ends here
  useEffect(() => {
    if (!launching) return;
    const timer = window.setTimeout(() => setLaunching(null), 90000);
    return () => window.clearTimeout(timer);
  }, [launching]);

  // Round 13b: idle dim. After 5 minutes on Home with no button pressed the
  // screen dims and only the K. dot breathes. The first press only wakes it.
  const [idle, setIdle] = useState(false);
  const idleRef = useRef(false);
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        idleRef.current = true;
        setIdle(true);
      }, 5 * 60 * 1000);
    };
    arm();
    const stopWatch = watchPresses(arm);
    const stopGate = setInputGate(() => {
      if (!idleRef.current) return false;
      idleRef.current = false;
      setIdle(false);
      return true;
    });
    const wake = () => {
      arm();
      if (idleRef.current) {
        idleRef.current = false;
        setIdle(false);
      }
    };
    window.addEventListener("pointermove", wake);
    return () => {
      window.clearTimeout(timer);
      stopWatch();
      stopGate();
      window.removeEventListener("pointermove", wake);
    };
  }, []);

  const heroMeta =
    selected.type === "game"
      ? [
          selected.game.playtimeMin > 0
            ? formatPlaytime(selected.game.playtimeMin)
            : "Henüz oynanmadı",
          ...(selected.game.sizeGB ? [`${selected.game.sizeGB} GB`] : []),
          selected.game.controller === "full"
            ? "Tam kumanda desteği"
            : selected.game.controller === "partial"
              ? "Kısmi kumanda desteği"
              : "Kumanda desteği bilinmiyor",
        ]
      : selected.app.id === "windows"
        ? ["Bilgisayar Windows ile açılır", "Dönmek için Windows'u yeniden başlat"]
        : [selected.app.needsNet ? "İnternet gerekli" : "İnternetsiz çalışır", "Kumandayla kullanılır"];
  const selectedLabel =
    selected.type === "game"
      ? selected.resume
        ? "Oyuna dön"
        : "Oyna"
      : selected.app.id === "windows"
        ? "Windows'a Geç"
        : selected.app.installed
          ? "Aç"
          : "Mağazada gör";
  const primaryLabel = loading
    ? "Devam et"
    : dialog
      ? "Seç"
      : focused === "hero-play" || focused.startsWith("tile-")
        ? selectedLabel
        : screen === "library" && focused.startsWith("library-")
          ? "Oyna"
          : "Seç";
  const backgroundSources = library.map((game) => game.art.hero);
  return (
    <main
      className={`kos-shell screen-${screen} ${idle ? "is-idle" : ""} ${away ? "is-away" : ""} ${returning ? "k-return" : ""}`}
      data-profile={profile}
      style={profile === "sahne" ? (sahneVars as CSSProperties) : undefined}
    >
      {launching && (
        <div className="k-launching" role="status" aria-live="polite">
          <div className="k-launching-art">
            <Art src={launching.art.hero} name={launching.name} />
          </div>
          <div className="k-launching-body">
            <span className="k-core-loader" aria-hidden="true">
              <i />
            </span>
            <h2>{launching.name}</h2>
            <p>{T.launchingNow}</p>
          </div>
          <span className="k-launching-hint">
            <b className="pad-key">B</b>
            {T.launchingBack}
          </span>
        </div>
      )}
      {shotOpen && shotTaken > 0 && (
        <div className="k-shot-view" role="dialog" aria-label="Son kare">
          <img src={`/api/screenshot/latest.png?t=${shotTaken}`} alt="Son ekran görüntüsü" />
          <span>
            <b className="pad-key">B</b>Kapat
          </span>
        </div>
      )}
      {idle && (
        <div className="k-idle" aria-hidden="true">
          <Logo />
        </div>
      )}
      <div className="world" aria-hidden="true" data-art={heroGame && screen !== "settings" ? "on" : "none"}>
        {library.map((game, index) =>
          !artStack.includes(game.appid) ? null : (
            <div
              key={game.appid}
              className={`world-art ${artGame?.appid === game.appid && heroGame && screen !== "settings" ? "is-visible" : ""}`}
              style={{ zIndex: 10 - artStack.indexOf(game.appid) }}
            >
              <Art src={backgroundSources[index]} name={game.name} />
            </div>
          ),
        )}
        <div
          className={`app-world ${!heroGame && screen === "home" ? "is-visible" : ""}`}
          data-kind={selected.type === "app" ? selected.app.kind : ""}
        >
          {/* keyed: a new app's letter fades in instead of switching at once (round 14) */}
          {selected.type === "app" && demoArt(selected.app.kind, "hero") ? (
            // Investor build: the app's own picture (demo.ts)
            <img className="k-app-hero" key={selected.app.id} src={demoArt(selected.app.kind, "hero")} alt="" decoding="async" />
          ) : (
            <span className="k-monogram" key={selected.type === "app" ? selected.app.id : ""}>
              {selected.type === "app" ? selected.app.mark : ""}
            </span>
          )}
        </div>
      </div>
      <div className="world-vignette" />
      <div className="ambient-line" />
      <div
        className="safe-area"
        data-scope={scope === screen ? screen : loading ? "loading" : screen}
        inert={!!dialog}
        onFocusCapture={(event) => setFocused((event.target as HTMLElement).id)}
      >
        <header className="topbar">
          <Logo />
          {!loading && (
            <nav className="section-nav" aria-label="Ana bölümler">
              <span className="shoulder-hint">LB</span>
              {sections.map((section) => (
                <FocusButton
                  key={section.id}
                  id={`nav-${section.id}`}
                  className={screen === section.id ? "is-current" : ""}
                  down={
                    screen === "home"
                      ? "hero-play"
                      : screen === "library"
                        ? library.length
                          ? `library-${pageGames[0]?.appid}`
                          : "empty-store"
                        : screen === "store"
                          ? "store-netflix"
                          : screen === "news"
                            ? "news-0"
                            : `category-${category}`
                  }
                  onClick={() => chooseSection(section.id)}
                  // TV style: the highlighted tab is the page, so Down goes into
                  // that page (it went into Ana Ekran before). Focus stays on the tab.
                  // Coming up from a page: always onto that page's own tab.
                  onFocus={(event) => {
                    if (section.id === screen || screen === "settings") return;
                    const from = event.relatedTarget as HTMLElement | null;
                    if (!from?.closest(".section-nav")) {
                      document.getElementById(`nav-${screen}`)?.focus({ preventScroll: true });
                      return;
                    }
                    rememberFocus(section.id, `nav-${section.id}`);
                    chooseSection(section.id);
                  }}
                >
                  {section.label}
                </FocusButton>
              ))}
              <span className="shoulder-hint">RB</span>
            </nav>
          )}
          <div className="system-tray">
            <time dateTime={time.toISOString()}>
              {time.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
            </time>
            <span className="tray-divider" />
            <span
              className="tray-network"
              aria-label={online ? "İnternete bağlı" : "İnternet bağlantısı yok"}
            >
              <Icon name={online ? "wifi" : "wifiOff"} />
              {!online && <i />}
            </span>
            <span
              className="tray-battery"
              aria-label={battery === null ? T.noBattery : `Kumanda pili yüzde ${battery}`}
            >
              <Icon name="controller" />
              {battery !== null && (
                <span className="mini-battery">
                  <i style={{ width: `${battery}%` }} />
                </span>
              )}
            </span>
            {!loading && (
              <FocusButton
                id="profile"
                className="profile-button"
                aria-haspopup="menu"
                aria-expanded={dialog === "account"}
                onClick={() => {
                  rememberFocus(screen, "profile"); // closing the menu comes back here
                  setDialog("account");
                }}
                down={
                  screen === "settings"
                    ? `category-${category}`
                    : screen === "home"
                      ? `tile-${Math.min(start + 6, homeItems.length - 1)}`
                      : screen === "library"
                        ? library.length
                          ? `library-${pageGames[pageGames.length - 1]?.appid}`
                          : "empty-store"
                        : screen === "news"
                          ? "news-0"
                          : "store-youtube"
                }
              >
                <Avatar avatar={user.avatar} />
                <span>
                  {profileName}
                  <small>Profil ve ayarlar</small>
                </span>
                <Icon name="chevron" />
              </FocusButton>
            )}
          </div>
        </header>

        {loading ? (
          <section className="loading-page">
            <Logo />
            <span className="k-core-loader" aria-hidden="true">
              <i />
            </span>
            <h1>K.OS hazırlanıyor</h1>
            <FocusButton
              id="loading-continue"
              className="primary-button"
              onClick={() => setLoading(false)}
            >
              Devam et
              <Icon name="chevron" />
            </FocusButton>
          </section>
        ) : (
          <>
            {screen === "home" && (
              <>
                <section
                  className="k-hero"
                  aria-label="Seçili içerik"
                  key={heroKey}
                >
                  {/* Written in sentence case, shown in capitals by the profiles that
                      want them (round 15). is-generic: only says what kind of
                      tile it is, Sahne leaves those out. */}
                  <div
                    className={`k-eyebrow ${
                      selected.type === "game" && (selected.resume || homeIndex === 0) ? "" : "is-generic"
                    }`}
                  >
                    {/* Round 13b: the dot only shows when the game is running */}
                    {selected.type === "game" && selected.resume && <span className="k-eyebrow-dot is-live" />}
                    {selected.type === "game"
                      ? selected.resume
                        ? "Şu an açık"
                        : homeIndex === 0
                          ? "En son oynadığın"
                          : "Oyun"
                      : selected.app.id === "windows"
                        ? "Sistem"
                        : "Uygulama"}
                  </div>
                  <HeroTitle
                    name={selected.type === "game" ? selected.game.name : selected.app.name}
                    logo={selected.type === "game" ? selected.game.art.logo : ""}
                  />
                  <div className="k-meta">
                    {heroMeta.map((part, index) => (
                      <span key={part}>
                        {index > 0 && <i aria-hidden="true" />}
                        {part}
                      </span>
                    ))}
                  </div>
                  <p className="k-desc">
                    {selected.type === "game"
                      ? selected.resume
                        ? T.heroResume
                        : lastPlayedLine(selected.game.lastPlayed)
                      : selected.app.description}
                  </p>
                  <div className="k-actions">
                    <FocusButton
                      id="hero-play"
                      className="k-primary"
                      up="nav-home"
                      down={`tile-${homeIndex}`}
                      left="#"
                      right={selected.type === "game" ? "hero-options" : "#"}
                      data-sound={selected.type === "game" ? "none" : undefined}
                      data-once
                      onClick={activateSelected}
                    >
                      <Icon
                        name={
                          selected.type === "game"
                            ? "play"
                            : selected.app.id === "windows"
                              ? "switch"
                              : "chevron"
                        }
                      />
                      {selectedLabel}
                    </FocusButton>
                    {selected.type === "game" && (
                      <FocusButton
                        id="hero-options"
                        className="k-circle"
                        aria-label="Oyun seçenekleri"
                        up="nav-home"
                        left="hero-play"
                        right="#"
                        down={`tile-${homeIndex}`}
                        onClick={() => {
                          setContextGame(selected.game);
                          setDialog("options");
                        }}
                      >
                        <span aria-hidden="true">•••</span>
                      </FocusButton>
                    )}
                  </div>
                </section>

                <section className="k-rail" aria-label="Oyunlar ve uygulamalar">
                  {homeItems.some((item) => item.type === "game") && (
                    <div className="k-games">
                      {/* Round 14: a soft light that glides under the chosen game */}
                      <span
                        className={`k-plate ${homeIndex < homeGames.length ? "is-on" : ""}`}
                        style={{ "--i": Math.min(homeIndex, homeGames.length - 1) } as CSSProperties}
                        aria-hidden="true"
                      />
                      {homeItems.map((item, itemIndex) =>
                        item.type !== "game" ? null : (
                          <FocusButton
                            key={item.game.appid}
                            id={`tile-${itemIndex}`}
                            className={`k-tile ${homeIndex === itemIndex ? "is-selected" : ""}`}
                            aria-label={item.game.name}
                            up="hero-play"
                            down={lastPill}
                            left="#"
                            right="#"
                            data-sound="none"
                            data-once
                            onFocus={() => setHomeIndex(itemIndex)}
                            onClick={() => activateGame(item.game)}
                          >
                            <Art src={item.game.art.portrait} name={item.game.name} />
                            {item.resume && <span className="k-live" aria-label="Şu an açık" />}
                          </FocusButton>
                        ),
                      )}
                    </div>
                  )}
                  {homeItems.some((item) => item.type === "game") && (
                    <span className="k-rail-divider" aria-hidden="true" />
                  )}
                  <div
                    className={`k-dock ${homeIndex >= homeGames.length ? "is-active" : ""}`}
                    role="group"
                    aria-label="Uygulamalar"
                  >
                    {/* Round 15c: a liquid outline that rises around the chosen app and travels with it */}
                    <DockShape
                      apps={apps.length}
                      chosen={homeIndex >= homeGames.length ? homeIndex - homeGames.length : -1}
                      label={dockLabel}
                    />
                    <span
                      className="k-dock-plate"
                      style={{ "--i": Math.max(0, homeIndex - homeGames.length) } as CSSProperties}
                      aria-hidden="true"
                    />
                    {homeItems.map((item, itemIndex) =>
                      item.type !== "app" ? null : (
                        <FocusButton
                          key={item.app.id}
                          id={`tile-${itemIndex}`}
                          className={`k-dock-app k-app-${item.app.kind} ${homeIndex === itemIndex ? "is-selected" : ""}`}
                          style={dockRoom(itemIndex)}
                          aria-label={item.app.name}
                          up="hero-play"
                          down={lastPill}
                          left="#"
                          right="#"
                          data-once
                          onFocus={() => setHomeIndex(itemIndex)}
                          onClick={() => activateApp(item.app)}
                        >
                          <AppMark kind={item.app.kind} mark={item.app.mark} small />
                          {/* Round 13b: the chosen app shows its name above it */}
                          <span className="k-dock-label" aria-hidden="true">
                            {item.app.name}
                          </span>
                        </FocusButton>
                      ),
                    )}
                  </div>
                </section>

                <section className="k-status" aria-label="Sistem durumu">
                  <FocusButton
                    id="pill-library"
                    className="k-pill"
                    up={`tile-${homeIndex}`}
                    onClick={() => setScreen("library")}
                  >
                    <strong>{library.length.toString().padStart(2, "0")}</strong>
                    <span>oyun arşivinde</span>
                  </FocusButton>
                  <FocusButton
                    id="pill-controller"
                    className="k-pill"
                    up={`tile-${homeIndex}`}
                    onClick={() => openSettings("controller")}
                  >
                    <i className={controllerLink.linked ? "is-on" : ""} aria-hidden="true" />
                    {controllerLink.linked ? "Kumanda bağlı" : "Kumanda bekleniyor"}
                    {battery !== null && <span>%{battery}</span>}
                  </FocusButton>
                  <FocusButton
                    id="pill-network"
                    className="k-pill"
                    up={`tile-${homeIndex}`}
                    onClick={() => openSettings("network")}
                  >
                    <Icon name={online ? "wifi" : "wifiOff"} />
                    {online ? (live ? quick?.net?.wifi || "İnternet" : quickMenuData.net.wifi) : "Çevrimdışı"}
                    <span>{online ? "Çevrimiçi" : "Oyunların hazır"}</span>
                  </FocusButton>
                  {/* Round 13b: Son kare shows the newest screenshot; A opens it */}
                  <FocusButton
                    id="pill-capture"
                    className="k-pill"
                    up={`tile-${homeIndex}`}
                    onClick={() =>
                      shotTaken ? setShotOpen(true) : notify("Henüz ekran görüntüsü yok. Hızlı Menü'den alabilirsin.", "notice")
                    }
                  >
                    {shotTaken ? (
                      <img className="k-pill-thumb" src={`/api/screenshot/latest.png?t=${shotTaken}`} alt="" />
                    ) : (
                      <Icon name="capture" />
                    )}
                    Son kare
                    <span>{shotTaken ? shotAge(shotTaken) : "Henüz yok"}</span>
                  </FocusButton>
                </section>
              </>
            )}

            {screen === "library" && (
              <section className="content-page library-page">
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">KÜTÜPHANE</div>
                    <h1>
                      Oyunların<span>.</span>
                    </h1>
                    <p>Bu konsolda yüklü olanlar.</p>
                  </div>
                  {library.length > 0 && (
                    <FocusButton
                      id="sort-button"
                      className="secondary-button"
                      onClick={() => setDialog("sort")}
                    >
                      <span className="pad-key">Y</span>
                      {sorts.find((item) => item.id === sort)?.label}
                      <Icon name="chevron" />
                    </FocusButton>
                  )}
                </div>
                {library.length ? (
                  <>
                    <div className="library-grid">
                      {pageGames.map((game) => (
                        <FocusButton
                          id={`library-${game.appid}`}
                          key={game.appid}
                          className="library-card"
                          up="sort-button"
                          data-sound="none"
                          onFocus={() => setContextGame(game)}
                          onClick={() => activateGame(game)}
                        >
                          <Art src={game.art.portrait} name={game.name} />
                          <div className="library-card-meta">
                            <strong>{game.name}</strong>
                            <span>
                              <Icon name="controller" />
                              {formatPlaytime(game.playtimeMin)}
                              <i />
                              {game.appid === running?.appid ? "Şu anda açık" : "Yüklü"}
                            </span>
                          </div>
                        </FocusButton>
                      ))}
                    </div>
                    <div className="library-bottom">
                      <span>
                        {library.length} oyun <i />
                        Tümü bu konsolda
                      </span>
                      {sorted.length > 5 && (
                        <div className="pagination">
                          <FocusButton
                            id="page-prev"
                            onClick={() => setPage((value) => Math.max(0, value - 1))}
                          >
                            Önceki
                          </FocusButton>
                          <span>
                            {page + 1} / {Math.ceil(sorted.length / 5)}
                          </span>
                          <FocusButton
                            id="page-next"
                            onClick={() =>
                              setPage((value) =>
                                Math.min(Math.ceil(sorted.length / 5) - 1, value + 1),
                              )
                            }
                          >
                            Sonraki
                          </FocusButton>
                        </div>
                      )}
                      <span>
                        <Icon name="storage" />
                        {live
                          ? T.storageSoon
                          : `${(systemSample.storageTotalGB - systemSample.storageUsedGB).toLocaleString("tr-TR")} GB kullanılabilir alan`}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="empty-state">
                    <Icon name="grid" />
                    <h2>Henüz oyun yok.</h2>
                    <p>
                      Oyun arşivin burada seni bekliyor olacak.
                      <br />
                      Steam’i açarak oyunlarını konsoluna ekleyebilirsin.
                    </p>
                    <FocusButton
                      id="empty-store"
                      className="primary-button"
                      onClick={() => openAppNow({ id: "steam", name: "Steam", needsNet: false })}
                    >
                      <Icon name="steam" />
                      Steam’i aç
                    </FocusButton>
                  </div>
                )}
              </section>
            )}

            {screen === "news" && <NewsView live={live} online={online} notify={notify} />}

            {screen === "store" && (
              <section className="content-page store-page">
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">MAĞAZA</div>
                    <h1>
                      Uygulamalar<span>.</span>
                    </h1>
                    <p>Dizi, film, müzik ve internet.</p>
                  </div>
                  {!online && (
                    <span className="offline-label">
                      <Icon name="wifiOff" />
                      İnternet bağlantısı yok
                    </span>
                  )}
                </div>
                <div className="store-grid">
                  {apps
                    .filter((app) => app.id !== "windows")
                    .map((app) => (
                      <FocusButton
                        id={`store-${app.id}`}
                        key={app.id}
                        className={`store-card store-${app.kind}`}
                        onClick={() =>
                          app.installed ? openAppNow(app) : notify(T.notWired, "error")
                        }
                      >
                        <div className="store-art">
                          <AppMark kind={app.kind} mark={app.mark} />
                          <span>{app.installed ? "YÜKLÜ" : "UYGULAMA"}</span>
                        </div>
                        <div className="store-meta">
                          <div>
                            <h2>{app.name}</h2>
                            <p>{app.description}</p>
                          </div>
                          <span className={`store-cta ${app.installed ? "" : "install"}`}>
                            {app.installed ? "Aç" : "Yükle"}
                            <Icon name={app.installed ? "chevron" : "download"} />
                          </span>
                        </div>
                      </FocusButton>
                    ))}
                </div>
                <p className="store-note">
                  Uygulama kataloğu çevrimdışı görüntüleniyor. Yükleme işlemleri sistem
                  bağlantısıyla kullanılabilir.
                </p>
              </section>
            )}

            {screen === "settings" && (
              <SettingsView
                category={category}
                onCategory={setCategory}
                volume={volume}
                onVolume={async (value) => {
                  setVolume(value);
                  if (!live) return;
                  const result = await actions.setVolume(value);
                  if (!result.ok) notify(T.volumeFailed, "error");
                }}
                outputs={outputs}
                output={output}
                onOutput={async (item) => {
                  setOutput(item.name);
                  if (!live) return;
                  const result = await actions.setOutput(item.id);
                  notify(result.ok ? T.outputChanged(item.name) : T.outputFailed, result.ok ? "ok" : "error");
                }}
                notify={notify}
                onPower={() => setDialog("power")}
                games={library}
                live={live}
                online={online}
                netName={live ? quick?.net?.wifi || "" : quickMenuData.net.wifi}
                netDetail={live ? quick?.net?.detail : "Sinyal %72"}
                battery={battery}
                profileName={profileName}
                avatar={user.avatar}
                uiSounds={uiSounds}
                profile={profile}
                onProfile={setProfile}
                onConnect={setDialog}
                onUiSounds={(on) => {
                  setSoundsOn(on);
                  setUiSounds(on);
                  if (on) playSound("toggle-on");
                }}
                music={music}
                onMusic={(on) => {
                  setMusicOn(on);
                  setMusic(on);
                  playSound(on ? "toggle-on" : "toggle-off");
                }}
              />
            )}
          </>
        )}

        <footer className="hint-bar">
          <div className="input-hints">
            <span>
              <b className="pad-key">A</b>
              {primaryLabel}
            </span>
            {!loading && (dialog || screen !== "home") && (
              <span>
                <b className="pad-key">B</b>Geri
              </span>
            )}
            {!loading && !dialog && screen !== "settings" && (
              <span>
                <b className="pad-shoulder">LB</b>
                <b className="pad-shoulder">RB</b>Bölüm
              </span>
            )}
            {!loading &&
              !dialog &&
              ((screen === "home" && selected.type === "game") ||
                (screen === "library" && library.length > 0)) && (
                <span>
                  <b className="pad-key">X</b>Seçenekler
                </span>
              )}
            {!loading && !dialog && screen === "library" && library.length > 0 && (
              <span>
                <b className="pad-key">Y</b>Sırala
              </span>
            )}
            {!loading && (
              <span>
                <b className="menu-key">≡</b>Güç
              </span>
            )}
          </div>
          {/* Only when it matters: "K.OS hazır. K.OS" was tiny noise on a TV (round 28) */}
          {!online && (
            <span className="footer-status">
              <span className="tiny-dot" />
              Çevrimdışı. Oyununa devam.
            </span>
          )}
        </footer>
      </div>

      {dialog === "account" && (
        <AccountMenu
          user={user}
          name={profileName}
          onProfile={() => setDialog("profile")}
          onSettings={() => {
            setDialog(null);
            openSettings();
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog && dialog !== "account" && (
        <div className="dialog-shade">
          <section
            className={`system-dialog ${dialog === "capture" ? "capture-dialog" : ""} ${dialog === "wifi" || dialog === "bluetooth" || dialog === "profile" ? "connect-dialog" : ""}`}
            data-scope={`dialog-${dialog}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
          >
            <header>
              <div>
                <span className="eyebrow">
                  K.OS / {dialog === "power" || dialog === "windows" || dialog === "wifi" || dialog === "bluetooth" ? "SİSTEM" : "MENÜ"}
                </span>
                <h2 id="dialog-title">
                  {dialog === "power"
                    ? T.powerTitle
                    : dialog === "windows"
                      ? "Windows'a Geç"
                      : dialog === "options"
                        ? contextGame.name
                        : dialog === "sort"
                          ? "Sırala"
                          : dialog === "wifi"
                            ? T.wifiTitle
                            : dialog === "bluetooth"
                              ? T.btTitle
                              : dialog === "profile"
                                ? "Profil"
                                : "Son kare."}
                </h2>
              </div>
              <FocusButton
                id={dialog === "capture" ? "capture-back" : "dialog-back"}
                className="dialog-close"
                aria-label="Geri"
                onClick={() => setDialog(null)}
              >
                <Icon name="close" />
              </FocusButton>
            </header>
            {(dialog === "power" || dialog === "windows") && (
              <>
                <p className="dialog-description">{T.powerText}</p>
                <PowerMenu key={dialog} windowsOnly={dialog === "windows"} notify={notify} live={live} />
              </>
            )}
            {dialog === "options" && (
              <GameOptions
                game={contextGame}
                running={contextGame.appid === running?.appid}
                notify={notify}
                onPlay={() => {
                  setDialog(null);
                  activateGame(contextGame);
                }}
                live={live}
              />
            )}
            {dialog === "sort" && (
              <div className="option-list">
                {sorts.map((option) => (
                  <FocusButton
                    id={`sort-${option.id}`}
                    key={option.id}
                    onClick={() => {
                      setSort(option.id);
                      setPage(0);
                      setDialog(null);
                    }}
                  >
                    {option.label}
                    {sort === option.id ? <Icon name="check" /> : <Icon name="chevron" />}
                  </FocusButton>
                ))}
              </div>
            )}
            {dialog === "capture" && <p className="dialog-description">{T.screenshotSoon}</p>}
            {dialog === "wifi" && <WifiPanel notify={notify} onDone={() => setDialog(null)} />}
            {dialog === "bluetooth" && <BluetoothPanel notify={notify} />}
            {dialog === "profile" && (
              <ProfilePanel
                user={user}
                name={profileName}
                fallbackName={steamName}
                onChange={(next) => {
                  saveUser(next);
                  setUser(next);
                }}
              />
            )}
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span className="k-ping" aria-hidden="true" />
          {toast}
        </div>
      )}
      {launchKey > 0 && (
        <div className="k-launch" key={launchKey} aria-hidden="true">
          <i />
          <i />
          <b />
        </div>
      )}
      {DEV && <DevOverlay />}
    </main>
  );
}
