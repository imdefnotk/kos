---
title: Heroic Games Launcher, no IP on screen (round 25)
date: 2026-12-03
tags: [apps, heroic, epic, settings, privacy]
---

# Heroic Games Launcher, no IP on screen (round 25)

Follows [2026-12-03-network-keyboard-no-password](2026-12-03-network-keyboard-no-password.md).

## Heroic (Epic, GOG, Amazon games)

- `kos-flatpak-setup` now installs `com.heroicgameslauncher.hgl` from Flathub
  next to Chrome, at boot, and lets it see controllers (`/run/udev`).
- New Ana Ekran app tile "Heroic" (K.OS's own store symbol, no Epic or Heroic
  logo). It runs `/usr/libexec/kos-heroic` (helper `LINUX_APPS["heroic"]`).
- No KWin change: Heroic and the games it starts are normal app windows, so
  the K.OS window rules open them full screen and "Oyuna dön" returns to them.
- Not done: Heroic's games are not in the K.OS game list or Açık uygulamalar
  (only Steam games are). Heroic can add its games to Steam itself
  (game settings, "Add to Steam"); then they show up as Steam games.

## No IP address

- Ayarlar > İnternet ve Bluetooth shows only the signal or "Kablolu ağ". The
  helper no longer reads the IP address at all.

## To check on the console

- After a restart with internet, the Heroic tile opens Heroic full screen.
- Sign in to Epic in Heroic, install a small free game, start it with the
  controller.
