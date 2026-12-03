# Round 28: gamescope fixes, Spotify app, layout fixes

Owner test on 3 Dec (photos): controller dead and choppy animations in the
gamescope test session, Spotify web player looks bad, Haberler deals did not
open Big Picture, Mağaza and Ayarlar > Ses cut off. The end product runs in
gamescope on AMD.

## gamescope

- **Focus.** Under gamescope K.OS Home rarely has the keyboard focus. Yeni read
  that as "behind a game": every animation paused (`.is-away`), the launch
  screen ended, the music went down. Now the shell tells the page where it
  stands (`kos-front`, gamescope only) and `src/front.ts` uses that instead of
  the window focus. `App.tsx` (away state) and `sound.ts` (music) read it.
- **Controller.** The shell gave the controller to the game until the focus
  helper answered "home". If the helper was slow or gone, the controller went
  nowhere. Unknown now counts as Home (gamescope shows Home by default).
- **Refresh rate.** gamescope took the screen's default mode, often 60 Hz on a
  240 Hz monitor. `kos-single-display` (normal K.OS) now saves the refresh rate
  and size as lines 2 and 3 of `~/.local/state/kos/main-display`;
  `kos-start-session` passes them to gamescope as `-W -H -r`. The first
  gamescope start after a normal K.OS start gets them.

Not proven on the console: no gamescope log of the failure was available
(`D:\KOS-diag` is from 2 Dec). Run `kos-diag` inside the gamescope session if
the controller still fails.

## Spotify

The real app (Flatpak `com.spotify.Client`, installed by `kos-flatpak-setup`),
opened by `/usr/libexec/kos-spotify`: TV size (`--force-device-scale-factor`,
screen height / 720), the controller as a pointer (`kos-remote`), and the open
app mark for the Quick Menu. Without the Flatpak it opens the web player.

## Smaller fixes

- `kos-webapp` passed `--parent $` instead of `--parent $$` since round 18, so
  `kos-remote` (controller as pointer in Netflix, HBO Max, YouTube) never
  started. Fixed. TV apps also hide the page scrollbar.
- Haberler: a Steam deal opens Big Picture first, then its store page.
- Mağaza: 4 apps a row (7 apps made a third row under the hint bar).
- Ayarlar panels scroll to the chosen row instead of spilling out
  (`navigation.ts`, `focusOn`). "Açık" labels at the sofa text size.
- Hint bar: "K.OS hazır. K.OS" (tiny, says nothing) is gone; only the offline
  note shows, at readable size.

## Round 28b: keyboard on its own, leaving with a keyboard

- **K.OS keyboard on a text field.** `/usr/libexec/kos-text-watch` (started by
  `kos-shell`) listens to the accessibility bus (AT-SPI). When an editable
  field in Chrome or Spotify gets the focus, it sends `keyboard-show` to the
  shell, which shows the K.OS keyboard only if a web app is in front (never a
  game, never toggled off). Chrome and Spotify start with
  `--force-renderer-accessibility` and `ACCESSIBILITY_ENABLED=1`. A Chrome
  extension was not used: branded Chrome ignores `--load-extension` since 137.
- **Leaving with a keyboard.** `kos-input` now listens to real keyboards
  (never grabs them). Escape held 1 second sends `esc-hold`; the shell goes to
  K.OS Home if a web app is in front. The app keeps running (close it from the
  Quick Menu). Opening a web app says how to leave: hold B or Esc.

Not tested on the console. If the keyboard does not come up, look for
"kos-text:" lines in `~/.local/state/kos/session.log`.

- **Leaving with a mouse (28c).** Holding the right mouse button for 1 second
  does the same as holding Escape (`kos-input` listens to mice too). B on the
  controller while the K.OS keyboard is open closes only the keyboard; the
  app stays, and the focused field does not bring it back.
