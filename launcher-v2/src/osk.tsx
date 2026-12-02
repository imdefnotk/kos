// Round 18: the K.OS on-screen keyboard (Türkçe Q, or US QWERTY on an English
// system; laid out like Steam's keyboard). One keyboard, two jobs:
//   mode "text": types into a K.OS screen (Wi-Fi password, player name, and
//                the first power-on screens later)
//   mode "keys": in the Quick Menu window over a web app (Netflix, İnternet,
//                YouTube); every key goes to the app as a real key press
//                (KEY_* codes through the shell and kos-input). The keys sit
//                where the Turkish Q layout has them, so the code gives the
//                right letter (ç ğ ı İ ö ş ü included).
// It keeps its own cursor (the Quick Menu window never has the focus) and
// reads the controller itself:
//   D-pad / stick move, A press, X Sil, Y Boşluk, LB / RB cursor left / right,
//   LT Shift, LS Büyük Harf, Menu Enter, View Göster (passwords).
// Steam and games keep Steam's own keyboard.
import { useEffect, useRef, useState } from "react";
import { subscribeInput, type InputAction } from "./input";
import { playSound } from "./sound";

type Char = { code: string; base: string; shift: string; alt?: string; w?: number };
type Action = "backspace" | "tab" | "caps" | "enter" | "shift" | "altgr" | "space" | "left" | "right" | "paste" | "move";
type Key = Char | { action: Action; label: string; pad?: string; w?: number };

// Labels follow the system language. The layout is the one chosen in Quick
// Menu > Klavye (round 24, saved as kos.keyboardLayout), else Türkçe Q (US
// QWERTY on an English system). In "keys" mode it must match the console's
// keyboard layout, which the same Quick Menu switch sets.
const EN = !/^tr/i.test((typeof navigator !== "undefined" && navigator.language) || "tr");
function layoutNow(): "tr" | "us" {
  try {
    const saved = localStorage.getItem("kos.keyboardLayout");
    if (saved === "tr" || saved === "us") return saved;
  } catch {
    // no storage: the language decides
  }
  return EN ? "us" : "tr";
}
const L = EN
  ? { backspace: "Backspace", caps: "Caps", space: "Space", paste: "Paste", move: "Move", keyboard: "Keyboard",
      close: "Close", show: "Show", hide: "Hide", aria: "On-screen keyboard" }
  : { backspace: "Sil", caps: "Büyük Harf", space: "Boşluk", paste: "Yapıştır", move: "Taşı", keyboard: "Klavye",
      close: "Kapat", show: "Göster", hide: "Gizle", aria: "Ekran klavyesi" };

const c = (code: string, base: string, shift: string, alt?: string): Char => ({ code: `KEY_${code}`, base, shift, alt });
const letter = (code: string, base: string, alt?: string, locale = "tr"): Char =>
  c(code, base, base.toLocaleUpperCase(locale), alt);
const letters = (codes: string, locale = "tr") =>
  codes.split(" ").map((k) => letter(k, k.toLocaleLowerCase(locale), undefined, locale));
const BACKSPACE: Key = { action: "backspace", label: L.backspace, pad: "X", w: 2 };
const TAB: Key = { action: "tab", label: "Tab", w: 1.5 };
const CAPS: Key = { action: "caps", label: L.caps, pad: "LS", w: 1.8 };
const ENTER: Key = { action: "enter", label: "Enter", pad: "MENU", w: 2.2 };
const SHIFT: Key = { action: "shift", label: "Shift", pad: "LT", w: 2 };
const bottom = (space: number): Key[] => [
  { action: "space", label: L.space, pad: "Y", w: space },
  { action: "left", label: "◀", pad: "LB" },
  { action: "right", label: "▶", pad: "RB" },
  { action: "paste", label: L.paste, w: 1.6 },
  { action: "move", label: L.move, w: 1.4 },
];

// Türkçe Q: shift and Alt Gr characters as printed on Turkish keyboards
const TR_ROWS: Key[][] = [
  [
    c("GRAVE", '"', "é"), c("1", "1", "!"), c("2", "2", "'", "£"), c("3", "3", "^", "#"), c("4", "4", "+", "$"),
    c("5", "5", "%", "½"), c("6", "6", "&"), c("7", "7", "/", "{"), c("8", "8", "(", "["), c("9", "9", ")", "]"),
    c("0", "0", "=", "}"), c("MINUS", "*", "?", "\\"), c("EQUAL", "-", "_", "|"), BACKSPACE,
  ],
  [
    TAB, letter("Q", "q", "@"), letter("W", "w"), letter("E", "e", "€"), letter("R", "r"), letter("T", "t"),
    letter("Y", "y"), letter("U", "u"), letter("I", "ı"), letter("O", "o"), letter("P", "p"),
    letter("LEFTBRACE", "ğ"), letter("RIGHTBRACE", "ü", "~"), c("BACKSLASH", ",", ";", "`"),
  ],
  [CAPS, ...letters("A S D F G H J K L"), letter("SEMICOLON", "ş"), letter("APOSTROPHE", "i"), ENTER],
  [
    SHIFT, c("102ND", "<", ">", "|"), ...letters("Z X C V B N M"), letter("COMMA", "ö"), letter("DOT", "ç"),
    c("SLASH", ".", ":"), SHIFT,
  ],
  [{ action: "altgr", label: "Alt Gr", w: 1.6 }, ...bottom(7)],
];

// US QWERTY (no Alt Gr layer: every character has its own key)
const US_ROWS: Key[][] = [
  [
    c("GRAVE", "`", "~"), c("1", "1", "!"), c("2", "2", "@"), c("3", "3", "#"), c("4", "4", "$"), c("5", "5", "%"),
    c("6", "6", "^"), c("7", "7", "&"), c("8", "8", "*"), c("9", "9", "("), c("0", "0", ")"), c("MINUS", "-", "_"),
    c("EQUAL", "=", "+"), BACKSPACE,
  ],
  [TAB, ...letters("Q W E R T Y U I O P", "en"), c("LEFTBRACE", "[", "{"), c("RIGHTBRACE", "]", "}"), c("BACKSLASH", "\\", "|")],
  [CAPS, ...letters("A S D F G H J K L", "en"), c("SEMICOLON", ";", ":"), c("APOSTROPHE", "'", '"'), ENTER],
  [SHIFT, ...letters("Z X C V B N M", "en"), c("COMMA", ",", "<"), c("DOT", ".", ">"), c("SLASH", "/", "?"), SHIFT],
  bottom(8.6),
];

const PAD_LABEL: Record<string, string> = { X: "X", Y: "Y", LB: "LB", RB: "RB", LT: "LT", LS: "L3", MENU: "≡" };
const isChar = (key: Key): key is Char => "code" in key;
const isLetter = (key: Char) =>
  key.base !== key.shift && [key.base.toLocaleUpperCase("tr"), key.base.toLocaleUpperCase("en")].includes(key.shift);

// While a keyboard is on screen in K.OS Home, Home's own navigation stands
// aside (App.tsx checks this): every press except B belongs to the keyboard.
export const oskActive = { current: false };

type Props =
  | {
      mode: "text";
      initial?: string;
      max?: number;
      secret?: boolean;
      label: string;
      submitLabel: string;
      busy?: boolean;
      onSubmit: (text: string) => void;
    }
  | { mode: "keys"; onSend: (combo: string) => void };

export function Osk(props: Props) {
  const text = props.mode === "text";
  // text and cursor in one state, so presses that come fast never overwrite each other
  const [edit, setEdit] = useState(() => {
    const v = text ? props.initial ?? "" : "";
    return { v, at: v.length };
  });
  const { v: value, at: caret } = edit;
  const [ROWS] = useState(() => (layoutNow() === "us" ? US_ROWS : TR_ROWS)); // per opening
  const [shift, setShift] = useState(false); // one key only
  const [caps, setCaps] = useState(false);
  const [altgr, setAltgr] = useState(false); // one key only
  const [shown, setShown] = useState(!(text && props.secret));
  const [top, setTop] = useState(false);
  const [focus, setFocus] = useState({ r: 1, c: 1 });
  const [pressed, setPressed] = useState("");
  const rowsRef = useRef<HTMLDivElement>(null);

  const max = text ? props.max ?? 63 : 0;
  const disabled = (key: Key) => {
    if (isChar(key)) return altgr && !key.alt;
    if (key.action === "tab" || key.action === "paste" || key.action === "move") return text;
    if (key.action === "enter") return text && !!props.busy;
    return false;
  };
  const upper = (key: Char) => shift !== (caps && isLetter(key));
  const charOf = (key: Char) => (altgr ? key.alt ?? "" : upper(key) ? key.shift : key.base);

  // ---- what a key does
  const flash = (id: string) => {
    setPressed("");
    requestAnimationFrame(() => setPressed(id));
    window.setTimeout(() => setPressed((now) => (now === id ? "" : now)), 160);
  };
  const insert = (s: string) =>
    text &&
    setEdit((e) => (e.v.length + s.length > max ? e : { v: e.v.slice(0, e.at) + s + e.v.slice(e.at), at: e.at + s.length }));
  const send = (combo: string) => !text && props.onSend(combo);

  const typeChar = (key: Char) => {
    const ch = charOf(key);
    if (!ch) return;
    if (text) insert(ch);
    else send(altgr ? `KEY_RIGHTALT+${key.code}` : upper(key) ? `KEY_LEFTSHIFT+${key.code}` : key.code);
    if (shift) setShift(false);
    if (altgr) setAltgr(false);
    playSound("move");
  };
  const run = (action: Action) => {
    switch (action) {
      case "backspace":
        if (text) {
          setEdit((e) => (e.at ? { v: e.v.slice(0, e.at - 1) + e.v.slice(e.at), at: e.at - 1 } : e));
        } else send("KEY_BACKSPACE");
        return playSound("move");
      case "space":
        if (text) insert(" ");
        else send("KEY_SPACE");
        return playSound("move");
      case "tab":
        return send("KEY_TAB");
      case "left":
        if (text) setEdit((e) => ({ ...e, at: Math.max(0, e.at - 1) }));
        else send("KEY_LEFT");
        return;
      case "right":
        if (text) setEdit((e) => ({ ...e, at: Math.min(e.v.length, e.at + 1) }));
        else send("KEY_RIGHT");
        return;
      case "enter":
        if (text) {
          if (!props.busy) props.onSubmit(value);
        } else send("KEY_ENTER");
        return playSound("select");
      case "paste":
        return send("KEY_LEFTCTRL+KEY_V");
      case "shift":
        setAltgr(false);
        return setShift((on) => !on);
      case "caps":
        return setCaps((on) => !on);
      case "altgr":
        setShift(false);
        return setAltgr((on) => !on);
      case "move":
        return setTop((on) => !on);
    }
  };
  const press = (key: Key, id: string) => {
    if (disabled(key)) return;
    flash(id);
    if (isChar(key)) typeChar(key);
    else run(key.action);
  };

  // ---- the cursor: wraps at every edge, skips keys that do nothing now
  const keyEls = () =>
    [...(rowsRef.current?.children ?? [])].map((row) => [...row.querySelectorAll<HTMLElement>(".osk-key")]);
  const move = (dir: "UP" | "DOWN" | "LEFT" | "RIGHT") => {
    const els = keyEls();
    const { r, c: col } = focus;
    if (dir === "LEFT" || dir === "RIGHT") {
      const row = ROWS[r];
      const step = dir === "RIGHT" ? 1 : -1;
      for (let i = 1; i <= row.length; i++) {
        const next = (col + step * i + row.length * 2) % row.length;
        if (!disabled(row[next])) return setFocus({ r, c: next });
      }
      return;
    }
    const from = els[r]?.[col]?.getBoundingClientRect();
    const x = from ? from.left + from.width / 2 : 0;
    const step = dir === "DOWN" ? 1 : -1;
    const next = (r + step + ROWS.length) % ROWS.length;
    let best = 0;
    let distance = Infinity;
    els[next]?.forEach((el, i) => {
      if (disabled(ROWS[next][i])) return;
      const rect = el.getBoundingClientRect();
      const d = Math.abs(rect.left + rect.width / 2 - x);
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    setFocus({ r: next, c: best });
  };

  // the controller, read here (latest state through a ref)
  const live = useRef({ focus, press, move, run, text, shown, setShown });
  live.current = { focus, press, move, run, text, shown, setShown };
  useEffect(() => {
    oskActive.current = text;
    (document.activeElement as HTMLElement | null)?.blur?.(); // one cursor on screen, this one
    const stop = subscribeInput((action: InputAction) => {
      const s = live.current;
      const id = `${s.focus.r}-${s.focus.c}`;
      switch (action) {
        case "UP":
        case "DOWN":
        case "LEFT":
        case "RIGHT":
          playSound("move");
          return s.move(action);
        case "A":
          return s.press(ROWS[s.focus.r][s.focus.c], id);
        case "X":
          return s.run("backspace");
        case "Y":
          return s.run("space");
        case "LB":
          return s.run("left");
        case "RB":
          return s.run("right");
        case "LT":
          return s.run("shift");
        case "LS":
          return s.run("caps");
        case "MENU":
          return s.run("enter");
        case "VIEW":
          if (s.text) s.setShown(!s.shown);
      }
    });
    return () => {
      oskActive.current = false;
      if (typeof stop === "function") stop();
    };
  }, []);
  // a key that just became unusable (Alt Gr on): move off it
  useEffect(() => {
    if (disabled(ROWS[focus.r][focus.c])) move("RIGHT");
  }, [altgr]);

  const shownValue = shown ? value : "•".repeat(value.length);
  return (
    <div className={`osk ${text ? "is-text" : "is-keys"} ${top ? "is-top" : ""}`} role="group" aria-label={L.aria}>
      {text ? (
        <div className="osk-field">
          <span className="osk-label">{props.label}</span>
          <div className="osk-value" aria-live={props.secret ? "off" : "polite"}>
            {shownValue.slice(0, caret)}
            <i className="osk-caret" />
            {shownValue.slice(caret)}
          </div>
          {props.secret && (
            <span className="osk-hint">
              <b className="pad-shoulder">View</b>
              {shown ? L.hide : L.show}
            </span>
          )}
        </div>
      ) : (
        <div className="osk-bar">
          <span>{L.keyboard}</span>
          <span className="osk-hint">
            <b className="pad-key">B</b>
            {L.close}
          </span>
        </div>
      )}
      <div className="osk-rows" ref={rowsRef}>
        {ROWS.map((row, r) => (
          <div className="osk-row" key={r}>
            {row.map((key, i) => {
              const id = `${r}-${i}`;
              const off = disabled(key);
              const on =
                !isChar(key) &&
                ((key.action === "shift" && shift) || (key.action === "caps" && caps) || (key.action === "altgr" && altgr));
              const label = isChar(key) ? charOf(key) || key.base : key.action === "enter" && text ? props.submitLabel : key.label;
              const corner = isChar(key) && !altgr && !isLetter(key) ? key.shift : isChar(key) && !altgr ? key.alt : "";
              return (
                <button
                  type="button"
                  tabIndex={-1}
                  key={i}
                  disabled={off}
                  aria-pressed={on || undefined}
                  className={[
                    "osk-key",
                    isChar(key) ? "" : "is-mod",
                    !isChar(key) && key.action === "enter" ? "is-primary" : "",
                    on ? "is-on" : "",
                    focus.r === r && focus.c === i ? "is-focused" : "",
                    pressed === id ? "is-pressed" : "",
                  ].join(" ")}
                  style={{ flexGrow: key.w ?? 1 }}
                  onClick={() => {
                    setFocus({ r, c: i });
                    press(key, id);
                  }}
                >
                  {corner && <small className="osk-corner">{corner}</small>}
                  {!isChar(key) && key.pad && <b className="osk-pad">{PAD_LABEL[key.pad]}</b>}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
