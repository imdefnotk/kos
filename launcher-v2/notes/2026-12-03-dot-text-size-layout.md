---
title: Breathing dot, TV text size, layout check (rounds 19 to 20)
date: 2026-12-03
tags: [yeni, motion, typography, layout]
---

# Breathing dot, TV text size, layout check (rounds 19 to 20)

- Round 19: the K. dot breathes (4 s, transform and opacity, halo follows).
  Rests behind a game and with reduced motion. A deliberate loop: the dot is
  the power light.
- Round 20: Home text raised to about 15 to 20 px at 1080p (profile button,
  LB / RB, dock label, hint bar, pad badges). The keyboard cursor now uses the
  same accent frame, glow and lift as the rest of K.OS.
- Layout check: 16:9 (1080p, 1440p, 4K), 16:10 (1920x1200, 1280x800) and
  21:9 (2560x1080, 3440x1440) show no overflow or overlap on Home, Oyunlar,
  Mağaza, Ayarlar, Profil and the keyboard. 4:3 overlaps "Son kare" with the
  hint bar (not fixed).
- Still open from the styling review: no type scale (66 sizes), 105 hex colors
  outside tokens, accent ink contrast 3.6:1 (Kırmızı) and 4.1:1 (Mavi), faint
  borders, Tailwind imported but unused.

Related: [Keyboard and YouTube](2026-12-02-keyboard-and-youtube.md), [README](../README.md)
