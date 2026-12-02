# K.OS handoff (2026-12-03)

Repo: kos (main, last push 02f9624). Owner talks Turkish, wants short simple replies ("caveman"), ponytail (smallest change), Obsidian-style notes in `launcher-v2/notes/`, no em/en dashes, asks before commit/push.

## Shipped this session (rounds 16 to 20)
- **16** Ayarlar > Ekran: Arayüz and Renk profili are side-by-side choices; profile change cross-fades (View Transitions). Klasik `.stage` centered in CSS (a JS syntax error once left a 1440p screen a quarter off); `tests/klasik.test.mjs` parses all Klasik scripts.
- **17** Profile dropdown (Profil / Ayarlar), Profil dialog: name (max 20) + 22 avatars in `public/avatars` (`AVATAR_COUNT` must match). Saved in localStorage `kos.yeni.user`.
- **18** One K.OS keyboard `src/osk.tsx`, Steam-like, Türkçe Q (US QWERTY when system language is English). Text mode in Home; keys mode in the Quick Menu window over web apps (Xbox + Y or "Klavye"), sends KEY_* codes via shell -> kos-input, window never takes focus. Steam and games keep Steam's keyboard (owner decision). Only Yeni Quick Menu has it.
  - YouTube app: `kos-webapp tv` (youtube.com/tv, smart-TV user agent), `kos-remote --tv`. Tile art uses a TV symbol (not a play button: brand rule).
  - Xbox Bulut Oyun removed for now; `RETIRED = {"xcloud"}` in kos-steam-shortcuts brings it back.
  - Web apps from Steam tiles are tracked: kos-webapp writes `$XDG_RUNTIME_DIR/kos-webapps/<id>`; non-Steam tile ids are >= 2^31.
  - Anti-slop: all CSS backdrop-filter removed, glass ~94% solid.
- **18b** Offline = nmcli "none"/"limited" only (`isOnline`, tested); A within 300 ms of a screen change ignored; Steam names clipped to 20.
- **19** K. logo dot breathes (4 s, transform+opacity; deliberate exception to the motion skill's no-loop rule: the dot is the power light).
- **20** Home text floor ~15 to 20 px at 1080p; keyboard cursor uses the shared accent frame.

## Rejected / decided
- Steam on-screen keyboard theming (osk/ prototype, CSS Loader) deleted: Steam keeps its own keyboard.
- Not building our own YouTube client (API/ToS); use YouTube's TV site.
- Glass/blur removed rather than bordered.

## Verified
Layout checked at 1920x1080, 2560x1440, 3840x2160, 1920x1200, 1280x800, 2560x1080, 3440x1440: no overflow or overlap. 4:3 (1024x768) has an overlap ("Son kare" vs hint bar), not fixed.

## Open / not tested on hardware
- KWin keeping focus on Chrome under the keyboard window; `flatpak run` forwarding SIGTERM.
- YouTube TV page with that user agent.
- Text size setting (none exists); profile data in localStorage can be lost on sudden power cut.
- Audit leftovers: no test for kos-steam-shortcuts VDF writer; 8 unused strings + `setVolumeOnce`; 45 selectors defined in both index.css and yeni.css; Tailwind imported but unused; 66 font sizes / 105 hex colors (no type scale); Kırmızı/Mavi accent ink contrast 3.6 / 4.1 (<4.5); borders 1.25:1.
- Klasik UI not audited; full English UI needs strings in one place.
