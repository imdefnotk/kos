# K.OS (Konsol OS)

A console-style OS image built on Bazzite (Universal Blue image template). It boots into
K.OS Home, a full-screen console UI (no desktop, no taskbar), with games, TV-size web apps
and one-click switching to Windows 11. The repo map is in [README.md](README.md); read it
before touching an unfamiliar folder.

## Current focus

- **Investor build, not release.** Rank work by how good the demo feels (polish, speed,
  nothing broken on screen). First power-on setup is deferred.
- Work happens in numbered **rounds** (latest: 29b). Each round = one commit
  `Round N: <what changed>` plus a note in `launcher-v2/notes/` (Obsidian style, added to
  `notes/INDEX.md` and the list in `launcher-v2/README.md`).
- Session context lives in `.ai-context/handoff.md` (overwritten each session; older ones are
  in its git history). Read it at the start of a session.

## How it fits together

| Piece | Where | Notes |
| --- | --- | --- |
| Image recipe | `Containerfile`, `build_files/build.sh` | Built only in GitHub Actions (`.github/workflows/build.yml`, daily + every push to `main`). Never run on this PC. |
| Files copied into the image | `system_files/` (path = path in image) | `kos-*` programs in `usr/bin`, `usr/libexec`. |
| Session start | `kos-start-session` > `kos-shell` > `kos-home` | KWin with only K.OS Home; Steam in the background. |
| Shell | `shell/` (Electron 45, version + SHA-256 pinned in `build.sh`) | Shows Home full screen; opens Klasik if Yeni does not call `window.kos.homeReady()` within 10 s. |
| Helper | `launcher/kos-home-helper.py` | Python stdlib HTTP server on `127.0.0.1:47800`. Serves the UI, reads Steam/Heroic, launches games, power, Wi-Fi (nmcli), Bluetooth (bluetoothctl). |
| Home "Yeni" (default UI) | `launcher-v2/` (React 19, Vite, Tailwind 4, TS) | Built in the Containerfile `ui` stage, served at `/yeni/`. Live data `src/live.ts`, actions `src/actions.ts` (every POST sends `X-KOS: 1`), texts `src/strings.ts`. |
| Home "Klasik" (backup UI) | `launcher/` (plain HTML/CSS/JS) | Also the Quick Menu fallback. |
| Window rules | `kwin/kos-console/main.js` | Copied into the image by the Containerfile. |
| Controller layer | `system_files/usr/libexec/kos-input` | Root service: Xbox tap = Quick Menu, hold = Home. |
| Art | `art/` (boot video, mascot, tile art scripts) | See `art/boot/README.md`, `art/operator/README.md`. |
| Windows side | `windows/` | PowerShell setup for the Windows 11 dual boot. |

## Commands (dev machine is Windows 11)

```sh
npm --prefix launcher-v2 install
npm --prefix launcher-v2 run dev     # http://127.0.0.1:8443/yeni/ (also .claude/launch.json "yeni")
npm --prefix launcher-v2 run build   # tsc --noEmit + vite build
npm --prefix launcher-v2 test        # node --test, launcher-v2/tests/*.test.mjs
py -3 launcher/tests/test_news.py    # helper tests: plain scripts, run each file in launcher/tests/
py -3 launcher/kos-home-helper.py    # helper locally (Steam on Windows), the dev server talks to it
```

- Python is `py -3`; there is no `python3` here. Write longer edit scripts to the scratchpad
  and run them, bash heredocs have broken before.
- Nothing Linux-side (KWin, polkit, gamescope, nmcli, kos-input) can be tested on this PC.
  Say clearly what is untested on console hardware.

## Rules

- **Ask before commit or push.** `main` rebuilds the images on push.
- **No em or en dashes** in scripts, configs, guides or notes. Plain short sentences.
- UI text is **Turkish** (Oyunlar, Ayarlar, Oyuna dön...). Keep new strings in `src/strings.ts`.
- **TV-size text**: about 15 to 20 px minimum at 1080p. The K. dot is always the logo red `#E5322D`.
- **Brand rule**: own symbols, no store logos in Git. Real app logos and hero pictures for
  investor demos live only in `D:\KOS-demo-art` / `launcher/demo-art/` (gitignored, never commit).
- **No IP address on screen** (privacy).
- Smallest change that does the job (ponytail lite): build what was asked, name the smaller
  option in one line.
- Git on Windows drops the exec bit; `build.sh` does `chmod 0755 /usr/bin/kos-* /usr/libexec/kos-*`.
  A new program outside those names needs its own chmod there.
- New polkit or udev rules: move them into `/usr/share` in `build.sh` like the existing ones.
- Sounds are pre-rendered files (owner wants no runtime synthesis).

## Security state (scan 2026-12-03, nothing fixed yet)

Report: `CLAUDE-SECURITY-20261203-115443/CLAUDE-SECURITY-RESULTS.md` (gitignored, keep it).
12 findings, 6 MEDIUM, 6 LOW. The repo is public: finding details, file and line references
and fix plans stay in that report, never in Git (commits, notes, handoffs). Read it before
changing the helper, the shell, `kos-input`, KWin rules or polkit rules. One finding needs an
owner decision (see the report). Do not loosen the helper's checks (new POST routes, wider
allowlists) without saying so.

## Project skills

`kos-console-experience`, `kos-image-pipeline`, `kos-boot-sequence`,
`kos-dual-boot-and-hardware`, `kos-mascot-art` cover their areas in depth; load the matching one.
