// Round 13c: Wi-Fi list with a controller keyboard for passwords, and
// Bluetooth pairing. Both open as dialogs from Ayarlar > İnternet ve Bluetooth.
import { useEffect, useRef, useState } from "react";
import { FocusButton, Icon } from "./ui";
import * as actions from "./actions";
import { subscribeInput } from "./input";
import { playSound } from "./sound";
import { T } from "./strings";

type Notify = (message: string, tone?: "ok" | "error" | "notice") => void;

// B inside a dialog asks this first (App): true = the panel went one step back
export const dialogBack: { current: (() => boolean) | null } = { current: null };

function focusSoon(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
}
// The first time a list arrives, move from the close button onto it
function focusListOnce(done: { current: boolean }, id: string) {
  if (done.current) return;
  done.current = true;
  if (!document.activeElement?.closest(".connect-list")) focusSoon(id);
}

export function WifiPanel({ notify, onDone }: { notify: Notify; onDone: () => void }) {
  const [nets, setNets] = useState<actions.WifiNetwork[] | null | "down">(null);
  const [typing, setTyping] = useState<actions.WifiNetwork | null>(null);
  const [busy, setBusy] = useState(false);
  const focused = useRef(false);
  const load = async () => {
    focused.current = false; // after a refresh, land on the list again
    setNets(null);
    const list = await actions.wifiList();
    setNets(list ?? "down");
    if (list?.length) focusListOnce(focused, "wifi-0");
  };
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    dialogBack.current = typing
      ? () => {
          const index = Array.isArray(nets) ? nets.indexOf(typing) : 0;
          setTyping(null);
          focusSoon(`wifi-${Math.max(0, index)}`);
          return true;
        }
      : null;
    return () => {
      dialogBack.current = null;
    };
  }, [typing, nets]);

  const connect = async (net: actions.WifiNetwork, password = "") => {
    if (busy) return;
    const back = document.activeElement?.id ?? "";
    setBusy(true);
    notify(T.wifiConnecting(net.ssid), "notice");
    const result = await actions.wifiConnect(net.ssid, password);
    setBusy(false);
    focusSoon(back); // the button was disabled meanwhile and lost the focus
    if (result.ok) {
      notify(T.wifiConnected(net.ssid), "ok");
      onDone();
    } else if (result.error === "password" && net.secure && !password) {
      setTyping(net); // a saved password stopped working: ask for it
    } else notify(T.wifiFailed, "error");
  };

  if (typing)
    return (
      <Keyboard
        label={T.wifiPassword(typing.ssid)}
        busy={busy}
        onSubmit={(password) =>
          password.length < 8 ? notify(T.wifiShort, "error") : connect(typing, password)
        }
      />
    );
  return (
    <>
      <p className="dialog-description">
        {nets === null ? T.wifiSearching : nets === "down" ? T.wifiDown : nets.length ? "" : T.wifiNone}
      </p>
      <div className="option-list connect-list">
        {Array.isArray(nets) &&
          nets.map((net, index) => (
            <FocusButton
              id={`wifi-${index}`}
              key={net.ssid}
              disabled={busy}
              data-once
              onClick={() =>
                net.current
                  ? notify(T.wifiAlready)
                  : net.secure && !net.known
                    ? (setTyping(net), focusSoon("key-1-0"))
                    : connect(net)
              }
            >
              <span>
                <Icon name="wifi" />
                {net.ssid}
                <small>
                  {net.current ? "Bağlı" : net.known ? "Kayıtlı" : net.secure ? "Şifreli" : "Açık ağ"}
                </small>
              </span>
              <span className="connect-signal">%{net.signal}</span>
            </FocusButton>
          ))}
        <FocusButton id="wifi-refresh" disabled={nets === null || busy} onClick={load}>
          {T.wifiRefresh}
          <Icon name="restart" />
        </FocusButton>
      </div>
    </>
  );
}

// Turkish Q, letters and a symbol page. X deletes, Y adds a space.
const LETTERS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["q", "w", "e", "r", "t", "y", "u", "ı", "o", "p", "ğ", "ü"],
  ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ş", "i"],
  ["z", "x", "c", "v", "b", "n", "m", "ö", "ç", ".", "-"],
];
const SYMBOLS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["!", "@", "#", "$", "%", "&", "*", "(", ")", "_", "+", "="],
  ["/", "?", ":", ";", "'", '"', ",", "~", "^", "|", "\\"],
  ["<", ">", "[", "]", "{", "}", "`", "€", "£", ".", "-"],
];

// Round 17: also types the player name (Profil): shown text, a start value, "Kaydet"
export function Keyboard({
  label,
  busy,
  onSubmit,
  secret = true,
  initial = "",
  max = 63,
  submitLabel = "Bağlan",
}: {
  label: string;
  busy: boolean;
  onSubmit: (text: string) => void;
  secret?: boolean;
  initial?: string;
  max?: number;
  submitLabel?: string;
}) {
  const [text, setText] = useState(initial);
  const [upper, setUpper] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const [shown, setShown] = useState(!secret);
  const add = (key: string) => setText((value) => (value.length < max ? value + key : value));
  const erase = () => setText((value) => value.slice(0, -1));
  useEffect(
    () =>
      subscribeInput((action) => {
        if (action === "X") {
          erase();
          playSound("move");
        } else if (action === "Y") {
          add(" ");
          playSound("move");
        }
      }),
    [],
  );
  const rows = symbols ? SYMBOLS : LETTERS;
  return (
    <div className="k-keyboard">
      <p className="dialog-description">{label}</p>
      <div className="k-keyboard-field" aria-live="polite">
        {shown ? text : "•".repeat(text.length)}
        <i />
      </div>
      {rows.map((row, r) => (
        <div className="k-keyboard-row" key={r}>
          {row.map((key, c) => {
            const value = upper ? key.toLocaleUpperCase("tr") : key;
            return (
              <FocusButton id={`key-${r}-${c}`} key={c} data-sound="move" onClick={() => add(value)}>
                {value}
              </FocusButton>
            );
          })}
        </div>
      ))}
      <div className="k-keyboard-row is-actions">
        <FocusButton id="key-upper" className={upper ? "is-on" : ""} onClick={() => setUpper(!upper)}>
          Büyük harf
        </FocusButton>
        <FocusButton id="key-symbols" className={symbols ? "is-on" : ""} onClick={() => setSymbols(!symbols)}>
          !#?
        </FocusButton>
        <FocusButton id="key-space" className="is-wide" onClick={() => add(" ")}>
          Boşluk <b className="pad-key">Y</b>
        </FocusButton>
        <FocusButton id="key-erase" onClick={erase}>
          Sil <b className="pad-key">X</b>
        </FocusButton>
        {secret && (
          <FocusButton id="key-show" onClick={() => setShown(!shown)}>
            {shown ? "Gizle" : "Göster"}
          </FocusButton>
        )}
        <FocusButton id="key-done" className="is-primary" disabled={busy} data-once onClick={() => onSubmit(text)}>
          {submitLabel}
        </FocusButton>
      </div>
    </div>
  );
}

export function BluetoothPanel({ notify }: { notify: Notify }) {
  const [state, setState] = useState<{ scanning: boolean; devices: actions.BtDevice[] } | null | "down">(
    null,
  );
  const [busy, setBusy] = useState("");
  const focused = useRef(false);
  useEffect(() => {
    let stop = false;
    const poll = async () => {
      const next = await actions.btList();
      if (stop) return;
      setState(next ?? "down");
      if (next?.devices.length) focusListOnce(focused, "bt-0");
    };
    actions.btScan().then(poll);
    const timer = window.setInterval(poll, 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);
  const pair = async (device: actions.BtDevice) => {
    if (busy) return;
    const back = document.activeElement?.id ?? "";
    setBusy(device.mac);
    notify(T.btPairing(device.name), "notice");
    const result = await actions.btPair(device.mac);
    setBusy("");
    focusSoon(back);
    notify(result.ok ? T.btPaired(device.name) : T.btFailed(device.name), result.ok ? "ok" : "error");
  };
  const devices = state && state !== "down" ? state.devices : [];
  return (
    <>
      <p className="dialog-description">
        {state === "down" ? T.btDown : T.btHint}
      </p>
      <div className="option-list connect-list">
        {devices.map((device, index) => (
          <FocusButton
            id={`bt-${index}`}
            key={device.mac}
            disabled={!!busy}
            data-once
            onClick={() => (device.connected ? notify(T.btPaired(device.name)) : pair(device))}
          >
            <span>
              <Icon name={device.name.toLowerCase().includes("controller") ? "controller" : "bluetooth"} />
              {device.name}
              <small>
                {busy === device.mac
                  ? "Eşleştiriliyor"
                  : device.connected
                    ? "Bağlı"
                    : device.paired
                      ? "Eşli"
                      : "Yeni"}
              </small>
            </span>
            <Icon name="chevron" />
          </FocusButton>
        ))}
        {state !== "down" && (
          <FocusButton
            id="bt-scan"
            onClick={() => actions.btScan().then(() => setState((s) => (s && s !== "down" ? { ...s, scanning: true } : s)))}
          >
            {!state || state.scanning ? (devices.length ? T.btSearching : `${T.btNone} ${T.btSearching}`) : T.wifiRefresh}
            <Icon name="restart" />
          </FocusButton>
        )}
      </div>
    </>
  );
}
