## K.OS (kos repo, main @ d217bd0): session handoff (rounds 21 to 27, 2026-12-03)

**Decisions:**
- Keyboard over web apps via KWin keepBelow on the app (focused fullscreen outranks keepAbove): Round 21. "Oyuna dön" goes to the last app (KWin `lastApp`). Konsole keeps focus over Home.
- Spotify and Netflix are TV-size Chrome web apps (`kos-webapp` zoom = screen height / 720): no legal native Spotify for this use. Brand rule holds: own symbols, no store logos.
- Açık uygulamalar = Xbox + X in the Quick Menu window (round 22). Top tabs are TV-style: the focused tab is the page.
- Yeni music `kos-yeni-ambient.ogg`, rendered offline by `art/make_yeni_ambient.py` (numpy + ffmpeg, seamless circle render, -24 LUFS): the owner wanted no runtime synthesis or noise.
- Round 24 polkit rule `49-kos-console.rules`: no password for drive mounts (kos-diag) or NetworkManager. Owner chose "only K.OS tasks"; sudo and pkexec still ask.
- Quick Menu "Klavye" switches the console layout (TR / US) through kxkbrc and `reloadConfig`; the OSK follows `kos.keyboardLayout`.
- No IP address anywhere on screen (privacy, round 25). Heroic is a Flatpak via `kos-flatpak-setup`; its games join the K.OS list with ids >= 3,000,000,000 (round 26).
- Haberler tab (round 27): Steam specials (cc=tr, prices in USD), Epic free games, ISteamNews (feed_type 1) for the last 8 played games. Cached 30 min, saved to `~/.local/state/kos/news.json`. Open is allowlisted to Steam and Epic hosts only.

**Rejected alternatives:**
- Passwordless sudo / everything: owner declined; only K.OS tasks.
- A real Spotify app / own clients: use the official web apps instead.

**Open / blocked (untested on console hardware):**
- KWin layering, the kxkbrc live reload, the polkit rule, and nmcli/bluetoothctl disconnect/forget.
- Heroic launch URL `heroic://launch?appName=&runner=` with `--no-gui` (unofficial format). Heroic games are not seen as "running" (no Oyuna dön); no playtime or controller info.
- Haberler: does `steam://store/<id>` open in Big Picture or in the hidden desktop window? Dev-proxy POSTs return 403 (origin check), so open was tested by unit test only.
- Spotify tile art not rendered (Pillow missing). Older leftovers are in the notes (4:3 overlap, accent contrast).

**Conventions noted:**
- Talks Turkish, short "caveman" replies; ponytail (smallest change); no em/en dashes in scripts, configs or guides; Obsidian notes in `launcher-v2/notes/` per round; ask before commit/push.
- Python is `py`; write edit scripts to a scratchpad file (bash heredocs broke). Tests: `npm test` in launcher-v2 plus `launcher/tests/*.py`.
