# K.OS UI sounds

Short sounds K.OS Home plays when you move around, choose, go back, and so on.
Used by K.OS Home (Klasik and Yeni) and the Quick Menu.

- `ui-source/` the original files, never changed (sent by the owner, 29 Nov 2026)
- `make_ui_sounds.py` tests and cleans them, and writes `launcher/audio/ui/*.ogg`
- `launcher/js/uisound.js` plays them (the "Arayüz sesleri" switch turns them off)

To change a sound: replace its file in `ui-source/` (same name, .wav), run
`python3 art/sounds/make_ui_sounds.py` from the repo root, and commit both folders.

## Where each sound plays

| Sound | Plays when |
| --- | --- |
| move | moving between items (D-pad or stick), volume steps in the Quick Menu |
| tab | LB / RB between sections (Ana Ekran, Oyunlar...), Quick Menu bar left/right |
| select | choosing something (A), opening an app, "Oyuna dön" |
| back | B (going back, closing a window) |
| toggle-on / toggle-off | a switch in Ayarlar turned on / off |
| launch | a game starts (the launch screen opens) |
| menu-open / menu-close | the Quick Menu opens / closes |
| notify | something changed by itself: controller connected or lost, internet back or lost |
| error | something did not work, or is not allowed (for example "could not open") |

## Test (29 Nov 2026)

Every file was checked for: silence, clipping, cut-off endings, delay before
the sound starts, rumble below 30 Hz, a channel wired backwards (sounds thin
on TV speakers), and loudness compared with the others.

Passed (11), with the standard clean-up: start trimmed, rumble below 30 Hz
removed, 20 ms fade at the end, all set to matching loudness.

- Toggle Switch ON: the right channel was wired backwards (5 dB quieter and
  thin on a mono TV speaker). Fixed by flipping that channel.
- Top Tab Switch: about 40 dB too quiet but clean underneath. Turned up.

Not used (2):

- Bump Boundary Limit: the file is completely silent.
- add-synthesized-futuristic-ps5-style-ui: cut off at exactly 1.000 s while
  still sounding (it would click), and there is no clear place for it.
  Send a full-length version with a name that says where it goes if it is wanted.
