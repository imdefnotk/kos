---
title: K.OS keyboard everywhere, YouTube in, Xbox Bulut out (round 18)
date: 2026-12-02
tags: [keyboard, osk, youtube, webapp, controller]
aliases: [K.OS klavyesi]
---

# K.OS keyboard everywhere, YouTube in, Xbox Bulut out (round 18)

## Which keyboard where

- K.OS screens (Wi-Fi password, player name, first power-on later): the K.OS
  keyboard, typing into the screen.
- K.OS web apps (Netflix, HBO Max, İnternet, YouTube): the same keyboard over
  the app. Open it with Xbox + Y, or "Klavye" in the Quick Menu. B closes it.
- Steam and games: Steam's own keyboard, untouched.

## The keyboard (src/osk.tsx)

- The layout follows the system language: Türkçe Q by default, US QWERTY with
  English labels when the system is in English (`navigator.language`, which
  Electron takes from the system). A PC browser in English shows the English one.
- Laid out like Steam's keyboard, in Türkçe Q: Sil, Tab, Büyük Harf, Enter,
  Shift, Alt Gr, Boşluk, cursor arrows, Yapıştır, Taşı (top or bottom).
- Corners show the Shift character; Alt Gr gives @ € # $ { [ ] } \ | ~.
- Controller: D-pad or stick move (wrap at every edge), A press, X Sil,
  Y Boşluk, LB / RB cursor, LT Shift, L3 Büyük Harf, Menu Enter, View shows a
  password. Colors follow Renk profili.
- Over a web app every key is a real key press: the Quick Menu window sends
  `KEY_*` codes (with `KEY_LEFTSHIFT` or `KEY_RIGHTALT`) to the shell, which
  hands them to kos-input. Because the keys sit where Türkçe Q has them, the
  session's Turkish layout turns each code into the right letter.
- Web apps opened from their Steam tile count too: `kos-webapp` writes
  `$XDG_RUNTIME_DIR/kos-webapps/<id>` with its process number and the helper
  reads it (`webapp_marks`, test `launcher/tests/test_webapp_marks.py`). Such a
  tile has a non-Steam id (2^31 and up), so the shell still opens the keyboard;
  a real Steam game in front keeps Steam's keyboard. "Uygulamayı kapat" closes
  a tile-started app through Steam's game close.
- Only the Yeni Quick Menu has the keyboard; with Klasik, Xbox + Y does nothing.
- The window never takes the focus in keyboard mode (`setFocusable(false)`,
  `showInactive`), so the app keeps it and gets the keys.

## YouTube

- `kos-webapp tv https://www.youtube.com/tv youtube`: Chrome tells YouTube it is
  a smart TV, so YouTube shows its own TV screen (big tiles, its own search
  keyboard). `kos-remote --tv`: stick and D-pad are arrows, A Enter, B back,
  hold B closes. Test: `python launcher/tests/test_kos_remote_tv.py`.
- Tile art: `system_files/usr/share/kos/artwork/youtube/`, rendered with
  InterDisplay like the other tiles. Its symbol is an old TV with antennas (new
  `tv` symbol), not a play button, so it never looks like YouTube's logo.

## Xbox Bulut Oyun

Out for now: gone from Yeni, Klasik, the helper and the desktop launchers.
`kos-steam-shortcuts` removes the Steam tile (`RETIRED = {"xcloud"}`); take
the key out of that set to bring it back. Its art stays in the image.

## No glass (anti-slop pass)

Every CSS `backdrop-filter` is gone from Yeni (11 rules): the borders behind
them were about 8% white, too faint over game art, and blur costs the console
GPU. Glass surfaces are near solid now (`--k-glass` at 94% in every profile and
in Sahne's palette.ts), borders stay. The dialog scrim is 82% without blur. The
Quick Menu's KWin blur (`~/.config/kos-home-x11` test switch) is not CSS and
stays as it was.

## English later

The keyboard already switches. The rest of Yeni's text is Turkish only for now;
an English K.OS needs those texts in one place (`src/strings.ts` holds part of
them) with an English copy.

## Not checked on the console yet

- That KWin leaves the focus on Chrome under the keyboard window.
- That YouTube still shows the TV screen to the smart TV browser name.

## Edge cases (round 18b)

- Offline: only nmcli "none" and "limited" lock the web apps (`isOnline` in
  live.ts, test `tests/live.test.mjs`). "portal" (hotel Wi-Fi sign-in) and
  "unknown" (check turned off) keep them open, so İnternet can reach the
  sign-in page.
- Fast double press: an A within 300 ms of a screen or dialog change is
  ignored (navigation.ts), so "Profil" pressed twice no longer opens the name
  keyboard by itself.
- Long names: a Steam name longer than 20 letters ends in "…" (`clipName`).
- A script in a name shows as plain text: Yeni prints text through React,
  Klasik through `esc()` or `textContent`.
- Not done yet: a text size setting, and keeping the profile name, photo and
  color profile somewhere sturdier than the page storage (a sudden power cut
  right after a change can lose that change).

Related: [Profile menu](2026-12-02-profile-menu.md), [README](../README.md)
