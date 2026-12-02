---
title: Wi-Fi and Bluetooth details, keyboard layout switch, fewer passwords (round 24)
date: 2026-12-03
tags: [settings, bluetooth, wifi, quick-menu, keyboard, polkit]
---

# Wi-Fi and Bluetooth details, keyboard layout switch, fewer passwords (round 24)

Follows [2026-12-03-open-apps-tabs-copy](2026-12-03-open-apps-tabs-copy.md).

## Ayarlar > İnternet ve Bluetooth

- Under the network name: the signal ("Sinyal %72", or "Kablolu ağ");
  `live.ts` builds the line (`netDetail`). The IP address was shown too and
  was taken out in round 25 (screenshots and streams would show it).
- Wi-Fi list: A on the current or a saved network opens its own view:
  Bağlantıyı kes (`nmcli connection down`) or Bağlan, and Unut
  (`nmcli connection delete`, the password goes too). New networks connect
  straight away, as before. B goes back to the list.
- Bluetooth list: a connected device shows its battery ("Bağlı, pil %80",
  from `bluetoothctl info`). A on a paired device opens its view: Bağlantıyı
  kes (`bluetoothctl disconnect`) or Bağlan, and Unut (`bluetoothctl remove`).
  New devices pair straight away. B goes back to the list.
- A disconnected controller comes back by pressing its Xbox / PS button (it
  stays paired and trusted). A forgotten one must be paired again.
- Helper endpoints: POST `/api/wifi/disconnect`, `/api/wifi/forget`,
  `/api/bluetooth/disconnect`, `/api/bluetooth/forget` (`connect.tsx`,
  `Choices` view).

## Quick Menu > Klavye

- New control between Kumanda and İnternet: Türkçe Q or English (US) for the
  whole console. The helper writes KDE's `kxkbrc` (`LayoutList`, `Use=true`)
  and sends `org.kde.keyboard.reloadConfig` so KWin takes it at once;
  `kos-start-session` reads the same file at the next start.
- The on-screen keyboard (`osk.tsx`) uses the chosen layout each time it opens
  (saved as `kos.keyboardLayout`), so its keys match what the console types.
  Labels still follow the system language.

## Passwords

- New polkit rule `49-kos-console.rules` (moved to
  `/usr/share/polkit-1/rules.d` by `build.sh`): for the console user (local,
  active, wheel), mounting drives (kos-diag, Tanı raporu) and every
  NetworkManager action need no password.
- Admin commands (sudo, pkexec of other programs) still ask, on purpose.

## To check on the console

- kos-diag in Konsole: no password prompt, the report reaches the Windows
  drive.
- Wi-Fi: Bağlantıyı kes, then Bağlan again; Unut asks the password next time.
- Bluetooth: Bağlantıyı kes on the controller, press the Xbox button, it comes
  back. Battery % shows next to it.
- Klavye: switch to English (US), type in Konsole or a web app (`@` on Shift+2),
  then back to Türkçe Q (`ş ğ ı` work). If KWin does not take it at once, it
  will after a restart; then the reloadConfig signal needs another look.
