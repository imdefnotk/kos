# K.OS Home "Yeni"

The second look for K.OS Home, made in Figma Make ("Gaming Console Dashboard")
and wired to K.OS. Chosen in Ayarlar > Ekran > Arayüz (Klasik or Yeni).
Klasik stays the default.

## How it ships

Nothing to build by hand. The image build (Containerfile, stage `ui`) runs
`npm ci` and `npm run build` here and copies `dist/` to
`/usr/share/kos/home/yeni`. The K.OS Home helper serves it at `/yeni/`.

## How it is wired

- `src/live.ts` reads the helper: `/api/library`, `/api/running`, `/api/quick`.
  Without the helper (Figma, a plain browser) the sample data in `src/data.ts` is shown.
- `src/actions.ts` asks the helper to do things (launch, open apps, power,
  volume, theme). Every POST carries `X-KOS: 1`.
- `src/sound.ts` plays the shared K.OS tones (`/js/uisound.js`, the same soft
  tones as Klasik). A button can set `data-sound` to pick its own sound
  (`none`: its click plays it).
- Design (29 Nov concept, https://claude.ai/artifact/3N5Sj2B7y5L5XmDNsfYg6X):
  `src/yeni.css` (loaded after `index.css`) holds the color profiles
  (`data-profile` = mavi, kirmizi, grafit; `src/profile.ts`, chosen in
  Ayarlar > Ekran > Renk profili), the cinematic Home, the K. Core and the
  Quick Menu. The K. dot is always the logo red #E5322D.
- Quick Menu: `menu.html` + `src/QuickMenu.tsx`. The helper sends the shell's
  Quick Menu window here when Yeni is chosen. It keeps its own selection state
  (the window never has keyboard focus under gamescope).
- `src/strings.ts` holds the messages and the slogan texts for the text review.
- Safety: Yeni calls `window.kos.homeReady()` once it has drawn. Without it within
  10 s, or if the page crashes, the shell opens Klasik instead (shell/main.js).

Round 1 wired: games (play, back to game, close), apps, power including
Windows'a Geç, volume and sound output, the theme switch, UI sounds switch.
Not wired yet (shows "Henüz bağlı değil"): Wi-Fi list, Bluetooth pairing,
button mapping, the Son kare card, store installs.

## Working on it

```sh
npm install
npm run dev      # http://127.0.0.1:8443/yeni/ (talks to a helper on port 47800 if one runs)
npm run build    # type check + build into dist/
npm test
```

`INTEGRATION.md` is Figma Make's original note (Turkish).
