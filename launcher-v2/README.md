# K.OS Home "Yeni"

The second look for K.OS Home, made in Figma Make ("Gaming Console Dashboard")
and wired to K.OS. Chosen in Ayarlar > Ekran > Arayüz (Klasik or Yeni).
Yeni is the default since round 14; Klasik stays as the backup the shell opens
when Yeni fails (and as a choice in Ayarlar).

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
  (`data-profile` = mavi, kirmizi, grafit, sade, sahne; `src/profile.ts`, chosen in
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
Round 13b: the Son kare card. Round 13c: Wi-Fi list and connect (with a
controller keyboard for the password, `src/connect.tsx`, helper: nmcli),
Bluetooth search and pairing (helper: bluetoothctl), the A / B swap per game
(helper: /api/controller). Store installs need nothing: every app ships in the
image, so the store only opens them.
- Round 14 (fluid moments): a launch screen until the game takes the screen,
  Steam's own sounds muted while a game starts (helper `quiet_steam`), a short
  entrance when coming back from a game, every animation paused while Home is
  behind a game, a light that glides under the chosen game, a dock bar that
  grows to hold the chosen app, and a softer Quick Menu entrance.
- Sahne profile (round 15, the default): the chosen game's own picture colors
  the whole screen. `src/palette.ts` reads a tiny copy of the picture, picks
  its most vivid hue and builds every --k-* color from it with fixed lightness
  (contrast is tested for every hue in `tests/palette.test.mjs`); the colors
  morph between games, the light spills up from the bottom left corner, the
  Quick Menu takes the colors of what it covers. A console that saved another
  profile shows Sahne once after the update; choosing again in Ayarlar sticks.
- Sofa-size text (round 15, every profile): Settings, dialogs, the library and
  the store were 9 to 14 px at 1080p; now about 15 to 20 px.
- Quick Menu blur (test switch): create `~/.config/kos-home-x11` on the console
  and restart; K.OS Home then runs through XWayland and KWin blurs the game
  behind the Quick Menu. Delete the file to go back.
- Sade profile (round 13c): the flat look of the K.OS Home Lovable concept
  (sharp corners, white focus frame, red marks). Its "crimson" was swapped for
  the logo red, and Yeni's TV-sized text and no-wrap navigation were kept.

## Working on it

```sh
npm install
npm run dev      # http://127.0.0.1:8443/yeni/ (talks to a helper on port 47800 if one runs)
npm run build    # type check + build into dist/
npm test
```

[INTEGRATION.md](INTEGRATION.md) is Figma Make's original note (Turkish).

## Notes

All notes, by round: [notes/INDEX.md](notes/INDEX.md).

- [Quarter screen bug and the theme picker (round 16)](notes/2026-12-02-quarter-screen-and-theme-picker.md): why Klasik opened a quarter off on a 1440p TV, and the Ayarlar > Ekran choices.
- [Profile menu, name and photo (round 17)](notes/2026-12-02-profile-menu.md): the profile dropdown and Profil dialog, and where the avatars live.
- [K.OS keyboard, YouTube, Xbox Bulut out (round 18)](notes/2026-12-02-keyboard-and-youtube.md): which keyboard shows where, how its keys reach a web app, the YouTube TV screen.
- [Breathing dot, TV text size, layout check (rounds 19 to 20)](notes/2026-12-03-dot-text-size-layout.md): the logo dot, the text size floor and the screen size check.
- [Keyboard on top of web apps, Spotify in (rounds 21, 21b)](notes/2026-12-03-keyboard-on-top-and-spotify.md): KWin layering for the keyboard, Spotify, TV-size web apps, Oyuna dön and Konsole focus.
- [Açık uygulamalar, top tabs, plain texts (round 22)](notes/2026-12-03-open-apps-tabs-copy.md): the Xbox + X app switcher, TV-style top tabs, the copy rewrite.
- [Wi-Fi and Bluetooth details, Klavye switch, fewer passwords (round 24)](notes/2026-12-03-network-keyboard-no-password.md): disconnect / forget for networks and controllers, the TR / EN layout switch, the polkit rule.
- [Heroic Games Launcher, no IP on screen (round 25)](notes/2026-12-03-heroic-no-ip.md): how Heroic is installed and opened, and why the IP address is gone.
- [Heroic games in the K.OS game list (round 26)](notes/2026-12-03-heroic-games-in-list.md): which Heroic files are read, game ids, how a Heroic game starts.
- [Haberler page (round 27)](notes/2026-12-03-haberler.md): Steam deals, Epic free games and game news: sources, cache, what A opens.
- [gamescope fixes, Spotify app, layout fixes (round 28)](notes/2026-12-03-gamescope-spotify-app-layout.md): focus and controller under gamescope, refresh rate, the real Spotify app, Mağaza and Ayarlar cut-offs.
- [Real app logos for the investor build (round 29)](notes/2026-12-03-investor-logos.md): D:\KOS-demo-art, kos-demo-art, the helper routes, demo.ts.
- [Startup video v6 "Kontak" (round 30)](notes/2026-12-11-startup-video-kontak.md): the new power-on video and sound, how they are made, and how to go back to v5.
