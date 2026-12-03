# Round 29: real app logos for the investor build

The investor build shows the companies' own logos (and pictures, when added)
on the app tiles. Release build: delete the folder, then remove this feature.

- **Where the files live:** `D:\KOS-demo-art` on Windows only. Never in the
  repo or the K.OS image (the repo is public). `SOURCES.txt` there says where
  each file came from.
- **How they reach the console:** `/usr/libexec/kos-demo-art` (started by
  `kos-shell`) opens the Windows drive read-only, like `kos-diag`, and copies
  the pictures to `~/.local/share/kos/demo-art`. When no Windows drive has the
  folder any more, the copy is deleted.
- **Names:** `<app>-logo|icon|hero.png|jpg|webp|svg`, app = netflix, hbomax,
  youtube, spotify, steam, heroic, browser, windows.
- **Helper:** `/api/demo-art` lists them, `/demo-art/<name>` serves them
  (`KOS_DEMO_ART` points elsewhere for the Windows preview).
- **Yeni:** `src/demo.ts`. `AppMark` shows the logo (store) or the icon
  (dock, Quick Menu). A `-hero` picture fills the Home background when that
  app is chosen. HBO Max's black logo is shown white on the dark tiles.

**Hero pictures (29b).** Picked from each company's own site, listed in
`D:\KOS-demo-art\SOURCES.txt`: Netflix and HBO Max home page poster walls,
Spotify Wrapped 2026, the Steam About illustration, Heroic's share image,
YouTube Premium's background (a plain gradient: YouTube offers no key art).
