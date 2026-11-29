import { useEffect, useState } from "react";
import * as actions from "./actions";
import { quickMenuData } from "./data";
import { useNavigation } from "./navigation";
import { Art, FocusButton, Icon, PowerMenu, formatPlaytime } from "./ui";
import { playSound } from "./sound";

type Panel = "volume" | "output" | "power" | null;
export default function QuickMenu() {
  const [panel, setPanel] = useState<Panel>(null);
  const [volume, setVolume] = useState(quickMenuData.sound.muted ? 0 : quickMenuData.sound.volume);
  const [output, setOutput] = useState(
    quickMenuData.sound.outputs.find((item) => item.active)!.name,
  );
  const [toast, setToast] = useState("");
  const noGame = new URLSearchParams(window.location.search).get("state") === "empty";
  const game = noGame ? null : quickMenuData.game;
  const scope = panel ? `quick-${panel}` : "quick";
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const notify = (message: string) => setToast(message);
  const changeVolume = (value: number) => {
    const next = Math.max(0, Math.min(100, value));
    setVolume(next);
    actions.setVolume(next);
  };
  useNavigation(
    scope,
    panel ?? "",
    (action) => {
      if (action === "B") {
        playSound("back");
        if (panel) setPanel(null);
        else {
          game ? actions.resumeGame() : actions.goHome();
          notify("Menüyü kapatma isteği gönderildi. Sistem bağlantısı bekleniyor.");
        }
        return true;
      }
      if (action === "MENU") {
        setPanel(panel === "power" ? null : "power");
        return true;
      }
      return false;
    },
    panel === "power"
      ? "power-sleep"
      : panel === "volume"
        ? "quick-volume-minus"
        : panel === "output"
          ? "quick-output-0"
          : "quick-game",
  );

  return (
    <main className="quick-shell">
      {panel && (
        <section
          className={`quick-popup ${panel === "power" ? "quick-power" : ""}`}
          data-scope={scope}
          role="dialog"
          aria-modal="true"
          aria-label={panel === "power" ? "Güç" : panel === "volume" ? "Ses düzeyi" : "Ses çıkışı"}
        >
          <header>
            <h2>{panel === "power" ? "Güç" : panel === "volume" ? "Ses düzeyi" : "Ses çıkışı"}</h2>
            <FocusButton
              id="quick-panel-back"
              className="dialog-close"
              aria-label="Geri"
              onClick={() => setPanel(null)}
            >
              <Icon name="close" />
            </FocusButton>
          </header>
          {panel === "power" && <PowerMenu notify={notify} />}
          {panel === "volume" && (
            <div className="quick-volume-editor">
              <FocusButton
                id="quick-volume-minus"
                className="adjust-button"
                aria-label="Sesi azalt"
                onClick={() => changeVolume(volume - 5)}
              >
                −
              </FocusButton>
              <div>
                <strong>%{volume}</strong>
                <div className="volume-track">
                  <span style={{ width: `${volume}%` }} />
                </div>
              </div>
              <FocusButton
                id="quick-volume-plus"
                className="adjust-button"
                aria-label="Sesi artır"
                onClick={() => changeVolume(volume + 5)}
              >
                +
              </FocusButton>
            </div>
          )}
          {panel === "output" && (
            <div className="option-list">
              {quickMenuData.sound.outputs.map((item, index) => (
                <FocusButton
                  id={`quick-output-${index}`}
                  key={item.name}
                  onClick={() => {
                    setOutput(item.name);
                    actions.setOutput(item.name);
                    setPanel(null);
                  }}
                >
                  <Icon name={index === 0 ? "screen" : "headphones"} />
                  {item.name}
                  {output === item.name && <Icon name="check" />}
                </FocusButton>
              ))}
            </div>
          )}
        </section>
      )}
      <section className="quick-dock" data-scope="quick" inert={!!panel} aria-label="Hızlı Menü">
        <FocusButton
          id="quick-game"
          className="quick-current"
          onClick={() => {
            if (game) {
              actions.resumeGame();
              notify("Oyuna dönüş isteği gönderildi.");
            } else {
              actions.goHome();
              notify("Ana ekran isteği gönderildi.");
            }
          }}
        >
          {game ? (
            <Art src={`/api/art/${game.appid}/portrait`} name={game.name} />
          ) : (
            <span className="quick-empty-icon">
              <Icon name="controller" />
            </span>
          )}
          <span>
            <span className="eyebrow">{game ? "ŞİMDİ OYNUYORSUN" : "K.OS"}</span>
            <strong>{game?.name ?? "Açık oyun yok"}</strong>
            <small>
              {game ? (
                <>
                  <span className="live-dot" />
                  {formatPlaytime(game.playtimeMin)}
                  <span className="quick-resume">
                    Oyuna dön
                    <Icon name="chevron" />
                  </span>
                </>
              ) : (
                "Yeni bir dünyaya hazır mısın?"
              )}
            </small>
          </span>
        </FocusButton>
        <div className="quick-separator" />
        <FocusButton
          id="quick-volume"
          className="quick-control quick-volume"
          onClick={() => setPanel("volume")}
        >
          <span className="quick-control-label">
            <Icon name="volume" />
            Ses düzeyi<strong>%{volume}</strong>
          </span>
          <div className="volume-track">
            <span style={{ width: `${volume}%` }} />
          </div>
          <span className="quick-control-note">{volume === 0 ? "Sessiz" : "Ana ses"}</span>
        </FocusButton>
        <FocusButton id="quick-output" className="quick-control" onClick={() => setPanel("output")}>
          <Icon name="headphones" />
          <strong>Ses çıkışı</strong>
          <small>{output}</small>
        </FocusButton>
        <div
          className="quick-battery"
          aria-label={`Örnek kumanda pili yüzde ${quickMenuData.batteries[0].percent}`}
        >
          <Icon name="controller" />
          <strong>%{quickMenuData.batteries[0].percent}</strong>
          <small>Örnek pil</small>
        </div>
        <div className="quick-separator" />
        <FocusButton
          id="quick-screenshot"
          className="quick-control quick-small"
          onClick={() => {
            actions.screenshot();
            notify("Ekran görüntüsü isteği gönderildi.");
          }}
        >
          <Icon name="capture" />
          <strong>Ekran görüntüsü</strong>
        </FocusButton>
        <FocusButton
          id="quick-home"
          className="quick-control quick-small"
          onClick={() => {
            actions.goHome();
            notify("Ana ekran isteği gönderildi.");
          }}
        >
          <Icon name="home" />
          <strong>Ana Ekran</strong>
        </FocusButton>
        <FocusButton
          id="quick-power"
          className="quick-control quick-small"
          onClick={() => setPanel("power")}
        >
          <Icon name="power" />
          <strong>Güç</strong>
        </FocusButton>
      </section>
      {toast && (
        <div className="quick-toast" role="status">
          <Icon name="info" />
          {toast}
        </div>
      )}
    </main>
  );
}
