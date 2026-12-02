---
title: Heroic games in the K.OS game list (round 26)
date: 2026-12-03
tags: [heroic, epic, gog, library]
---

# Heroic games in the K.OS game list (round 26)

Follows [2026-12-03-heroic-no-ip](2026-12-03-heroic-no-ip.md).

- Games installed with Heroic (Epic, GOG, Amazon, and games added to Heroic by
  hand) now show on Ana Ekran and in Oyunlar next to the Steam games. A starts
  them.
- The helper reads Heroic's own files (Flatpak:
  `~/.var/app/com.heroicgameslauncher.hgl/config/heroic`):
  - titles and pictures: `store_cache/legendary_library.json` (Epic),
    `store_cache/gog_library.json`, `store_cache/nile_library.json` (Amazon),
    `sideload_apps/library.json` (added by hand)
  - what is installed: `legendaryConfig/legendary/installed.json`,
    `gog_store/installed.json`, `nile_config/nile/installed.json`; without one
    of these, Heroic's `is_installed` flag.
- Each game gets a number above 3 000 000 000 (above every Steam appid), so
  `/api/library`, `/api/art/<id>/...` and `/api/launch/<id>` work as for Steam
  games. Pictures are Heroic's store pictures (link to the store's server).
- Starting: `flatpak run com.heroicgameslauncher.hgl --no-gui
  "heroic://launch?appName=<id>&runner=<store>"`. K.OS remembers when
  (`~/.local/state/kos/heroic-played.json`) so the game moves up on Ana Ekran.
- Test: `launcher/tests/test_heroic_games.py` (fake Heroic folder).

## Not done

- Play time and controller support are unknown for Heroic games ("Henüz
  oynanmadı", "Kumanda desteği bilinmiyor").
- K.OS does not see a Heroic game as running: no "Oyuna dön" card and not in
  Açık uygulamalar. The window is still full screen, and Xbox then Ana Ekran
  works.

## To check on the console

- Install a game in Heroic, go back to K.OS Home: it shows in Oyunlar within
  a few seconds, with its picture.
- A starts it without Heroic's window. If nothing opens, run in Konsole:
  `flatpak run com.heroicgameslauncher.hgl --no-gui "heroic://launch?appName=<id>&runner=legendary"`
  and send the output (the link format may differ in Heroic's version).
