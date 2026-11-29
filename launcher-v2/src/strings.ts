// K.OS Home (Yeni): texts in one place, for the owner's text review.
// Round 1 (29 Nov 2026): every message about what the console did, plus the
// slogan-like texts the owner has to decide on. The other screen texts are
// still inside App.tsx, Settings.tsx and ui.tsx and move here in a later round.

export const T = {
  // Slogans: owner decides whether to keep or tone these down
  homeEyebrow: "SENİN DÜNYAN",
  homeEyebrowDetail: "OYUNUN KALDIĞI YERDEN DEVAM ETSİN",
  heroResume: "Dünyan seni bekliyor. Kaldığın yerden devam et.",
  heroNew: "Yeni bir hikâye. Senin kuralların.",
  spaceTitle: "Sana ait bir alan",
  spaceSubtitle: "Her şey yerli yerinde.",
  netOnline: "Dünyaya bağlısın.",
  netOffline: "Biraz çevrimdışı.",
  powerTitle: "Bir mola mı?",
  powerText: "Bıraktığın yer burada seni bekleyecek.",

  // What happened after a press
  launching: (name: string) => `${name} açılıyor...`,
  resuming: "Oyuna dönülüyor...",
  launchFailed: "Oyun açılamadı. Tekrar dene.",
  resumeFailed: "Oyuna dönülemedi.",
  closing: "Oyun kapatılıyor...",
  closeFailed: "Oyun kapatılamadı.",
  appOpening: (name: string) => `${name} açılıyor...`,
  appMissing: (name: string) => `${name} bu konsolda bulunamadı.`,
  appFailed: (name: string) => `${name} açılamadı.`,
  noInternet: (name: string) => `İnternet bağlantısı yok. ${name} için internete bağlan.`,
  helperDown: "K.OS şu an cevap vermiyor. Birazdan tekrar dene.",
  power: {
    sleep: "Uyku moduna geçiliyor...",
    restart: "Yeniden başlatılıyor...",
    off: "Kapatılıyor...",
    windows: "Windows ile yeniden başlatılıyor...",
  },
  powerFailed: "Olmadı. Tekrar dene.",
  windowsFailed: "Windows'a geçilemedi. Hiçbir şey değiştirilmedi.",
  notWired: "Henüz bağlı değil. Yakında gelecek.",
  volumeFailed: "Ses değiştirilemedi.",
  outputChanged: (name: string) => `Ses çıkışı: ${name}`,
  outputFailed: "Ses çıkışı değiştirilemedi.",
  padConnected: "Kumanda bağlandı.",
  padLost: "Kumanda bağlantısı kesildi.",
  online: "İnternete bağlandı.",
  offline: "İnternet bağlantısı kesildi.",

  // Ayarlar
  themeLabel: "Arayüz",
  themeYeni: "Yeni",
  themeKlasik: "Klasik",
  themeHint: "Klasik görünüme geçmek için seç",
  themeSwitching: "Klasik arayüz açılıyor...",
  themeFailed: "Arayüz değiştirilemedi.",
  uiSounds: "Arayüz sesleri",
  uiSoundsOn: "Açık",
  uiSoundsOff: "Kapalı",
  noBattery: "Pil bilgisi yok",
  battery: (percent: number) => `Pil %${percent}`,
  storageSoon: "Depolama bilgisi yakında",
  screenshotSoon: "Ekran görüntülerin yakında burada.",
};
