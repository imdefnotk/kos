---
title: Profile menu, name and photo (round 17)
date: 2026-12-02
tags: [yeni, profile, menu, avatars]
aliases: [Profil menüsü]
---

# Profile menu, name and photo (round 17)

## What the player gets

- The profile button (top right) drops down a small menu: Profil and Ayarlar.
  Before, it opened Ayarlar right away. Its avatar is bigger now (4.8 rem).
- Profil is a dialog: the big avatar, the name (typed with the Wi-Fi controller
  keyboard, at most 20 letters) and 22 photos plus the K. mark to pick from.
- An empty name falls back to the Steam name. Choices are saved in the page
  storage as `kos.yeni.user` (`{ name, avatar }`).

## Where it lives

- `src/account.tsx`: storage, `Avatar`, `AccountMenu` (dropdown, scope
  `dialog-account`) and `ProfilePanel`.
- `public/avatars/01.jpg` ... `22.jpg`: 256 px copies of the custom photos
  (one duplicate dropped). `AVATAR_COUNT` must match the file count.
- `src/connect.tsx`: `Keyboard` is exported and takes `secret`, `initial`, `max`
  and `submitLabel`, so it types names as well as Wi-Fi passwords.

## Motion

The menu drops from the button's top-right corner (240 ms), a new photo fades
in (320 ms). Reduced motion turns both off (index.css).

Related: [Theme picker](2026-12-02-quarter-screen-and-theme-picker.md), [README](../README.md)
