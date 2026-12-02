---
title: Quarter screen bug and the theme picker (round 16)
date: 2026-12-02
tags: [bug, klasik, yeni, settings, motion]
aliases: [Klasik quarter screen]
---

# Quarter screen bug and the theme picker (round 16)

## What the player saw

Ayarlar > Ekran > Arayüz > Klasik, pressed once. Klasik opened with its top-left
quarter sitting in the bottom-right quarter of a 2560x1440 TV, stuck.

## Why

- Klasik's `.stage` (1920x1080) was `left: 50%; top: 50%` in CSS. The
  `translate(-50%, -50%)` that centers it lived only in `fit()` in `launcher/js/app.js`.
- One unescaped `'` in `app.js` ("K.OS'un", fixed in d47706b) was a syntax error,
  so no script ran and `fit()` never centered the stage.
- 50% of 2560x1440 is (1280, 720): the stage's corner sat in the middle of the
  screen, so the design's top-left quarter filled the bottom-right quarter.
- The diag file (kos-diag.txt, 2026-12-02 03:03) shows "screen 2560x1440". No
  page console lines are in the diag, which is why it was hard to find.

## Fix

- `launcher/css/kos.css`: the stage is centered in CSS too. A dead script now
  leaves a whole (unscaled) screen, not a quarter.
- `launcher-v2/tests/klasik.test.mjs` (`npm test`): every Klasik script must
  parse. It fails on the old `app.js`.

## Theme picker

- Arayüz (Yeni / Klasik) and Renk profili (Mavi, Kırmızı, Grafit, Sade, Sahne)
  are now side-by-side choices in Ayarlar > Ekran, each with its own color dot.
  Before, one press jumped to Klasik or cycled to the next profile.
- A profile pick cross-fades the whole screen (View Transitions, 450 ms).
  Yeni <-> Klasik cross-fades across the page change. Reduced motion: a plain cut.
- The "Otomatik ekran ölçekleme" row (it only showed a toast) was removed to keep
  the page inside its card; the note under it says the same.

Related: [README](../README.md), [Klasik launcher](../../launcher/README.md)
