---
title: Açık uygulamalar, top tabs, plain texts (round 22)
date: 2026-12-03
tags: [quick-menu, controller, navigation, copy]
---

# Açık uygulamalar, top tabs, plain texts (round 22)

## Açık uygulamalar (Xbox + X)

- Hold the Xbox button, press X: the Quick Menu window shows only the open
  things as cards: K.OS Ana Ekran, the game, then web apps (newest first).
  Left / right choose, A goes there, X closes it (not Ana Ekran), B goes back.
  Xbox + X again closes it.
- kos-input sends `apps` to the shell; the shell opens the Quick Menu and sends
  `kos-menu-apps`; `QuickMenu.tsx` shows `.qm-apps` (same card look as the
  now-playing card, shared accent frame on the chosen one).
- Going to a game or app: the helper's `/api/switch` takes every process under
  Steam's reaper (game) or under kos-webapp (web app) and loads a one-off KWin
  script (`kwin_activate`) that brings the newest window of those processes to
  the front. Test: `python launcher/tests/test_switch_to.py`.
- The KWin script now remembers whatever comes to the front under the open
  Quick Menu, so closing the menu does not jump back to the old app.
- Yeni only. With Klasik, Xbox + X opens the normal Quick Menu.

Not checked on the console yet: KWin's script loading over gdbus, and that
KWin sees the host process numbers of Chrome (Flatpak) and Proton games.

## Top tabs (Ana Ekran, Oyunlar, Mağaza)

Moving onto "Oyunlar" only highlighted it; Down then went into Ana Ekran's
page, because the page had not changed. Now the highlighted tab is the page
(TV style) and the focus stays on the tab. Coming up from a page always lands
on that page's own tab, so a side step never opens another page.

## Plain texts

Slogan-style texts replaced with what the thing does: app descriptions
(`data.ts`), hero and power texts (`strings.ts`), page headings (Oyunlar,
Mağaza, Ayarlar), power menu details (`ui.tsx`), Ayarlar notes. Left as they
were: the About tagline "KONSOLUN. ÖZGÜRLÜĞÜN." (brand line, owner's call) and
the Klasik texts.

Related: [Round 21](2026-12-03-keyboard-on-top-and-spotify.md)
