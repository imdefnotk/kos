// K.OS Home shell: the small set of things pages may ask the shell to do.
//   introDone()           the startup video is finished (intro screen)
//   homeReady()           K.OS Home (Yeni) has drawn its first screen; without it
//                         the shell falls back to Klasik after 10 s
//   menu(action, arg)     Quick Menu: close, resume, home, keys (for example 'KEY_LEFTSHIFT+KEY_TAB'),
//                         keyboard (show the K.OS keyboard over the web app),
//                         type (keyboard mode: press 'KEY_LEFTSHIFT+KEY_A' in the app)
//   onMenu(callback)      Quick Menu: called with 'show', 'keyboard' (keyboard only), 'apps' (open apps only) or 'hide'
//   onPad(callback)       controller from kos-input: called with (button, down),
//                         button is A B X Y LB RB LT RT VIEW MENU LS RS UP DOWN LEFT RIGHT,
//                         or with (null, false) when every button must count as up
//   onOpen(callback)      the shell asks K.OS Home to open something: 'windows'
//                         (power menu with "Windows'a Geç" chosen, from the Steam tile)
//   onFront(callback)     gamescope only: called with true / false when K.OS Home
//                         comes to the front or goes behind a game or app
//   onPadLink(callback)   called with (linked, controllers): linked = kos-input
//                         sends the controller, so the page must not read it itself
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kos', {
  blur: process.env.KOS_BLUR === '1', // the window manager blurs behind the Quick Menu (round 14)
  introDone: () => ipcRenderer.send('kos-intro-done'),
  homeReady: () => ipcRenderer.send('kos-home-ready'),
  menu: (action, arg) => ipcRenderer.send('kos-menu', String(action), arg === undefined ? '' : String(arg)),
  onMenu: (cb) => {
    ipcRenderer.on('kos-menu-show', () => cb('show'));
    ipcRenderer.on('kos-menu-hide', () => cb('hide'));
    ipcRenderer.on('kos-menu-keyboard', () => cb('keyboard'));
    ipcRenderer.on('kos-menu-apps', () => cb('apps'));
  },
  onPad: (cb) => {
    ipcRenderer.on('kos-pad', (e, name, down) => cb(String(name), !!down));
    ipcRenderer.on('kos-pad-reset', () => cb(null, false));
  },
  onOpen: (cb) => {
    ipcRenderer.on('kos-open', (e, what) => cb(String(what)));
  },
  onFront: (cb) => {
    ipcRenderer.on('kos-front', (e, front) => cb(!!front));
  },
  onPadLink: (cb) => {
    ipcRenderer.on('kos-pad-link', (e, linked, pads) => cb(!!linked, Number(pads) || 0));
    ipcRenderer.send('kos-pad-hello');
  },
});
