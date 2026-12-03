import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { rememberFocus } from "./navigation";
import * as actions from "./actions";
import { T } from "./strings";
import type { Game } from "./data";
import { demoArt, useDemoArt } from "./demo";

export type IconName =
  | "home"
  | "grid"
  | "store"
  | "wifi"
  | "wifiOff"
  | "controller"
  | "battery"
  | "chevron"
  | "play"
  | "settings"
  | "power"
  | "moon"
  | "restart"
  | "windows"
  | "volume"
  | "screen"
  | "bluetooth"
  | "info"
  | "check"
  | "capture"
  | "headphones"
  | "globe"
  | "steam"
  | "clock"
  | "storage"
  | "close"
  | "back"
  | "download"
  | "mic"
  | "micOff"
  | "switch"
  | "user"
  | "keyboard";
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7v10H3Z" />
        <path d="M9 20v-7h6v7" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    store: (
      <>
        <path d="M4 8h16l1 13H3ZM8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    wifi: (
      <>
        <path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0" />
        <circle cx="12" cy="20" r=".7" />
      </>
    ),
    wifiOff: (
      <>
        <path d="M3 3 21 21M2 8a16 16 0 0 1 4-2m4-2a16 16 0 0 1 12 4M5 12a11 11 0 0 1 5-2m5 0a11 11 0 0 1 4 2m-11 4a6 6 0 0 1 8 0" />
        <circle cx="12" cy="20" r=".7" />
      </>
    ),
    controller: (
      <>
        <path d="M7 7h10a4 4 0 0 1 4 3l1 7c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-7a4 4 0 0 1 4-3Z" />
        <path d="M7 10v5m-2.5-2.5h5M16 11h.01M19 14h.01" />
      </>
    ),
    battery: (
      <>
        <rect x="2" y="6" width="18" height="12" rx="3" />
        <path d="M23 10v4M6 10v4m4-4v4m4-4v4" />
      </>
    ),
    chevron: <path d="m9 5 7 7-7 7" />,
    play: <path d="m8 4 12 8-12 8Z" />,
    settings: (
      <>
        <path d="m9 3-.7 2.3-2 .9-2.3-.5-2 3.5 1.6 1.8v2L2 14.8l2 3.5 2.3-.5 2 .9L9 21h5l.7-2.3 2-.9 2.3.5 2-3.5-1.6-1.8v-2L21 9.2l-2-3.5-2.3.5-2-.9L14 3Z" />
        <circle cx="11.5" cy="12" r="3" />
      </>
    ),
    power: (
      <>
        <path d="M12 2v9M6 5a9 9 0 1 0 12 0" />
      </>
    ),
    moon: <path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z" />,
    restart: (
      <>
        <path d="M3 10a9 9 0 1 1 2 8M3 3v7h7" />
      </>
    ),
    windows: (
      <>
        <rect x="3" y="3" width="7" height="7" rx=".5" />
        <rect x="14" y="3" width="7" height="7" rx=".5" />
        <rect x="3" y="14" width="7" height="7" rx=".5" />
        <rect x="14" y="14" width="7" height="7" rx=".5" />
      </>
    ),
    volume: (
      <>
        <path d="m11 4-6 5H2v6h3l6 5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
      </>
    ),
    screen: (
      <>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M12 17v4m-5 0h10" />
      </>
    ),
    bluetooth: <path d="m6 7 12 10-6 5V2l6 5L6 17" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v6m0-10h.01" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    capture: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="8" cy="9" r="1" />
        <path d="m3 17 6-5 4 3 4-6 4 6" />
      </>
    ),
    headphones: (
      <>
        <path d="M3 14v-3a9 9 0 0 1 18 0v3" />
        <rect x="2" y="12" width="5" height="9" rx="2" />
        <rect x="17" y="12" width="5" height="9" rx="2" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </>
    ),
    steam: (
      <>
        <circle cx="16.5" cy="7.5" r="5" />
        <circle cx="16.5" cy="7.5" r="2.5" />
        <circle cx="7" cy="17" r="3.5" />
        <path d="m2 13 4 2m3-1 4-6m-3 11 8-7" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 6v6l4 2" />
      </>
    ),
    storage: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M3 14h18M16 17h2" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    keyboard: (
      <>
        <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
        <path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9" />
      </>
    ),
    back: <path d="m10 5-7 7 7 7M3 12h18" />,
    mic: (
      <>
        <path d="M12 3.5a3 3 0 0 1 3 3V12a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3z" />
        <path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21" />
      </>
    ),
    micOff: (
      <>
        <path d="M3 3l18 18M9 9v3a3 3 0 0 0 5.1 2.1M15 10V6.5a3 3 0 0 0-5.8-1" />
        <path d="M6 11.5a6 6 0 0 0 9.5 4.9M18 11.5a6 6 0 0 1-.4 2.1M12 17.5V21" />
      </>
    ),
    switch: (
      <>
        <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4" />
      </>
    ),
  };
  return (
    <svg
      className={`icon ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

type FocusProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  id: string;
  up?: string;
  down?: string;
  left?: string;
  right?: string;
};
export function FocusButton({
  id,
  children,
  className = "",
  onFocus,
  up,
  down,
  left,
  right,
  ...props
}: FocusProps) {
  return (
    <button
      {...props}
      id={id}
      type="button"
      tabIndex={-1}
      data-focus
      data-up={up}
      data-down={down}
      data-left={left}
      data-right={right}
      className={`focusable ${className}`}
      onFocus={(event) => {
        const scope = event.currentTarget.closest("[data-scope]")?.getAttribute("data-scope");
        if (scope) rememberFocus(scope, id);
        onFocus?.(event);
      }}
    >
      {children}
    </button>
  );
}
export function Logo() {
  return (
    <span className="logo" aria-label="K.OS">
      K<span className="k-core" aria-hidden="true"><i /></span>
    </span>
  );
}
export function Art({
  src,
  name,
  className = "",
}: {
  src: string;
  name: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState("");
  return (
    <div className={`art ${className} ${failedSrc === src ? "art-failed" : ""}`}>
      <div className="art-fallback">
        <span>
          K<span>.</span>
        </span>
        <strong>{name}</strong>
      </div>
      {failedSrc !== src && (
        <img src={src} alt={name} decoding="async" onError={() => setFailedSrc(src)} />
      )}
    </div>
  );
}
export function AppMark({ kind, mark, small = false }: { kind: string; mark: string; small?: boolean }) {
  useDemoArt();
  const icon: Record<string, IconName> = { browser: "globe", steam: "steam", windows: "windows", youtube: "screen", spotify: "headphones", heroic: "store" };
  // Investor build: the company's own logo when D:\KOS-demo-art has one (demo.ts)
  // small places (dock, Quick Menu) take the square icon, a wordmark is unreadable there
  const logo = small ? (demoArt(kind, "icon") ?? demoArt(kind, "logo")) : (demoArt(kind, "logo") ?? demoArt(kind, "icon"));
  if (logo) {
    return (
      <span className={`app-mark app-${kind} is-logo`}>
        <img src={logo} alt="" decoding="async" />
      </span>
    );
  }
  return (
    <span className={`app-mark app-${kind}`}>{icon[kind] ? <Icon name={icon[kind]} /> : mark}</span>
  );
}
export function formatPlaytime(minutes: number) {
  return `${Math.floor(minutes / 60).toLocaleString("tr-TR")} sa. ${minutes % 60} dk.`;
}
type Notify = (message: string, tone?: "ok" | "error" | "notice") => void;

export function PowerMenu({
  notify,
  windowsOnly = false,
  live = false,
}: {
  notify: Notify;
  windowsOnly?: boolean;
  live?: boolean;
}) {
  const [confirm, setConfirm] = useState("");
  const items: {
    action: "sleep" | "restart" | "off" | "windows";
    name: string;
    detail: string;
    icon: IconName;
  }[] = [
    { action: "sleep", name: "Uyku", detail: "Oyunun açık kalır, hemen devam edersin.", icon: "moon" },
    {
      action: "restart",
      name: "Yeniden Başlat",
      detail: "K.OS kapanıp yeniden açılır.",
      icon: "restart",
    },
    { action: "off", name: "Kapat", detail: "Konsol kapanır.", icon: "power" },
    {
      action: "windows",
      name: "Windows'a Geç",
      detail: "Bilgisayar Windows ile açılır.",
      icon: "windows",
    },
  ];
  return (
    <div className="power-list">
      {items
        .filter((item) => !windowsOnly || item.action === "windows")
        .map((item) => (
          <FocusButton
            id={`power-${item.action}`}
            key={item.action}
            className={confirm === item.action ? "confirm-choice" : ""}
            onFocus={() => setConfirm("")}
            onClick={async () => {
              if (item.action !== "sleep" && confirm !== item.action) {
                setConfirm(item.action);
                return;
              }
              setConfirm("");
              if (!live) {
                notify(T.notWired, "error");
                return;
              }
              notify(T.power[item.action]);
              const result = await actions.power(item.action);
              if (!result.ok)
                notify(item.action === "windows" ? T.windowsFailed : T.powerFailed, "error");
            }}
          >
            <Icon name={item.icon} />
            <span>
              {item.name}
              <small>{confirm === item.action ? "Onaylamak için tekrar A" : item.detail}</small>
            </span>
            {confirm === item.action ? <span className="pad-key">A</span> : <Icon name="chevron" />}
          </FocusButton>
        ))}
    </div>
  );
}
export function GameOptions({
  game,
  running,
  notify,
  onPlay,
  live = false,
}: {
  game: Game;
  running: boolean;
  notify: Notify;
  onPlay: () => void;
  live?: boolean;
}) {
  return (
    <div className="option-list">
      <FocusButton
        id="option-launch"
        data-sound="none"
        onClick={onPlay}
      >
        <Icon name="play" />
        {running ? "Oyuna dön" : "Oyna"}
        <Icon name="chevron" />
      </FocusButton>
      {running && (
        <FocusButton
          id="option-close"
          onClick={async () => {
            if (!live) {
              notify(T.notWired, "error");
              return;
            }
            notify(T.closing);
            const result = await actions.closeGame();
            if (!result.ok) notify(T.closeFailed, "error");
          }}
        >
          <Icon name="close" />
          Oyunu kapat
          <Icon name="chevron" />
        </FocusButton>
      )}
      <div className="game-detail">
        <span>Toplam oyun süresi</span>
        <strong>{formatPlaytime(game.playtimeMin)}</strong>
        <span>Kumanda desteği</span>
        <strong>
          {game.controller === "full"
            ? "Tam destek"
            : game.controller === "partial"
              ? "Kısmi destek"
              : "Desteklenmiyor"}
        </strong>
      </div>
    </div>
  );
}
