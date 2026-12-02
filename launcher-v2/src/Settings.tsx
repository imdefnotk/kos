import { useEffect, useState } from "react";
import { systemSample, type Game } from "./data";
import { FocusButton, Icon, type IconName } from "./ui";
import * as actions from "./actions";
import { T } from "./strings";
import { playSound } from "./sound";
import { PROFILES, type Profile } from "./profile";
import { Avatar } from "./account";

const categories: { id: string; name: string; icon: IconName }[] = [
  { id: "network", name: "İnternet ve Bluetooth", icon: "wifi" },
  { id: "sound", name: "Ses", icon: "volume" },
  { id: "display", name: "Ekran", icon: "screen" },
  { id: "controller", name: "Kumanda", icon: "controller" },
  { id: "power", name: "Güç", icon: "power" },
  { id: "about", name: "Hakkında", icon: "info" },
];
type Props = {
  category: string;
  onCategory: (category: string) => void;
  volume: number;
  onVolume: (volume: number) => void;
  outputs: { id: number; name: string; active: boolean }[];
  output: string;
  onOutput: (output: { id: number; name: string }) => void;
  notify: (message: string, tone?: "ok" | "error" | "notice") => void;
  onPower: () => void;
  games: Game[];
  live: boolean;
  online: boolean;
  netName: string;
  netDetail?: string;
  battery: number | null;
  profileName: string;
  avatar: number;
  uiSounds: boolean;
  onUiSounds: (on: boolean) => void;
  music: boolean;
  onMusic: (on: boolean) => void;
  profile: Profile;
  onProfile: (profile: Profile) => void;
  onConnect: (what: "wifi" | "bluetooth") => void;
};
let diagBusy = false;

export function SettingsView({
  category,
  onCategory,
  volume,
  onVolume,
  outputs,
  output,
  onOutput,
  notify,
  onPower,
  games,
  live,
  online,
  netName,
  netDetail,
  battery,
  profileName,
  avatar,
  uiSounds,
  onUiSounds,
  music,
  onMusic,
  profile,
  onProfile,
  onConnect,
}: Props) {
  const [gameIndex, setGameIndex] = useState(0);
  const [mappings, setMappings] = useState<Record<number, boolean>>({});
  const game = games[gameIndex];
  const mapping = game ? (mappings[game.appid] ?? false) : false;
  // Round 13c: the real A / B swap, read from the console for the chosen game
  useEffect(() => {
    if (!live || !game || category !== "controller") return;
    let stop = false;
    actions.abSwapped(game.appid).then((swapped) => {
      if (!stop && swapped !== null) setMappings((previous) => ({ ...previous, [game.appid]: swapped }));
    });
    return () => {
      stop = true;
    };
  }, [live, game?.appid, category]);
  return (
    <section className="content-page settings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">K.OS</div>
          <h1>
            Ayarlar<span>.</span>
          </h1>
          <p>Ağ, ses, ekran ve kumanda.</p>
        </div>
        <span className="settings-profile">
          <Avatar avatar={avatar} />
          {profileName}
        </span>
      </div>
      <div className="settings-layout">
        <aside className="settings-categories" aria-label="Ayar kategorileri">
          {categories.map((item) => (
            <FocusButton
              id={`category-${item.id}`}
              key={item.id}
              className={category === item.id ? "is-current" : ""}
              left="#"
              right={`setting-${category}-first`}
              onFocus={() => onCategory(item.id)}
              onClick={() =>
                document.getElementById(`setting-${item.id}-first`)?.focus({ preventScroll: true })
              }
            >
              <Icon name={item.icon} />
              {item.name}
              <Icon name="chevron" />
            </FocusButton>
          ))}
        </aside>
        <div className="settings-content">
          <h2>{categories.find((item) => item.id === category)?.name}</h2>
          {category === "network" && (
            <>
              <div className="settings-info-row">
                <span>
                  <Icon name={online ? "wifi" : "wifiOff"} />
                  {online ? netName || "Bağlı" : "Wi-Fi"}
                </span>
                <span className="connection-state">
                  {online ? "İnternete bağlı" : "İnternet bağlantısı yok"}
                </span>
              </div>
              {online && netDetail && <p className="settings-note">{netDetail}</p>}
              {!online && (
                <p className="settings-note">Çevrimdışı oyunlarını internetsiz de oynayabilirsin.</p>
              )}
              <FocusButton
                id="setting-network-first"
                className="settings-action-row"
                left="category-network"
                onClick={() => onConnect("wifi")}
              >
                <span>Wi-Fi ağları: bağlan, kes, unut</span>
                <Icon name="chevron" />
              </FocusButton>
              <div className="settings-info-row bluetooth-row">
                <span>
                  <Icon name="bluetooth" />
                  Bluetooth
                </span>
                <span className="muted-text">Kablosuz aygıtlar</span>
              </div>
              <FocusButton
                id="setting-bluetooth-pair"
                className="settings-action-row"
                left="category-network"
                onClick={() => onConnect("bluetooth")}
              >
                <span>Kumandalar ve aygıtlar: eşleştir, kes, unut</span>
                <Icon name="chevron" />
              </FocusButton>
            </>
          )}
          {category === "sound" && (
            <>
              <div className="settings-volume">
                <div>
                  <span>Ana ses düzeyi</span>
                  <strong>%{volume}</strong>
                </div>
                <div className="volume-control">
                  <FocusButton
                    id="setting-sound-first"
                    className="adjust-button"
                    left="category-sound"
                    right="volume-plus"
                    onClick={() => onVolume(Math.max(0, volume - 5))}
                    aria-label="Sesi azalt"
                  >
                    −
                  </FocusButton>
                  <div className="volume-track">
                    <span style={{ width: `${volume}%` }} />
                  </div>
                  <FocusButton
                    id="volume-plus"
                    className="adjust-button"
                    left="setting-sound-first"
                    onClick={() => onVolume(Math.min(100, volume + 5))}
                    aria-label="Sesi artır"
                  >
                    +
                  </FocusButton>
                </div>
              </div>
              <h3 className="settings-subheading">Ses çıkışı</h3>
              {outputs.map((item, index) => (
                <FocusButton
                  id={`sound-output-${index}`}
                  key={`${item.id}-${item.name}`}
                  className="settings-action-row"
                  left="category-sound"
                  onClick={() => onOutput(item)}
                >
                  <span>
                    <Icon name={index === 0 ? "screen" : "headphones"} />
                    {item.name}
                  </span>
                  {(live ? item.active : output === item.name) ? (
                    <Icon name="check" />
                  ) : (
                    <span className="empty-radio" />
                  )}
                </FocusButton>
              ))}
              <h3 className="settings-subheading">{T.uiSounds}</h3>
              <FocusButton
                id="setting-ui-sounds"
                className="settings-action-row"
                left="category-sound"
                data-sound="none"
                onClick={() => onUiSounds(!uiSounds)}
              >
                <span>
                  <Icon name="volume" />
                  {T.uiSounds}
                </span>
                <strong>{uiSounds ? T.uiSoundsOn : T.uiSoundsOff}</strong>
              </FocusButton>
              <FocusButton
                id="setting-music"
                className="settings-action-row"
                left="category-sound"
                data-sound="none"
                onClick={() => onMusic(!music)}
              >
                <span>
                  <Icon name="headphones" />
                  {T.music}
                </span>
                <strong>{music ? T.uiSoundsOn : T.uiSoundsOff}</strong>
              </FocusButton>
              <p className="settings-note">{T.musicNote}</p>
              {!live && (
                <p className="settings-note">
                  Değişiklikler örnek önizlemeye uygulanır. Donanım kontrolü için sistem bağlantısı
                  gerekir.
                </p>
              )}
            </>
          )}
          {category === "display" && (
            <>
              {/* Round 16: every choice in view, side by side (like Klasik's Arayüz
                  buttons), no more press-to-cycle */}
              <h3 className="settings-subheading">{T.themeLabel}</h3>
              <div className="settings-choices" role="group" aria-label={T.themeLabel}>
              {(["yeni", "klasik"] as const).map((id, index) => (
                <FocusButton
                  id={index ? "setting-theme-klasik" : "setting-display-first"}
                  key={id}
                  className="settings-action-row settings-choice"
                  left={index ? undefined : "category-display"}
                  aria-pressed={id === "yeni"}
                  onClick={async () => {
                    if (id === "yeni") return; // already here
                    if (!live) {
                      notify(T.notWired, "error");
                      return;
                    }
                    notify(T.themeSwitching);
                    const result = await actions.setUiTheme("klasik");
                    if (!result.ok) notify(T.themeFailed, "error");
                  }}
                >
                  <Icon name="screen" />
                  {id === "yeni" ? T.themeYeni : T.themeKlasik}
                  {id === "yeni" && <Icon name="check" />}
                </FocusButton>
              ))}
              </div>
              <h3 className="settings-subheading">Renk profili</h3>
              <div className="settings-choices" role="group" aria-label="Renk profili">
              {PROFILES.map((item, index) => (
                <FocusButton
                  id={`setting-profile-${item.id}`}
                  key={item.id}
                  className="settings-action-row settings-choice"
                  left={index ? undefined : "category-display"}
                  aria-pressed={profile === item.id}
                  onClick={() => onProfile(item.id)}
                >
                  {/* data-profile gives the dot that profile's own accent */}
                  <span className="k-swatch" data-profile={item.id} aria-hidden="true" />
                  {item.name}
                  {profile === item.id && <Icon name="check" />}
                </FocusButton>
              ))}
              </div>
              <div className="settings-info-row">
                <span>Çözünürlük</span>
                <strong>
                  {window.innerWidth} × {window.innerHeight}
                </strong>
              </div>
              <div className="settings-info-row">
                <span>Görüntü oranı</span>
                <strong>16:9</strong>
              </div>
              <div className="settings-info-row">
                <span>Güvenli ekran alanı</span>
                <strong>%5</strong>
              </div>
              {/* Round 16: the "Otomatik ekran ölçekleme" row (it only showed a
                  toast) made room for the choices; the note below says the same */}
              <p className="settings-note">
                K.OS, 1440p ve 4K ekranlarda aynı oranları korur.
                <br />
                Görüntü ayarları bağlı ekran tarafından belirlenir.
              </p>
            </>
          )}
          {category === "controller" && (
            <>
              <div className="settings-info-row">
                <span>
                  <Icon name="controller" />
                  Kablosuz kumanda
                </span>
                <strong>
                  {battery === null ? T.noBattery : live ? T.battery(battery) : `Örnek pil: %${battery}`}
                </strong>
              </div>
              <h3 className="settings-subheading">Oyuna özel tuş eşleme</h3>
              <FocusButton
                id="setting-controller-first"
                className="settings-action-row"
                left="category-controller"
                onClick={() =>
                  games.length
                    ? setGameIndex((index) => (index + 1) % games.length)
                    : notify("Eşleme için önce arşivine bir oyun ekle.")
                }
              >
                <span>{game?.name ?? "Arşivde oyun yok"}</span>
                <Icon name="chevron" />
              </FocusButton>
              {game && (
                <FocusButton
                  id="controller-mapping"
                  className="settings-action-row"
                  left="category-controller"
                  data-sound={live ? "none" : undefined}
                  onClick={async () => {
                    if (!live) {
                      setMappings((previous) => ({ ...previous, [game.appid]: !mapping }));
                      return;
                    }
                    const result = await actions.toggleAbSwap(game.appid);
                    if (result.ok) {
                      setMappings((previous) => ({ ...previous, [game.appid]: !mapping }));
                      playSound(mapping ? "toggle-off" : "toggle-on");
                    } else notify(result.error === "keyboard" ? T.abKeyboard : T.abFailed, "error");
                  }}
                >
                  <span>A / B tuş düzeni</span>
                  <strong>{mapping ? "A: Geri, B: Seç" : "A: Seç, B: Geri"}</strong>
                </FocusButton>
              )}
              <div className="controller-map">
                <span>
                  <b className="pad-key">A</b>
                  {mapping ? "Geri" : "Seç"}
                </span>
                <span>
                  <b className="pad-key">B</b>
                  {mapping ? "Seç" : "Geri"}
                </span>
                <span>
                  <b className="pad-key">X</b>Bağlam
                </span>
                <span>
                  <b className="pad-key">Y</b>Bağlam
                </span>
              </div>
              <p className="settings-note">{live ? T.abNote : T.abSample}</p>
            </>
          )}
          {category === "power" && (
            <>
              <p className="settings-note">
                Uyku, yeniden başlatma, kapatma ve Windows'a geçiş.
              </p>
              <FocusButton
                id="setting-power-first"
                className="settings-action-row"
                left="category-power"
                onClick={onPower}
              >
                <span>
                  <Icon name="power" />
                  Güç menüsünü aç
                </span>
                <Icon name="chevron" />
              </FocusButton>
              <p className="settings-note">
                Kumandadaki Menü tuşu da güç menüsünü açar.
              </p>
            </>
          )}
          {category === "about" && (
            <>
              <div className="about-brand">
                K<span>.</span>
                <small>KONSOLUN. ÖZGÜRLÜĞÜN.</small>
              </div>
              {[
                ["Sistem sürümü", live ? "K.OS" : systemSample.version],
                ["Arayüz", "Türkçe, Yeni"],
                ["Bağlantı", live ? (online ? "Çevrimiçi" : "Çevrimdışı") : "Çevrimdışı önizleme"],
              ].map(([label, value]) => (
                <div key={label} className="settings-info-row">
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
              <FocusButton
                id="setting-about-first"
                className="settings-action-row"
                left="category-about"
                onClick={() =>
                  notify(
                    "Inter ve Space Grotesk: SIL Açık Yazı Tipi Lisansı. Lisanslar yerel fonts klasöründe.",
                  )
                }
              >
                <span>Yazı tipi lisansları</span>
                <Icon name="chevron" />
              </FocusButton>
              {/* Round 13b: diagnosis report for support (runs kos-diag) */}
              <FocusButton
                id="setting-about-diag"
                className="settings-action-row"
                left="category-about"
                data-once
                onClick={async () => {
                  if (!live) return notify(T.notWired, "error");
                  if (diagBusy) return notify("Tanı raporu zaten hazırlanıyor.", "notice");
                  diagBusy = true;
                  notify("Tanı raporu hazırlanıyor. Bu bir dakika sürebilir.", "notice");
                  const result = await actions.diag();
                  diagBusy = false;
                  if (!result.ok) notify("Tanı raporu hazırlanamadı.", "error");
                  else if (result.copied) notify("Tanı raporu hazır. Windows'ta KOS-diag klasöründe.");
                  else notify("Tanı raporu hazır (K.OS'ta kos-diag.txt). Windows'a kopyalanamadı.", "notice");
                }}
              >
                <span>Tanı raporu oluştur</span>
                <Icon name="chevron" />
              </FocusButton>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
