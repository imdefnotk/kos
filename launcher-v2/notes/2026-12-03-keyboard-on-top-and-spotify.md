---
title: Keyboard on top of web apps, Spotify in (round 21)
date: 2026-12-03
tags: [keyboard, osk, kwin, spotify, webapp]
---

# Keyboard on top of web apps, Spotify in (round 21)

## The keyboard was open but hidden

The K.OS keyboard is the Quick Menu window shown without the focus, so the
web app keeps the focus and gets the keys. KWin puts a full screen window that
has the focus above every "keep above" window, so Chrome (full screen, focused)
covered the keyboard.

Fix: the shell calls the new KWin action `KOS Keyboard On`
(`kwin/kos-console/main.js`, `keyboardOn`). It sets "keep below" on the web app
and on K.OS Home while the keyboard is up ("keep below" outranks the full
screen rule), and gives the app the focus. When the keyboard window goes away,
`leaveMenu` undoes it (`keyboardOff`).

Not checked on the console yet.

## Spotify

- Tile everywhere the other web apps are: Yeni (Home, Store), Klasik, the
  helper, the Steam tile (`kos-steam-shortcuts`) and the desktop launcher.
- `kos-webapp app https://open.spotify.com spotify`: Spotify's web player,
  full screen, controller as a remote (pointer mode).
- Spotify's real TV app is not offered to browsers (no TV address answers; a
  smart TV browser name changes nothing), so this is the web player.
- Icon: headphones in Yeni, a music note in the tile art (`note` symbol in
  `art/make_tile_art.py`). Never the Spotify mark.
- Tile art not rendered yet: run `art/make_tile_art.py` where InterDisplay is
  installed. Until then the Steam tile has no picture (the script skips it).

## Netflix TV look

Netflix's TV screen only runs on certified TVs and boxes; netflix.com has no
TV version for browsers. Instead, every `kos-webapp app` tile (Netflix, HBO
Max, Spotify) opens at TV size: Chrome's `--force-device-scale-factor` is the
screen height / 720, so the page is laid out like a 720p TV screen (1.5 at
1080p, 2 at 1440p, 3 at 4K). The height comes from `kscreen-doctor -j` (main
screen); 1.5 if it cannot be read. YouTube (TV mode) and İnternet are left as
they were. Not checked on the console yet.

## Round 21b: "Oyuna dön" and Konsole

- "Oyuna dön" opened Netflix instead of Dark Souls 3: `resumeGame` took the
  top window that passes `isApp`, and a Proton game can fail it, so an older
  Netflix window behind it won. Now the last game or app that was really in
  front (`lastApp`) comes first.
- Konsole (Ctrl+Alt+T) could not come up over K.OS Home: the full screen K.OS
  Home with the focus sits above it. Now Konsole moves to K.OS Home's screen,
  stays above, and gets the focus back whenever K.OS Home takes it. Minimize or
  close Konsole to get back to K.OS Home.
- Spotify's Linux app (Flathub `com.spotify.Client`) not used for now (owner
  to decide): it has the
  same mouse layout as the web player, Spotify does not support it officially,
  and putting it on a console we sell needs Spotify's OK.

Not checked on the console yet.

Related: [Keyboard and YouTube](2026-12-02-keyboard-and-youtube.md)
