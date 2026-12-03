// K.OS Quick Menu (Yeni), opened over a game or app with the Xbox button.
// Runs in the shell's see-through Quick Menu window (shell/main.js loads
// menu.html; the helper sends it here when the Yeni look is chosen).
// The window never takes keyboard focus under gamescope, so this screen keeps
// its own "selected" state instead of using browser focus.

import { useEffect, useRef, useState } from "react";
import * as actions from "./actions";
import { loadQuick, type LiveQuick } from "./live";
import { subscribeInput, isHeld, type InputAction } from "./input";
import { bump, pressed } from "./navigation";
import { playSound } from "./sound";
import { readProfile } from "./profile";
import { APP_SWATCH, NEUTRAL, paletteVars, swatchOf } from "./palette";
import { AppMark, Icon, type IconName } from "./ui";
import { apps as APPS } from "./data";
import { T } from "./strings";
import { DEV } from "./dev";
import { DevOverlay } from "./DevOverlay";
import { Osk } from "./osk";

type Control = "home" | "capture" | "sound" | "mic" | "controller" | "keyboard" | "net" | "downloads" | "power";
type Zone = "now" | "panel" | "bar";
type Item = {
  id: string;
  label: string;
  detail?: string;
  on?: boolean;
  slider?: number; // volume 0 to 100
  confirm?: boolean; // A must be held (round 13b; was: press A twice)
  icon?: IconName;
  run?: () => void;
};

const CONTROLS: { id: Control; label: string; icon: IconName }[] = [
  { id: "home", label: "Ana Ekran", icon: "home" },
  { id: "capture", label: "Ekran görüntüsü", icon: "capture" },
  { id: "sound", label: "Ses", icon: "volume" },
  { id: "mic", label: "Mikrofon", icon: "mic" },
  { id: "controller", label: "Kumanda", icon: "controller" },
  { id: "keyboard", label: "Klavye", icon: "keyboard" },
  { id: "net", label: "İnternet", icon: "wifi" },
  { id: "downloads", label: "İndirmeler", icon: "download" },
  { id: "power", label: "Güç", icon: "power" },
];

// Round 13b: an icon for each sound output, by its name
function outputIcon(name: string): IconName {
  if (/bluetooth|airpods|buds/i.test(name)) return "bluetooth";
  if (/kulakl|headphone|headset|usb/i.test(name)) return "headphones";
  if (/hdmi|displayport|tv|monitor|ekran|asus|lg|samsung/i.test(name)) return "screen";
  return "volume";
}

// Round 13b: "Bu oturum: 1 sa 12 dk" on the now-playing card
function sessionLine(session: { appid: number; since: number } | null, appid: number, now: Date) {
  if (!session || session.appid !== appid) return "";
  const minutes = Math.floor((now.getTime() - session.since) / 60000);
  if (minutes < 1) return "Bu oturum: az önce başladı";
  const h = Math.floor(minutes / 60);
  return `Bu oturum: ${h ? `${h} sa ` : ""}${minutes % 60} dk`;
}

const shell = () => window.kos;
// The close sound plays once, at the press (B) or when the shell hides the menu
let closeSoundAt = 0;
const closeSound = () => {
  if (Date.now() - closeSoundAt > 800) playSound("menu-close");
  closeSoundAt = Date.now();
};
const close = () => shell()?.menu?.("close");
const goHome = () => shell()?.menu?.("home");

export default function QuickMenu() {
  const [open, setOpen] = useState(!window.kos?.onMenu); // a plain browser shows it at once
  // Round 18: the window shows only the K.OS keyboard, over a web app (Xbox + Y,
  // or "Klavye" here); its keys go to the app as real key presses
  const [keyboard, setKeyboard] = useState(false);
  // Round 22: Açık uygulamalar (Xbox + X), the window shows only the open game
  // and apps; A goes to one, X closes it
  const [appsMode, setAppsMode] = useState(false);
  const [appIndex, setAppIndex] = useState(0);
  const [q, setQ] = useState<LiveQuick | null>(null);
  const [kbLayout, setKbLayout] = useState<string | null>(null);
  const [control, setControl] = useState<Control>("sound");
  const [zone, setZone] = useState<Zone>("now");
  const [nowIndex, setNowIndex] = useState(0);
  const [panelIndex, setPanelIndex] = useState(0);
  const [armed, setArmed] = useState("");
  const [message, setMessage] = useState("");
  const [time, setTime] = useState(new Date());

  // Round 13a: for 1.5 s after the player changes the volume, a refresh keeps
  // the value on screen (the console may not report the new one yet), so the
  // bar never jumps back
  const volumeAt = useRef(0);
  // Round 13b: when this game was first seen running (the menu refreshes
  // every 6 s even while hidden, so this is close to when it started)
  const [session, setSession] = useState<{ appid: number; since: number } | null>(null);
  useEffect(() => {
    const appid = q?.game?.appid ?? 0;
    if (!appid) {
      if (q && session) setSession(null);
      return;
    }
    if (session?.appid !== appid) setSession({ appid, since: Date.now() });
  }, [q?.game?.appid]);
  const lastA = useRef(0);
  const refresh = async () => {
    const result = await loadQuick();
    if (!result) return;
    setQ((prev) =>
      performance.now() - volumeAt.current < 1500 && prev?.sound && result.sound
        ? { ...result, sound: { ...result.sound, volume: prev.sound.volume } }
        : result,
    );
  };
  const say = (text: string, error = false) => {
    setMessage(text);
    if (error) playSound("error");
  };

  // What the player is in: a game, a web app, or nothing
  const game = q?.game ?? null;
  const webapp = !game && q?.webapps.length ? q.webapps[0] : null;
  // Round 15, Sahne: the Quick Menu takes the colors of what it covers
  const sahneKey = game ? `g${game.appid}` : webapp ? `w${webapp.id}` : "";
  const [profileName, setProfileName] = useState(readProfile);
  useEffect(() => {
    const root = document.documentElement;
    const apply = (vars: Record<string, string>) =>
      Object.entries(vars).forEach(([name, value]) => root.style.setProperty(name, value));
    if (profileName !== "sahne") {
      Object.keys(paletteVars(NEUTRAL)).forEach((name) => root.style.removeProperty(name));
      return;
    }
    if (!game) {
      const kind = { hbomax: "hbo" }[webapp?.id ?? ""] ?? webapp?.id ?? "";
      apply(paletteVars(APP_SWATCH[kind] ?? NEUTRAL));
      return;
    }
    let stop = false;
    swatchOf(`/api/art/${game.appid}/hero`).then((swatch) => {
      if (!stop) apply(paletteVars(swatch ?? NEUTRAL));
    });
    return () => {
      stop = true;
    };
  }, [sahneKey, open, profileName]);
  const nowButtons: { id: string; label: string; primary?: boolean; run: () => void }[] = game
    ? [
        { id: "resume", label: "Oyuna dön", primary: true, run: close },
        { id: "home", label: "Ana Ekran", run: goHome },
        { id: "steam", label: "Steam katmanı", run: () => shell()?.menu?.("keys", "KEY_LEFTSHIFT+KEY_TAB") },
        {
          id: "quit",
          label: "Oyunu kapat",
          run: async () => {
            const result = await actions.closeGame();
            say(result.ok ? T.closing : T.closeFailed, !result.ok);
          },
        },
      ]
    : webapp
      ? [
          { id: "resume", label: `${webapp.name} uygulamasına dön`, primary: true, run: close },
          { id: "keyboard", label: "Klavye", run: () => shell()?.menu?.("keyboard") },
          { id: "home", label: "Ana Ekran", run: goHome },
          {
            id: "quit",
            label: "Uygulamayı kapat",
            run: async () => {
              const result = await actions.closeWebapp(webapp.id);
              say(result.ok ? `${webapp.name} kapatılıyor...` : "Kapatılamadı.", !result.ok);
              if (result.ok) setTimeout(close, 700);
            },
          },
        ]
      : [{ id: "home", label: "Ana Ekran", primary: true, run: goHome }];

  // Açık uygulamalar: K.OS first, then the game, then web apps (newest first)
  const openApps: { id: string; name: string; kind: string; label: string; appid?: number }[] = [
    { id: "home", name: "Ana Ekran", kind: "home", label: "K.OS" },
    ...(game ? [{ id: "game", name: game.name, kind: "game", label: "OYUN", appid: game.appid }] : []),
    ...(q?.webapps ?? []).map((w) => ({
      id: w.id,
      name: w.name,
      kind: ({ hbomax: "hbo" } as Record<string, string>)[w.id] ?? w.id,
      label: "UYGULAMA",
    })),
  ];
  const switchApp = async (entry: (typeof openApps)[number]) => {
    if (entry.id === "home") return goHome();
    const result = await actions.switchTo(entry.id);
    if (result.ok) close();
    else say(`${entry.name} öne getirilemedi.`, true);
  };
  const closeApp = async (entry: (typeof openApps)[number]) => {
    const result = entry.id === "game" ? await actions.closeGame() : await actions.closeWebapp(entry.id);
    say(result.ok ? `${entry.name} kapatılıyor...` : `${entry.name} kapatılamadı.`, !result.ok);
    if (result.ok) setTimeout(refresh, 1500);
  };

  const sound = q?.sound ?? null;
  const panel: { title: string; value?: string; items: Item[]; note?: string } = (() => {
    switch (control) {
      case "sound":
        if (!sound) return { title: "Ses", items: [], note: "Ses ayarları bulunamadı." };
        return {
          title: "Ses",
          value: sound.muted ? "Kapalı" : String(sound.volume),
          items: [
            { id: "volume", label: "Ses düzeyi", slider: sound.volume },
            {
              id: "mute",
              label: sound.muted ? "Sesi aç" : "Sesi kapat",
              run: async () => {
                await actions.soundChange({ mute: "toggle" });
                refresh();
              },
            },
            ...sound.outputs.map((output) => ({
              id: `out-${output.id}`,
              label: output.name,
              on: output.active,
              icon: outputIcon(output.name),
              run: async () => {
                const result = await actions.setOutput(output.id);
                say(result.ok ? T.outputChanged(output.name) : T.outputFailed, !result.ok);
                refresh();
              },
            })),
          ],
        };
      case "mic":
        return q?.mic
          ? {
              title: "Mikrofon",
              value: q.mic.muted ? "Kapalı" : "Açık",
              items: [
                {
                  id: "mic",
                  label: q.mic.muted ? "Mikrofonu aç" : "Mikrofonu kapat",
                  run: async () => {
                    await actions.soundChange({ micMute: "toggle" });
                    refresh();
                  },
                },
              ],
            }
          : { title: "Mikrofon", items: [], note: "Mikrofon bulunamadı." };
      case "controller":
        return {
          title: "Kumanda",
          value: q ? `${q.pads || 0} bağlı` : "",
          items: [],
          note: q?.batteries.length
            ? q.batteries.map((b) => `${b.name}: ${b.percent === null ? "pil bilgisi yok" : `%${b.percent}`}`).join("\n")
            : "Pil bilgisi yok. Düzen ve tuş ayarları Ana Ekran > Ayarlar > Kumanda'da.",
        };
      case "keyboard": {
        const names = { tr: "Türkçe Q", us: "English (US)" } as const;
        return {
          title: T.keyboardTitle,
          value: kbLayout ? kbLayout.toUpperCase().replace("US", "EN") : "",
          items: (["tr", "us"] as const).map((layout) => ({
            id: `kb-${layout}`,
            label: names[layout],
            on: kbLayout === layout,
            run: async () => {
              const result = await actions.setKeyboardLayout(layout);
              if (result.ok) {
                setKbLayout(layout);
                localStorage.setItem("kos.keyboardLayout", layout);
              }
              say(result.ok ? T.keyboardSet(names[layout]) : T.netFailed, !result.ok);
            },
          })),
          note: "Hem bağlı klavyeler hem de ekran klavyesi bu düzeni kullanır.",
        };
      }
      case "net":
        return {
          title: "İnternet",
          value: q?.net ? (q.net.online ? "Bağlı" : "Bağlı değil") : "",
          items: [],
          note: q?.net?.online ? `${q.net.wifi || "Kablolu ağ"} üzerinden bağlısın.` : "İnternet bağlantısı yok. Çevrimdışı oyunların oynanabilir.",
        };
      case "downloads":
        return {
          title: "İndirmeler",
          items: [],
          note: q?.downloads.length
            ? q.downloads.map((d) => `${d.name}  %${d.percent}`).join("\n")
            : "Şu an indirilen bir şey yok.",
        };
      case "power":
        return {
          title: "Güç",
          items: (["sleep", "restart", "off", "windows"] as const).map((kind) => ({
            id: `power-${kind}`,
            label: { sleep: "Uyku", restart: "Yeniden Başlat", off: "Kapat", windows: "Windows'a Geç" }[kind],
            detail: armed === `power-${kind}` ? "Basılı tut..." : "A'yı basılı tut",
            confirm: true, // mid-game, every power action needs A held for 0.8 s
            run: async () => {
              say(T.power[kind]);
              if (kind === "sleep") close();
              const result = await actions.power(kind);
              if (!result.ok) say(kind === "windows" ? T.windowsFailed : T.powerFailed, true);
            },
          })),
        };
      case "home":
        return { title: "Ana Ekran", items: [], note: "A ile K.OS Ana Ekran'a geç. Oyunun arkada açık kalır." };
      case "capture":
        return { title: "Ekran görüntüsü", items: [], note: "A ile menü kapanır ve ekranın görüntüsü kaydedilir." };
    }
  })();

  // Keep the latest state for the input listener (it is registered once)
  const live = useRef({ zone, nowIndex, panelIndex, control, nowButtons, panel, armed, open, sound, keyboard, appsMode, appIndex, openApps, switchApp, closeApp });
  live.current = { zone, nowIndex, panelIndex, control, nowButtons, panel, armed, open, sound, keyboard, appsMode, appIndex, openApps, switchApp, closeApp };

  const runBar = (id: Control) => {
    if (id === "home") goHome();
    else if (id === "capture") {
      close();
      setTimeout(() => actions.screenshot(), 350);
    }
  };

  useEffect(() => {
    const setProfile = () => {
      const next = readProfile();
      document.documentElement.dataset.profile = next;
      setProfileName(next); // Sahne colors follow a profile change at once
    };
    setProfile();
    window.addEventListener("storage", setProfile);
    const show = () => {
      setProfile();
      setKeyboard(false);
      setAppsMode(false);
      setOpen(true);
      setZone("now");
      setNowIndex(0);
      setPanelIndex(0);
      setArmed("");
      setMessage("");
      setTime(new Date());
      playSound("menu-open");
      refresh();
      actions.keyboardLayout().then((layout) => {
        setKbLayout(layout);
        if (layout) localStorage.setItem("kos.keyboardLayout", layout);
      });
    };
    window.kos?.onMenu?.((what) => {
      if (what === "show") show();
      else if (what === "apps") {
        setAppsMode(true);
        setAppIndex(0);
      } else if (what === "keyboard") {
        setProfile();
        setKeyboard(true);
        setOpen(true);
        playSound("menu-open");
      }
      else {
        setOpen((was) => {
          if (was) closeSound();
          return false;
        });
        setKeyboard(false);
        setAppsMode(false);
        // Reset while hidden (round 13a), so the next open never shows the
        // old state for a moment before it changes
        setZone("now");
        setNowIndex(0);
        setPanelIndex(0);
        setArmed("");
        setMessage("");
      }
    });
    if (!window.kos?.onMenu) show();
    else refresh(); // data ready before the first press
    // Every 2 s while open; every 6 s while closed, so the next open already
    // shows fresh data (round 13a)
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      if (live.current.open) {
        refresh();
        setTime(new Date());
      } else if (ticks % 3 === 0) refresh();
    }, 2000);
    const stop = subscribeInput((action: InputAction) => {
      const s = live.current;
      if (!s.open) return;
      // keyboard mode: the keyboard reads every button itself, B closes it
      if (s.keyboard) {
        if (action === "B") {
          closeSound();
          close();
        }
        return;
      }
      if (s.appsMode) {
        const entry = s.openApps[Math.min(s.appIndex, s.openApps.length - 1)];
        const card = document.querySelector(".qm-apps .is-active");
        if (action === "B" || action === "VIEW") {
          closeSound();
          close();
        } else if (action === "LEFT" || action === "RIGHT") {
          // No wrap-around (round 13a): at either end, a bump
          const next = s.appIndex + (action === "RIGHT" ? 1 : -1);
          if (next < 0 || next >= s.openApps.length) return bump(card, action);
          setAppIndex(next);
          playSound("move");
        } else if (action === "A") {
          const now = performance.now();
          if (now - lastA.current < 600) return;
          lastA.current = now;
          pressed(card);
          playSound("select");
          s.switchApp(entry);
        } else if (action === "X") {
          if (entry.id === "home") return bump(card, "DOWN");
          pressed(card);
          playSound("select");
          s.closeApp(entry);
        } else if (action === "UP" || action === "DOWN") bump(card, action);
        return;
      }
      const index = CONTROLS.findIndex((c) => c.id === s.control);
      const edge = (dir: InputAction) => {
        if (dir === "UP" || dir === "DOWN" || dir === "LEFT" || dir === "RIGHT")
          bump(document.querySelector(".qm-sheet .is-active"), dir);
      };
      const moveControl = (step: number) => {
        // No wrap-around (round 13a): at either end of the bar, a bump
        const at = index + step;
        if (at < 0 || at >= CONTROLS.length) {
          edge(step < 0 ? "LEFT" : "RIGHT");
          return;
        }
        const next = CONTROLS[at].id;
        setControl(next);
        setPanelIndex(0);
        setArmed("");
        playSound("tab");
      };
      const items = s.panel.items;
      const item = items[Math.min(s.panelIndex, items.length - 1)];
      if (action === "B" || action === "VIEW") {
        if (s.armed) {
          setArmed("");
          playSound("back");
        } else {
          closeSound();
          close();
        }
        return;
      }
      if (action === "LB") return moveControl(-1);
      if (action === "RB") return moveControl(1);
      if (action === "A" || action === "MENU") {
        // A visible press, and a second A within 0.6 s is ignored (round 13a)
        const now = performance.now();
        if (now - lastA.current < 600) return;
        lastA.current = now;
        pressed(document.querySelector(".qm-sheet .is-active"));
        if (s.zone === "now") {
          playSound("select");
          s.nowButtons[s.nowIndex]?.run();
        } else if (s.zone === "bar") {
          if (s.control === "home" || s.control === "capture") {
            playSound("select");
            runBar(s.control);
          } else if (items.length) {
            playSound("select");
            setZone("panel");
          }
        } else if (item?.run) {
          // Round 13b: Güç actions run when A is HELD for 0.8 s (a ring fills),
          // so a quick or accidental press never turns the console off
          if (item.confirm) {
            if (s.armed === item.id) return;
            setMessage("");
            setArmed(item.id);
            playSound("select");
            const id = item.id;
            window.setTimeout(() => {
              if (live.current.armed !== id || !live.current.open) return;
              setArmed("");
              if (isHeld("A") || isHeld("MENU")) {
                playSound("select");
                item.run?.();
              } else say("Onaylamak için A'yı basılı tut.");
            }, 800);
            return;
          }
          setArmed("");
          playSound("select");
          item.run();
        }
        return;
      }
      // Directions
      if (s.zone === "panel" && item?.slider !== undefined && (action === "LEFT" || action === "RIGHT")) {
        const next = Math.max(0, Math.min(100, item.slider + (action === "RIGHT" ? 5 : -5)));
        if (next === item.slider) return edge(action);
        volumeAt.current = performance.now();
        setQ((prev) => (prev && prev.sound ? { ...prev, sound: { ...prev.sound, volume: next } } : prev));
        actions.setVolume(next);
        playSound("move");
        return;
      }
      setArmed("");
      if (s.zone === "now") {
        if (action === "UP" && s.nowIndex > 0) setNowIndex(s.nowIndex - 1);
        else if (action === "DOWN" && s.nowIndex < s.nowButtons.length - 1) setNowIndex(s.nowIndex + 1);
        else if (action === "DOWN" || (action === "RIGHT" && !items.length)) setZone("bar");
        else if (action === "RIGHT" && items.length) setZone("panel");
        else return edge(action);
      } else if (s.zone === "panel") {
        if (action === "UP" && s.panelIndex > 0) setPanelIndex(s.panelIndex - 1);
        else if (action === "DOWN" && s.panelIndex < items.length - 1) setPanelIndex(s.panelIndex + 1);
        else if (action === "DOWN") setZone("bar");
        else if (action === "LEFT") setZone("now");
        else return edge(action);
      } else {
        if (action === "LEFT") return moveControl(-1);
        if (action === "RIGHT") return moveControl(1);
        if (action === "UP") setZone(items.length ? "panel" : "now");
        else return edge(action);
      }
      playSound("move");
    });
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", setProfile);
      if (typeof stop === "function") stop();
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  const battery = q?.batteries[0]?.percent ?? null;
  return (
    <main className={`qm ${open ? "is-open" : ""} ${keyboard ? "is-keyboard" : ""} ${appsMode ? "is-apps" : ""} ${shell()?.blur ? "has-blur" : ""}`} aria-hidden={!open}>
      {keyboard && open && (
        <div className="qm-osk">
          <Osk mode="keys" onSend={(combo) => shell()?.menu?.("type", combo)} />
        </div>
      )}
      <div className="qm-shade" />
      <div className="qm-clock">
        <span>{time.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</span>
        {battery !== null && (
          <span>
            <Icon name="controller" />%{battery}
          </span>
        )}
      </div>
      <section className="qm-sheet" aria-label="Hızlı Menü">
        <div className="qm-kicker">
          <span className="k-ping" aria-hidden="true" />
          {appsMode ? "AÇIK UYGULAMALAR" : "HIZLI MENÜ"}
        </div>
        {appsMode && (
          <div className="qm-apps" role="listbox" aria-label="Açık uygulamalar">
            {openApps.map((entry, index) => {
              const app = APPS.find((a) => a.kind === entry.kind);
              return (
                <div
                  key={entry.id}
                  role="option"
                  aria-selected={index === Math.min(appIndex, openApps.length - 1)}
                  className={`qm-app ${index === Math.min(appIndex, openApps.length - 1) ? "is-active" : ""}`}
                >
                  {entry.appid ? (
                    <img src={`/api/art/${entry.appid}/portrait`} alt="" />
                  ) : (
                    <span className={`qm-app-art k-app-${entry.kind}`}>
                      {entry.kind === "home" ? (
                        <span className="qm-app-k">
                          K<span>.</span>
                        </span>
                      ) : (
                        <AppMark kind={entry.kind} mark={app?.mark ?? ""} small />
                      )}
                    </span>
                  )}
                  <div className="qm-label">{entry.label}</div>
                  <h2>{entry.name}</h2>
                </div>
              );
            })}
          </div>
        )}
        <div className="qm-row">
          <div className="qm-now">
            {game && <img src={`/api/art/${game.appid}/portrait`} alt="" />}
            <div className="qm-now-body">
              <div>
                <div className="qm-label">{game ? "ŞU AN OYNANIYOR" : webapp ? "ŞU AN AÇIK" : "K.OS"}</div>
                <h2>{game ? game.name : webapp ? webapp.name : "Açık bir şey yok"}</h2>
                {game && sessionLine(session, game.appid, time) && (
                  <div className="qm-session">{sessionLine(session, game.appid, time)}</div>
                )}
              </div>
              <div className="qm-now-buttons">
                {nowButtons.map((button, index) => (
                  <span
                    key={button.id}
                    className={`qm-btn ${button.primary ? "is-primary" : ""} ${zone === "now" && nowIndex === index ? "is-active" : ""}`}
                  >
                    {button.primary && <Icon name={game ? "play" : "home"} />}
                    {button.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="qm-panel">
            <div className="qm-panel-head">
              <h2>{panel.title}</h2>
              {panel.value && <strong>{panel.value}</strong>}
            </div>
            {panel.items.map((item, index) =>
              item.slider !== undefined ? (
                <div
                  key={item.id}
                  className={`qm-slider ${zone === "panel" && panelIndex === index ? "is-active" : ""}`}
                  aria-label={`${item.label} yüzde ${item.slider}`}
                >
                  <i style={{ width: `${item.slider}%` }} />
                  <Icon name="volume" />
                  {zone === "panel" && panelIndex === index && <small>Sol / sağ: değiştir</small>}
                </div>
              ) : (
                <div
                  key={item.id}
                  className={`qm-item ${zone === "panel" && panelIndex === index ? "is-active" : ""} ${armed === item.id ? "is-armed" : ""}`}
                >
                  <span>
                    {item.icon && <Icon name={item.icon} className="qm-item-icon" />}
                    {item.label}
                    {item.detail && <small>{item.detail}</small>}
                  </span>
                  {item.on && <Icon name="check" />}
                </div>
              ),
            )}
            {panel.note && <p className="qm-note">{panel.note}</p>}
          </div>
        </div>

        <div className="qm-bottom">
          <nav className="qm-bar" aria-label="Hızlı kontroller">
            {CONTROLS.map((item) => (
              <span
                key={item.id}
                className={`qm-control ${control === item.id ? "is-current" : ""} ${zone === "bar" && control === item.id ? "is-active" : ""}`}
              >
                <Icon name={item.id === "mic" && q?.mic?.muted ? "micOff" : item.icon} />
                {/* always there, folded when not chosen, so the pill grows smoothly (round 13b) */}
                <b aria-hidden={control !== item.id}>{item.label}</b>
              </span>
            ))}
          </nav>
          <div className="qm-hints qm-apps-hints">
            <span><b className="pad-key">A</b>Geç</span>
            <span><b className="pad-key">X</b>Kapat</span>
            <span><b className="pad-key">B</b>Geri</span>
          </div>
          <div className="qm-hints">
            <span><b className="pad-key">A</b>Seç</span>
            <span><b className="pad-key">B</b>{game ? "Oyuna dön" : "Kapat"}</span>
            <span><b className="pad-shoulder">LB</b><b className="pad-shoulder">RB</b>Kontrol</span>
          </div>
        </div>
        {message && (
          <div className="qm-message" role="status">
            <span className="k-ping" aria-hidden="true" />
            {message}
          </div>
        )}
      </section>
      {DEV && <DevOverlay />}
    </main>
  );
}
