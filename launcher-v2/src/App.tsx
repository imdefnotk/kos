import { useEffect, useMemo, useState } from "react";
import { games as sampleGames, apps as sampleApps, quickMenuData, systemSample, type Game } from "./data";
import * as actions from "./actions";
import { useNavigation, rememberFocus } from "./navigation";
import { playSound, setSoundsOn, soundsOn } from "./sound";
import { loadLibrary, loadQuick, loadRunning, signalReady, type LiveLibrary, type LiveQuick } from "./live";
import { T } from "./strings";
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

type Screen = "home" | "library" | "store" | "settings";
type Dialog = "power" | "windows" | "options" | "sort" | "capture" | null;
type HomeItem =
  | { type: "game"; game: Game; resume: boolean }
  | { type: "app"; app: (typeof sampleApps)[number] };
export type Tone = "ok" | "error" | "notice";
const sections: { id: Screen; label: string }[] = [
  { id: "home", label: "Ana Ekran" },
  { id: "library", label: "Oyunlar" },
  { id: "store", label: "Mağaza" },
];
const sorts = [
  { id: "recent", label: "Son oynanan" },
  { id: "name", label: "Ada göre" },
  { id: "time", label: "Oyun süresine göre" },
];
const HOME_VISIBLE = 7;

export default function App() {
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
  // Real data from the K.OS Home helper. undefined: still asking; null: no helper
  // (Figma preview or a plain browser), then the sample data is shown instead.
  const [liveLib, setLiveLib] = useState<LiveLibrary | null | undefined>(undefined);
  const [liveRunning, setLiveRunning] = useState<{ appid: number; name: string } | null>(null);
  const [quick, setQuick] = useState<LiveQuick | null>(null);
  const [uiSounds, setUiSounds] = useState(soundsOn);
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
  const profileName = live ? liveLib!.user || systemSample.profile : systemSample.profile;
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
    notify(T.launching(game.name));
    const result = await actions.launch(game.appid);
    if (!result.ok) notify(result.error === "helper" ? T.helperDown : T.launchFailed, "error");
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
    notify(T.appOpening(app.name));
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
      if (loading) {
        if (action === "B") {
          setLoading(false);
          return true;
        }
        return false;
      }
      if (action === "MENU") {
        setDialog(dialog === "power" ? null : "power");
        return true;
      }
      if (action === "B") {
        playSound("back");
        if (dialog) setDialog(null);
        else if (screen === "settings") setScreen(returnScreen);
        else if (screen !== "home") setScreen("home");
        return true;
      }
      if (dialog) return false;
      if (action === "LB" || action === "RB") {
        const index = sections.findIndex(
          (section) => section.id === (screen === "settings" ? returnScreen : screen),
        );
        chooseSection(
          sections[(index + (action === "RB" ? 1 : -1) + sections.length) % sections.length].id,
        );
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
        }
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
                : screen === "home"
                  ? "tile-0"
                  : screen === "library"
                    ? library.length
                      ? `library-${sorted[0].appid}`
                      : "empty-store"
                    : screen === "store"
                      ? "store-netflix"
                      : `category-${category}`,
    (linked, count) => {
      setControllerLink((previous) => {
        if (previous.linked === linked && previous.count === count) return previous;
        if (previous.linked && linked && count !== previous.count)
          notify(count > previous.count ? T.padConnected : T.padLost, "notice");
        return { linked, count };
      });
    },
  );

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
    <main className={`kos-shell screen-${screen}`}>
      <div className="world" aria-hidden="true">
        {library.map((game, index) => (
          <div
            key={game.appid}
            className={`world-art ${heroGame?.appid === game.appid && screen !== "settings" ? "is-visible" : ""}`}
            style={{ zIndex: index }}
          >
            <Art src={backgroundSources[index]} name={game.name} />
          </div>
        ))}
        <div className={`app-world ${!heroGame && screen === "home" ? "is-visible" : ""}`} />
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
                      ? `tile-${homeIndex}`
                      : screen === "library"
                        ? library.length
                          ? `library-${pageGames[0]?.appid}`
                          : "empty-store"
                        : screen === "store"
                          ? "store-netflix"
                          : `category-${category}`
                  }
                  onClick={() => chooseSection(section.id)}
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
                onClick={() => openSettings()}
                down={
                  screen === "settings"
                    ? `category-${category}`
                    : screen === "home"
                      ? `tile-${Math.min(start + 6, homeItems.length - 1)}`
                      : screen === "library"
                        ? library.length
                          ? `library-${pageGames[pageGames.length - 1]?.appid}`
                          : "empty-store"
                        : "store-xbox"
                }
              >
                <span className="profile-avatar">
                  K<span />
                </span>
                <span>
                  {profileName}
                  <small>Ayarlar</small>
                </span>
                <Icon name="chevron" />
              </FocusButton>
            )}
          </div>
        </header>

        {loading ? (
          <section className="loading-page">
            <Logo />
            <div className="loading-bars">
              <i />
              <i />
              <i />
            </div>
            <h1>Birazdan oyun başlıyor.</h1>
            <p>Arşivin hazırlanıyor.</p>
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
                <section className="home-library" aria-label="Son oyunlar ve uygulamalar">
                  <div className="eyebrow">
                    {T.homeEyebrow}
                    <span className="eyebrow-dot" />
                    <span>{T.homeEyebrowDetail}</span>
                    <span className="row-count">
                      {String(homeIndex + 1).padStart(2, "0")}
                      <span> / {String(homeItems.length).padStart(2, "0")}</span>
                    </span>
                  </div>
                  <div className="home-row">
                    {homeItems.slice(start, start + HOME_VISIBLE).map((item, index) => {
                      const itemIndex = start + index;
                      return (
                        <FocusButton
                          key={item.type === "game" ? item.game.appid : item.app.id}
                          id={`tile-${itemIndex}`}
                          className={`home-tile ${homeIndex === itemIndex ? "is-selected" : ""} ${item.type === "app" ? "application-tile" : ""}`}
                          up={index < 4 ? "nav-home" : "profile"}
                          down="hero-play"
                          left="#"
                          right="#"
                          data-sound={item.type === "game" ? "none" : undefined}
                          onFocus={() => setHomeIndex(itemIndex)}
                          onClick={() =>
                            item.type === "game" ? activateGame(item.game) : activateApp(item.app)
                          }
                        >
                          {item.type === "game" ? (
                            <>
                              <Art src={item.game.art.portrait} name={item.game.name} />
                              <span className="tile-scrim" />
                              <span className="tile-title">
                                {item.game.name}
                              </span>
                              <span className="tile-caption">
                                {item.resume ? (
                                  <>
                                    <span className="live-dot" />
                                    Oyuna dön
                                  </>
                                ) : (
                                  <>
                                    <Icon name="controller" />
                                    OYUN
                                  </>
                                )}
                              </span>
                            </>
                          ) : (
                            <>
                              <AppMark kind={item.app.kind} mark={item.app.mark} />
                              <span className="application-title">{item.app.name}</span>
                              <span className="tile-caption">
                                {item.app.id === "windows" ? "SİSTEM" : "UYGULAMA"}
                              </span>
                            </>
                          )}
                        </FocusButton>
                      );
                    })}
                    <div className="row-edge" aria-hidden="true">
                      <Icon name="chevron" />
                      <span>
                        {homeItems.length - start - HOME_VISIBLE > 0
                          ? `+${homeItems.length - start - HOME_VISIBLE}`
                          : ""}
                      </span>
                    </div>
                  </div>
                  <div className="selected-caption">
                    <span className="caption-tag">
                      {selected.type === "game" ? "OYUN" : "UYGULAMA"}
                    </span>
                    <span>{selected.type === "game" ? selected.game.name : selected.app.name}</span>
                    <i />
                    <span className="muted-text">
                      {selected.type === "game"
                        ? selected.resume
                          ? "Şu anda açık"
                          : "Oynamaya hazır"
                        : selected.app.id === "windows"
                          ? "Masaüstüne geçiş"
                          : selected.app.installed
                            ? "Yüklü"
                            : "Mağazada mevcut"}
                    </span>
                  </div>
                </section>

                <section className="hero" aria-label="Seçili içerik">
                  <div
                    className="hero-copy"
                    key={selected.type === "game" ? selected.game.appid : selected.app.id}
                  >
                    <div className="eyebrow hero-meta">
                      <span className="small-badge">
                        {selected.type === "game" ? "K.OS OYUN" : "K.OS UYGULAMA"}
                      </span>
                      <span className="eyebrow-dot" />
                      {selected.type === "game" ? (
                        <>
                          <Icon name="controller" />
                          {selected.game.controller === "full"
                            ? "TAM KUMANDA DESTEĞİ"
                            : selected.game.controller === "partial"
                              ? "KISMİ KUMANDA DESTEĞİ"
                              : "KUMANDA DESTEĞİ BİLİNMİYOR"}
                        </>
                      ) : selected.app.needsNet ? (
                        "İNTERNET BAĞLANTISI GEREKLİ"
                      ) : (
                        "KONSOLUNDA HAZIR"
                      )}
                    </div>
                    <h1>{selected.type === "game" ? selected.game.name : selected.app.name}</h1>
                    <p>
                      {selected.type === "game"
                        ? selected.resume
                          ? T.heroResume
                          : T.heroNew
                        : selected.app.description}
                    </p>
                  </div>
                  <div className="hero-actions">
                    <FocusButton
                      id="hero-play"
                      className="primary-button"
                      data-sound={selected.type === "game" ? "none" : undefined}
                      up={`tile-${homeIndex}`}
                      down="widget-library"
                      right={selected.type === "game" ? "hero-options" : "#"}
                      onClick={activateSelected}
                    >
                      <Icon
                        name={
                          selected.type === "game"
                            ? "play"
                            : selected.app.id === "windows"
                              ? "windows"
                              : "chevron"
                        }
                      />
                      {selectedLabel}
                    </FocusButton>
                    {selected.type === "game" && (
                      <FocusButton
                        id="hero-options"
                        className="circle-button"
                        aria-label="Oyun seçenekleri"
                        up={`tile-${homeIndex}`}
                        left="hero-play"
                        down="widget-controller"
                        onClick={() => {
                          setContextGame(selected.game);
                          setDialog("options");
                        }}
                      >
                        •••
                      </FocusButton>
                    )}
                    {selected.type === "game" && (
                      <span className="playtime">
                        <Icon name="clock" />
                        {formatPlaytime(selected.game.playtimeMin)} oynandı
                      </span>
                    )}
                  </div>
                  <div className="hero-index" aria-hidden="true">
                    <span>{String(homeIndex + 1).padStart(2, "0")}</span>
                    <div>
                      {homeItems.map((_, index) => (
                        <i key={index} className={homeIndex === index ? "active" : ""} />
                      ))}
                    </div>
                    <span>{String(homeItems.length).padStart(2, "0")}</span>
                  </div>
                </section>

                <section className="your-space">
                  <div className="space-heading">
                    <h2>
                      {T.spaceTitle}<span>{T.spaceSubtitle}</span>
                    </h2>
                    <span className="small-label">
                      <i />
                      K.OS HAZIR
                    </span>
                  </div>
                  <div className="widget-grid">
                    <FocusButton
                      id="widget-library"
                      className="widget library-widget"
                      up="hero-play"
                      down="#"
                      onClick={() => setScreen("library")}
                    >
                      <div className="widget-top">
                        <span>
                          <Icon name="grid" />
                          Oyun arşivin
                        </span>
                        <Icon name="chevron" />
                      </div>
                      <div className="library-widget-value">
                        {library.length.toString().padStart(2, "0")}
                        <span>keşfedilecek dünya</span>
                      </div>
                      {!live && (
                        <div className="storage-meter">
                          <i
                            style={{
                              width: `${(systemSample.storageUsedGB / systemSample.storageTotalGB) * 100}%`,
                            }}
                          />
                        </div>
                      )}
                      <div className="widget-foot">
                        <span>Konsol depolaması</span>
                        <span>
                          {live
                            ? T.storageSoon
                            : `${(systemSample.storageTotalGB - systemSample.storageUsedGB).toLocaleString("tr-TR")} GB boş`}
                        </span>
                      </div>
                    </FocusButton>
                    <FocusButton
                      id="widget-controller"
                      className="widget"
                      up="hero-play"
                      down="#"
                      onClick={() => openSettings("controller")}
                    >
                      <div className="widget-top">
                        <span>
                          <Icon name="controller" />
                          Kumandan
                        </span>
                        <span className="status-pill">
                          {controllerLink.linked ? "BAĞLI" : "HAZIR"}
                        </span>
                      </div>
                      <div className="controller-widget-body">
                        <Icon name="controller" />
                        <div>
                          <strong>{battery === null ? "-" : `%${battery}`}</strong>
                          <span>{battery === null ? T.noBattery : live ? "Pil durumu" : "Örnek pil durumu"}</span>
                        </div>
                      </div>
                      <div className="widget-foot">
                        <span>
                          {controllerLink.linked
                            ? `${controllerLink.count} kumanda bağlı`
                            : "Kumanda bağlantısı bekleniyor"}
                        </span>
                        <Icon name="chevron" />
                      </div>
                    </FocusButton>
                    <FocusButton
                      id="widget-network"
                      className="widget"
                      up={selected.type === "game" ? "hero-options" : "hero-play"}
                      down="#"
                      onClick={() => openSettings("network")}
                    >
                      <div className="widget-top">
                        <span>
                          <Icon name={online ? "wifi" : "wifiOff"} />
                          Bağlantı durumu
                        </span>
                        <Icon name="chevron" />
                      </div>
                      <h3>{online ? T.netOnline : T.netOffline}</h3>
                      <p>
                        {online
                          ? live
                            ? quick?.net?.wifi || "Bağlı"
                            : quickMenuData.net.wifi
                          : "İnternet bağlantısı yok"}
                      </p>
                      <div className="widget-foot">
                        <span>{online ? "Bağlantıyı yönet" : "Oyunların oynamaya hazır"}</span>
                        <span className="tiny-dot" />
                      </div>
                    </FocusButton>
                    <FocusButton
                      id="widget-capture"
                      className="widget capture-widget"
                      up={selected.type === "game" ? "hero-options" : "hero-play"}
                      down="#"
                      data-sound="none"
                      onClick={() => notify(T.notWired, "error")}
                    >
                      <div className="capture-shade" />
                      <div className="widget-top">
                        <span>
                          <Icon name="capture" />
                          Son kare
                        </span>
                      </div>
                      <div className="capture-label">
                        Bazı anlar saklanmalı.<small>{T.screenshotSoon}</small>
                        <Icon name="chevron" />
                      </div>
                    </FocusButton>
                  </div>
                </section>
              </>
            )}

            {screen === "library" && (
              <section className="content-page library-page">
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">HEPSİ SENİN</div>
                    <h1>
                      Oyunların<span>.</span>
                    </h1>
                    <p>Dilediğin dünyaya geri dön.</p>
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

            {screen === "store" && (
              <section className="content-page store-page">
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">OYUNUN ÖTESİNDE</div>
                    <h1>
                      Bir ekran, daha fazlası<span>.</span>
                    </h1>
                    <p>Sevdiğin uygulamalar. Konsolunun rahatlığında.</p>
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
                battery={battery}
                profileName={profileName}
                uiSounds={uiSounds}
                onUiSounds={(on) => {
                  setSoundsOn(on);
                  setUiSounds(on);
                  if (on) playSound("toggle-on");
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
          <span className="footer-status">
            {!online ? (
              <>
                <span className="tiny-dot" />
                Çevrimdışı. Oyununa devam.
              </>
            ) : (
              "K.OS hazır."
            )}
            <span className="version-label">{live ? "K.OS" : `K.OS ${systemSample.version}`}</span>
          </span>
        </footer>
      </div>

      {dialog && (
        <div className="dialog-shade">
          <section
            className={`system-dialog ${dialog === "capture" ? "capture-dialog" : ""}`}
            data-scope={`dialog-${dialog}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
          >
            <header>
              <div>
                <span className="eyebrow">
                  K.OS / {dialog === "power" || dialog === "windows" ? "SİSTEM" : "SENİN ALANIN"}
                </span>
                <h2 id="dialog-title">
                  {dialog === "power"
                    ? T.powerTitle
                    : dialog === "windows"
                      ? "Windows'a Geç"
                      : dialog === "options"
                        ? contextGame.name
                        : dialog === "sort"
                          ? "Nasıl sıralayalım?"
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
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="info" />
          {toast}
        </div>
      )}
    </main>
  );
}
