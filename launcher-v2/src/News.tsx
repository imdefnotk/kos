// Round 27: Haberler. Deals on Steam, this week's free games on Epic, and the
// news of the Steam games played last (updates, patch notes). The helper
// fetches them (/api/news, at most every 30 minutes) and keeps the last answer
// for offline. Fits one screen: no scrolling with a controller.
// A: a Steam deal opens its store page in Steam; an Epic game or an article
// opens in the İnternet app.
import { useEffect, useState } from "react";
import { FocusButton, Icon } from "./ui";
import * as actions from "./actions";
import { sampleNews } from "./data";

export type NewsData = {
  deals: { appid: number; name: string; discount: number; price: number; oldPrice: number; currency: string; until: number; image: string }[];
  free: { name: string; when: "now" | "soon"; from: number; until: number; image: string; url: string }[];
  updates: { appid: number; game: string; title: string; text: string; date: number; url: string }[];
  at: number;
  loading?: boolean;
};

type Notify = (message: string, tone?: "ok" | "error" | "notice") => void;

const DAY = 86400;
const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
function ago(seconds: number) {
  const days = Math.floor((Date.now() / 1000 - seconds) / DAY);
  return days <= 0 ? "Bugün" : days === 1 ? "Dün" : days < 7 ? `${days} gün önce` : day(seconds);
}
function money(value: number, currency: string) {
  try {
    return value.toLocaleString("tr-TR", { style: "currency", currency: currency || "USD" });
  } catch {
    return `${value} ${currency}`;
  }
}
// A picture that fails (offline, moved) leaves the card's own colour
const Picture = ({ src }: { src: string }) =>
  src ? <img src={src} alt="" decoding="async" onError={(e) => (e.currentTarget.style.visibility = "hidden")} /> : null;

export function NewsView({ live, online, notify }: { live: boolean; online: boolean; notify: Notify }) {
  const [news, setNews] = useState<NewsData | null>(live ? null : sampleNews);
  useEffect(() => {
    if (!live) return;
    let stop = false;
    let timer = 0;
    const load = async () => {
      const next = await actions.news();
      if (stop) return;
      if (next) setNews(next);
      // while the helper is fetching, ask again soon
      timer = window.setTimeout(load, next?.loading ? 4000 : 60000);
    };
    load();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [live]);

  const open = async (kind: "steam" | "page", value: number | string, where: string) => {
    if (!live) return notify("Önizlemede açılmaz. Konsolda açılır.", "notice");
    notify(`${where} açılıyor...`, "notice");
    const result = await actions.openNews(kind, value);
    if (!result.ok) notify("Açılamadı. İnternet bağlantını kontrol et.", "error");
  };

  const deals = news?.deals.slice(0, 5) ?? [];
  const free = news?.free.slice(0, 3) ?? [];
  const updates = news?.updates.slice(0, 3) ?? [];
  const empty = !deals.length && !free.length && !updates.length;
  let n = 0; // focus ids in reading order: news-0 is where the page starts
  return (
    <section className="content-page news-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">HABERLER</div>
          <h1>
            Oyun dünyası<span>.</span>
          </h1>
          <p>
            {news?.at
              ? `İndirimler, bedava oyunlar ve oyunlarından haberler. Son bakış: ${ago(news.at) === "Bugün" ? new Date(news.at * 1000).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : ago(news.at)}.`
              : "İndirimler, bedava oyunlar ve oyunlarından haberler."}
          </p>
        </div>
        {!online && (
          <span className="offline-label">
            <Icon name="wifiOff" />
            İnternet yok, son bakılanlar gösteriliyor
          </span>
        )}
      </div>

      {empty ? (
        <div className="news-empty">
          <Icon name={online ? "clock" : "wifiOff"} />
          <h2>{online || news?.loading ? "Haberler geliyor..." : "Haber yok"}</h2>
          <p>
            {online || news?.loading
              ? "İlk açılışta birkaç saniye sürer."
              : "İnternete bağlanınca indirimler ve oyun haberleri burada görünür."}
          </p>
        </div>
      ) : (
        <>
          {deals.length > 0 && (
            <div className="news-block">
              <div className="eyebrow">STEAM'DE İNDİRİM</div>
              <div className="news-deals">
                {deals.map((deal) => (
                  <FocusButton
                    key={deal.appid}
                    id={`news-${n++}`}
                    className="news-deal"
                    onClick={() => open("steam", deal.appid, "Steam mağazası")}
                  >
                    <div className="news-art">
                      <Picture src={deal.image} />
                      <b className="news-off">-%{deal.discount}</b>
                    </div>
                    <div className="news-deal-meta">
                      <strong>{deal.name}</strong>
                      <span>
                        <s>{money(deal.oldPrice, deal.currency)}</s> {money(deal.price, deal.currency)}
                      </span>
                      {deal.until > 0 && <small>{day(deal.until)} tarihine kadar</small>}
                    </div>
                  </FocusButton>
                ))}
              </div>
            </div>
          )}
          <div className="news-columns">
            <div className="news-block">
              <div className="eyebrow">EPIC'TE BEDAVA</div>
              <div className="news-list">
                {free.length ? (
                  free.map((game) => (
                    <FocusButton
                      key={`${game.name}-${game.from}`}
                      id={`news-${n++}`}
                      className="news-row"
                      onClick={() => open("page", game.url, "Epic sayfası")}
                    >
                      <div className="news-thumb">
                        <Picture src={game.image} />
                      </div>
                      <div className="news-row-text">
                        <strong>{game.name}</strong>
                        <span className={game.when === "now" ? "news-now" : ""}>
                          {game.when === "now" ? `Şimdi bedava, ${day(game.until)} tarihine kadar` : `${day(game.from)} tarihinde bedava`}
                        </span>
                      </div>
                    </FocusButton>
                  ))
                ) : (
                  <p className="news-none">Bu hafta bedava oyun bilgisi yok.</p>
                )}
              </div>
            </div>
            <div className="news-block">
              <div className="eyebrow">OYUNLARINDAN HABERLER</div>
              <div className="news-list">
                {updates.length ? (
                  updates.map((item) => (
                    <FocusButton
                      key={`${item.appid}-${item.date}`}
                      id={`news-${n++}`}
                      className="news-row"
                      onClick={() => open("page", item.url, "Haber")}
                    >
                      <div className="news-thumb">
                        <Picture src={`/api/art/${item.appid}/header`} />
                      </div>
                      <div className="news-row-text">
                        <small>
                          {item.game} · {ago(item.date)}
                        </small>
                        <strong>{item.title}</strong>
                        <span>{item.text}</span>
                      </div>
                    </FocusButton>
                  ))
                ) : (
                  <p className="news-none">Son oynadığın oyunlarda yeni bir haber yok.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
