// K.OS Home shell.
//
// K.OS Home is not a browser window. This small program (built on Electron,
// the same Chromium engine that Steam's own interface uses) shows the K.OS
// Home screens full screen with no browser parts at all: no address bar, no
// tabs, no browser pop-ups, no browser name. It cannot be closed or zoomed
// from the keyboard. In the K.OS session it is the whole interface.
//
// Started by /usr/bin/kos-home. Options (after the app folder):
//   --kos-url=<address>   K.OS Home address (default http://127.0.0.1:47800/)
//   --kos-intro           play the K.OS startup video first (first start after power on)
// Developer: start with the environment variable KOS_DEV=1 to allow F12
// (developer tools), F5 (reload) and Ctrl+Q (quit).
//
// Quick Menu (PS5 style): a second, see-through window that sits on top of the
// game or app in front. The game keeps running behind it. The controller layer
// (/usr/libexec/kos-input) talks to this program over a small socket in
// $XDG_RUNTIME_DIR/kos-home.sock, one command per line:
//   from kos-input:  menu  (Xbox button tap: open or close the Quick Menu)
//                    home  (Xbox button hold: K.OS Home)
//                    keyboard (Xbox button + Y: the K.OS keyboard, only over a
//                    web app; Steam and games keep Steam's own keyboard)
//                    close (close the Quick Menu)
//                    esc-hold (Escape or the right mouse button held 1 s: K.OS Home, only
//                    over a web app)
//   from kos-text-watch: keyboard-show (a text field got focus in a web app:
//                    the K.OS keyboard, never toggled off)
//   from kos-boot-windows (Steam tile under gamescope):
//                    windows (K.OS Home in front, power menu on "Windows'a Geç")
//                    pad <BUTTON> <1|0> (a controller button down or up, sent
//                    only while K.OS Home or the Quick Menu is in front)
//                    pads <count> (number of connected controllers)
//   to kos-input:    ui-on / ui-off (K.OS Home or the Quick Menu is in front or
//                    not: while on, the controller drives K.OS and the game gets
//                    nothing)
//                    menu-open / menu-closed
//                    key <KEY_A+KEY_B> (press keys in the app in front, for
//                    example Shift+Tab for the Steam overlay)
// K.OS Home and the Quick Menu never read the controller themselves (the
// Chromium Gamepad API lost it around game launches). This program passes each
// "pad" press to whichever of the two is in front.
'use strict';

const { app, BrowserWindow, Menu, ipcMain, screen } = require('electron');
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

function argValue(name, fallback) {
  const prefix = '--' + name + '=';
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const HOME_URL = argValue('kos-url', 'http://127.0.0.1:47800/');
const INTRO_VIDEO = '/usr/share/kos/boot/kos-startup.webm';
const INTRO_VIDEO_LIGHT = '/usr/share/kos/boot/kos-startup-1440.webm';
const WANT_INTRO = process.argv.includes('--kos-intro') && fs.existsSync(INTRO_VIDEO);
const DEV = process.env.KOS_DEV === '1';
// gamescope test session (see /usr/libexec/kos-gamescope-focus): no KWin there.
// gamescope shows one window at a time and draws the Quick Menu as an overlay
// on top of the game, so the game never loses focus.
const GAMESCOPE = process.env.KOS_GAMESCOPE === '1';
// Round 14 test switch (kos-home, ~/.config/kos-home-x11): X11 windows, so KWin
// blurs what is behind the Quick Menu
const BLUR = process.env.KOS_BLUR === '1' && !GAMESCOPE;
const FOCUS_SOCKET = path.join(process.env.XDG_RUNTIME_DIR || '/tmp', 'kos-focus.sock');
const INTRO_MAX_MS = 22000; // never wait longer than this for the intro (10 s video + up to 6 s wait + one restart under gamescope)

// Sound may start without a button press (home music, intro video)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Own settings folder (~/.config/kos-home), separate from any browser
app.setName('K.OS Home');
app.setPath('userData', path.join(app.getPath('appData'), 'kos-home'));

const MENU_TITLE = 'K.OS Hızlı Menü';
const SOCKET = path.join(process.env.XDG_RUNTIME_DIR || '/tmp', 'kos-home.sock');

let win = null;
let menuWin = null;
let menuOpen = false;
// Round 18: the Quick Menu window shows only the K.OS keyboard. It never takes
// the keyboard focus then: the app keeps it, so the keys we send reach the app.
let keyboardMode = false;
let menuShownAt = 0;
let menuReady = false;
const linkClients = new Set();
let padCount = 0;        // controllers connected, as told by kos-input
let uiOn = false;        // last ui-on / ui-off sent to kos-input
let uiOffTimer = null;
let menuOverHome = false; // the Quick Menu was opened over K.OS Home (not over a game or app)
let homeLoadedAt = 0;     // when K.OS Home first appeared (Date.now())
let steamMenuAt = 0;      // when Steam's own menu was last opened (Xbox + Menu)
let quitting = false;
let introDone = !WANT_INTRO;
let helperUp = false;
let homeLoaded = false;
let showingWaiting = false;

function quitNow() {
  quitting = true;
  stopScreenWatch();
  try { fs.unlinkSync(SOCKET); } catch (e) { /* already gone */ }
  app.exit(0);
}

// kos-home --quit and the session end send SIGTERM. Electron's Chromium part
// handles SIGTERM itself (the handlers below usually never run): it asks every
// window to close, which K.OS Home refuses unless "quitting" is set. Without
// before-quit the first SIGTERM did nothing and only a second one closed K.OS
// Home ("Masaüstüne geç" had to be chosen twice).
app.on('before-quit', () => { quitting = true; });
process.on('SIGTERM', quitNow);
process.on('SIGINT', quitNow);

if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}

app.on('second-instance', () => {
  // Someone started K.OS Home again: bring the existing one to the front
  if (win) {
    win.show();
    win.focus();
  }
});

function isAllowedUrl(url) {
  const shellFiles = 'file://' + __dirname + '/';
  return url.startsWith(HOME_URL) || url.startsWith(shellFiles);
}

function isBlockedKey(input) {
  if (DEV || input.type !== 'keyDown') {
    return false;
  }
  const key = (input.key || '').toLowerCase();
  // Reload, full screen toggle, developer tools
  if (['f5', 'f11', 'f12', 'browserback', 'browserforward', 'browserrefresh'].includes(key)) {
    return true;
  }
  if (input.alt && (key === 'f4' || key === 'arrowleft' || key === 'arrowright')) {
    return true;
  }
  if (input.control || input.meta) {
    // Ctrl+R reload, Ctrl+W close, Ctrl+Q quit, Ctrl+N new window, Ctrl+P print,
    // Ctrl+S save, Ctrl+O open, Ctrl+plus/minus/0 zoom, Ctrl+Shift+I/J/C dev tools
    return ['r', 'w', 'q', 'n', 'p', 's', 'o', 'u', '+', '-', '=', '0', 'i', 'j', 'c'].includes(key);
  }
  return false;
}

function pingHelper() {
  return new Promise((resolve) => {
    const req = http.get(HOME_URL + 'api/ping', { timeout: 1000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve(res.statusCode === 200 && body.includes('"kos-home"')));
    });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
  });
}

function showWaiting() {
  if (win && !showingWaiting && !homeLoaded) {
    showingWaiting = true;
    win.loadFile(path.join(__dirname, 'waiting.html'));
  }
}

function loadHome() {
  if (!win) {
    return;
  }
  homeLoaded = true;
  if (!homeLoadedAt) { homeLoadedAt = Date.now(); }
  showingWaiting = false;
  // After Yeni failed once this session, crash recovery goes straight to Klasik
  win.loadURL(yeniFailed ? HOME_URL + '?klasik=1' : HOME_URL);
}

/* K.OS Home themes (Ayarlar > Ekran > Arayüz). The helper sends "/" to /yeni/
   when Yeni is chosen. Yeni must call window.kos.homeReady() once it has drawn;
   without that within YENI_READY_MS, or if its page crashes, K.OS Home falls
   back to Klasik (HOME_URL?klasik=1) so the console is never left on a blank screen. */
const YENI_READY_MS = 10000;
let yeniFailed = false;
let menuYeniFailed = false; // the Yeni Quick Menu crashed or failed to load: Klasik's for this session
let yeniTimer = null;

function isYeniUrl(url) {
  return String(url || '').startsWith(HOME_URL + 'yeni/');
}

function yeniFallback(why) {
  clearTimeout(yeniTimer);
  yeniTimer = null;
  yeniFailed = true;
  console.log('K.OS theme: Yeni failed (' + why + '), Klasik');
  if (alive(win)) { win.loadURL(HOME_URL + '?klasik=1&yeni=hata'); }
}

// The Quick Menu window loads once at start; when K.OS Home changes look
// (Klasik <-> Yeni), load the Quick Menu again so it matches.
function syncMenuLook(homeUrl) {
  if (!alive(menuWin) || menuOpen) { return; }
  const wantYeni = isYeniUrl(homeUrl) && !menuYeniFailed;
  if (isYeniUrl(menuWin.webContents.getURL()) !== wantYeni) {
    menuReady = false;
    menuWin.loadURL(HOME_URL + 'menu.html' + (wantYeni ? '' : '?klasik=1'));
  }
}

function watchYeni(url) {
  syncMenuLook(url);
  clearTimeout(yeniTimer);
  yeniTimer = null;
  if (!isYeniUrl(url)) { return; }
  yeniTimer = setTimeout(() => yeniFallback('no ready signal in ' + YENI_READY_MS / 1000 + ' s'), YENI_READY_MS);
}

function maybeLoadHome() {
  if (homeLoaded || !introDone) {
    return;
  }
  if (helperUp) {
    loadHome();
  } else {
    showWaiting();
  }
}

async function watchHelper() {
  // Waits for the K.OS Home helper (started by kos-home) to answer
  for (;;) {
    if (await pingHelper()) {
      helperUp = true;
      maybeLoadHome();
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

// Screen events (round 10, two-monitor fix). gamescope drives only the main
// screen; the second monitor then goes to sleep and can briefly disconnect,
// and gamescope may blank the main screen while it checks the screens again.
// The kernel reports every such change as a "drm" event. They are written to
// the log ("K.OS intro: screen event") and passed to the intro page, which
// waits until the screens are calm before the video starts.
let screenWatch = null;
let lastScreenEventAt = 0;
let screenEventCount = 0;
function screenConnectors() {
  // For the log: every screen connector the graphics card has, and its state
  try {
    return fs.readdirSync('/sys/class/drm').filter((n) => /^card\d+-/.test(n)).map((n) => {
      const read = (f) => { try { return fs.readFileSync(path.join('/sys/class/drm', n, f), 'utf8').trim(); } catch (e) { return '?'; } };
      return n.replace(/^card\d+-/, '') + ' ' + read('status') + '/' + read('enabled');
    }).join(', ');
  } catch (e) {
    return '(unknown)';
  }
}
function startScreenWatch() {
  if (!GAMESCOPE || introDone || screenWatch) { return; }
  console.log('K.OS intro: screens at start: ' + screenConnectors());
  try {
    screenWatch = spawn('udevadm', ['monitor', '--kernel', '--subsystem-match=drm'], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    console.log('K.OS intro: cannot watch screen events (' + e.message + ')');
    return;
  }
  screenWatch.on('error', (e) => { console.log('K.OS intro: cannot watch screen events (' + e.message + ')'); screenWatch = null; });
  let rest = '';
  screenWatch.stdout.on('data', (chunk) => {
    rest += chunk.toString();
    const lines = rest.split('\n');
    rest = lines.pop();
    for (const line of lines) {
      if (!/^KERNEL\[/.test(line)) { continue; }
      lastScreenEventAt = Date.now();
      screenEventCount++;
      console.log('K.OS intro: screen event #' + screenEventCount + ': ' + line.replace(/\s+/g, ' ').trim() + ' | screens now: ' + screenConnectors());
      if (win && !win.isDestroyed() && !introDone) {
        win.webContents.executeJavaScript('window.kosScreenEvent && window.kosScreenEvent(0)').catch(() => {});
      }
    }
  });
}
function stopScreenWatch() {
  if (screenWatch) {
    try { screenWatch.kill(); } catch (e) { /* already gone */ }
    screenWatch = null;
    console.log('K.OS intro: screen events during the intro: ' + screenEventCount);
  }
}

function finishIntro() {
  if (!introDone) {
    introDone = true;
    stopScreenWatch();
    maybeLoadHome();
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);
  // gamescope: the window must already have the screen's size (gamescope
  // scales a smaller window up, which looks blurry)
  const area = screen.getPrimaryDisplay().bounds;
  win = new BrowserWindow({
    title: 'K.OS Home',
    show: false,
    ...(GAMESCOPE ? { x: area.x, y: area.y, width: area.width, height: area.height } : {}),
    fullscreen: true,
    kiosk: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#0A0A0C',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // The window title always stays "K.OS Home" (the K.OS window rules look for it)
  win.on('page-title-updated', (e) => e.preventDefault());
  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });
  // K.OS Home in front or not decides where the controller goes
  win.on('focus', updateUi);
  win.on('blur', updateUi);
  // Nothing may close K.OS Home except K.OS itself
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
    }
  });
  win.on('leave-full-screen', () => {
    if (!quitting) {
      win.setFullScreen(true);
    }
  });

  const wc = win.webContents;
  wc.setVisualZoomLevelLimits(1, 1).catch(() => {});
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e, url) => {
    if (!isAllowedUrl(url)) {
      e.preventDefault();
    }
  });
  wc.on('before-input-event', (e, input) => {
    if (DEV && input.type === 'keyDown') {
      const key = (input.key || '').toLowerCase();
      if (key === 'f12') { wc.toggleDevTools(); }
      if (key === 'f5') { wc.reload(); }
      if ((input.control || input.meta) && key === 'q') { quitNow(); }
      return;
    }
    if (isBlockedKey(input)) {
      e.preventDefault();
    }
  });
  wc.on('context-menu', (e) => e.preventDefault());
  wc.on('did-navigate', (e, url) => watchYeni(url));
  wc.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame && isYeniUrl(url) && code !== -3 && helperUp) {
      yeniFallback('load error ' + code);
      return;
    }
    if (isMainFrame && url.startsWith(HOME_URL) && code !== -3) {
      // The helper went away: show the waiting screen and wait for it again
      homeLoaded = false;
      helperUp = false;
      showWaiting();
      watchHelper();
    }
  });
  wc.on('render-process-gone', () => {
    // The page crashed: start it again (Klasik, if it was Yeni that crashed)
    if (isYeniUrl(wc.getURL())) {
      clearTimeout(yeniTimer);
      yeniFailed = true;
      console.log('K.OS theme: Yeni failed (page crashed), Klasik');
    }
    setTimeout(() => {
      if (homeLoaded) {
        loadHome();
      } else {
        showingWaiting = false;
        maybeLoadHome();
      }
    }, 1000);
  });

  if (!introDone) {
    // gamescope: wait until K.OS Home is really on screen and the monitor has
    // switched modes, or the first seconds play on a black screen (29 Nov test).
    // 1.5 s left a visible black gap; 0.5 s after K.OS Home is on screen.
    // Screens up to 2560x1440 get the lighter 1440p copy of the intro (29 Nov:
    // the 4K copy lost its first second under gamescope, likely too heavy to
    // decode in time). 4K screens keep the 4K original.
    const query = {};
    if (GAMESCOPE) { query.wait = '500'; }
    try {
      const d = screen.getPrimaryDisplay();
      const tall = Math.round(d.size.height * (d.scaleFactor || 1));
      if (tall <= 1440 && fs.existsSync(INTRO_VIDEO_LIGHT)) { query.video = 'light'; }
      console.log('K.OS intro: screen ' + Math.round(d.size.width * (d.scaleFactor || 1)) + 'x' + tall + ', ' + (query.video ? '1440p copy' : '4K original'));
    } catch (e) { /* the 4K original */ }
    win.webContents.on('console-message', (e, level, message) => {
      const m = String((e && e.message) || message || '');
      if (m.startsWith('K.OS intro:')) { console.log(m); }
    });
    // Screen events that came before the intro page was ready
    win.webContents.once('did-finish-load', () => {
      if (lastScreenEventAt && !introDone) {
        win.webContents.executeJavaScript('window.kosScreenEvent && window.kosScreenEvent(' + (Date.now() - lastScreenEventAt) + ')').catch(() => {});
      }
    });
    win.loadFile(path.join(__dirname, 'intro.html'), Object.keys(query).length ? { query } : undefined);
    setTimeout(finishIntro, INTRO_MAX_MS);
  } else {
    showWaiting();
  }
  watchHelper();
}

ipcMain.on('kos-home-ready', (e) => {
  if (alive(win) && e.sender === win.webContents && isYeniUrl(e.senderFrame && e.senderFrame.url)) {
    clearTimeout(yeniTimer);
    yeniTimer = null;
    console.log('K.OS theme: Yeni ready');
  }
});

ipcMain.on('kos-intro-done', (e) => {
  if (e.senderFrame && String(e.senderFrame.url).startsWith('file://')) {
    finishIntro();
  }
});

/* ---------- Quick Menu ---------- */

const FOCUS_COMMANDS = { 'KOS Show Home': 'home', 'KOS Resume Game': 'resume', 'KOS Toggle Home': 'toggle' };

function focusAction(cmd, fallback, finish) {
  // gamescope test session: the K.OS focus helper does the window actions
  const c = net.createConnection(FOCUS_SOCKET);
  let answered = false;
  const timer = setTimeout(() => { c.destroy(); if (!answered) { answered = true; fallback(); } }, 3000);
  c.setEncoding('utf8');
  c.on('connect', () => c.write(cmd + '\n'));
  c.on('data', () => { if (!answered) { answered = true; clearTimeout(timer); c.end(); finish(); } });
  c.on('error', () => { clearTimeout(timer); if (!answered) { answered = true; fallback(); } });
}

function kwinAction(name, done) {
  // K.OS window actions from the K.OS Console KWin script. "done" (optional)
  // runs once the window manager has carried out the action (or gave up).
  // In the gamescope test session the K.OS focus helper does them instead.
  const finish = () => { if (done) { const d = done; done = null; d(); } };
  if (FOCUS_COMMANDS[name] && fs.existsSync(FOCUS_SOCKET)) {
    focusAction(FOCUS_COMMANDS[name], () => kwinCall(name, finish), finish);
    return;
  }
  kwinCall(name, finish);
}

function kwinCall(name, finish) {
  const args = ['call', '--session', '--dest', 'org.kde.kglobalaccel', '--object-path', '/component/kwin',
    '--method', 'org.kde.kglobalaccel.Component.invokeShortcut', "'" + name + "'"];
  execFile('gdbus', args, { timeout: 5000 }, (err) => {
    if (err) {
      execFile('gdbus', args.concat(["'default'"]), { timeout: 5000 }, finish);
    } else {
      finish();
    }
  });
}

function tellInput(line) {
  for (const c of linkClients) {
    try { c.write(line + '\n'); } catch (e) { /* client gone */ }
  }
}

/* ---------- Controller: kos-input -> K.OS Home or the Quick Menu ---------- */

function alive(w) { return w && !w.isDestroyed(); }

// gamescope test session: the keyboard focus does not always follow what is on
// screen (29 Nov test: with HBO Max open in the background, K.OS Home was on
// screen but Chrome kept the focus, so the Quick Menu acted as if over HBO).
// There the K.OS focus helper, which decides what is shown, is asked instead.
let gsFront = null; // 'home' | 'app' | null (not known yet)

function watchGamescopeFront() {
  setInterval(() => {
    if (!fs.existsSync(FOCUS_SOCKET)) { return; }
    const c = net.createConnection(FOCUS_SOCKET);
    let data = '';
    c.setEncoding('utf8');
    c.setTimeout(1000, () => c.destroy());
    c.on('connect', () => c.write('front\n'));
    c.on('data', (d) => { data += d; });
    c.on('end', () => {
      const v = data.trim();
      if ((v === 'home' || v === 'app') && v !== gsFront) { gsFront = v; updateUi(); }
    });
    c.on('error', () => {});
  }, 250);
}

function homeInFront() {
  if (GAMESCOPE) {
    // Not known yet (focus helper slow or gone): gamescope shows Home by
    // default, and the controller must never be lost (round 28)
    return alive(win) && win.isVisible() && gsFront !== 'app';
  }
  return alive(win) && win.isVisible() && win.isFocused();
}

function kosInFront() {
  return menuOpen || homeInFront();
}

// Tells kos-input whether K.OS is in front. "On" goes out at once. "Off" waits
// a moment, so the short gap while the Quick Menu closes over K.OS Home does
// not hand the controller to Steam for a split second.
let pageFront = null; // last 'kos-front' sent to K.OS Home (gamescope only)

function updateUi() {
  if (GAMESCOPE && alive(win) && homeInFront() !== pageFront) {
    // The page cannot trust its own focus under gamescope (front.ts)
    pageFront = homeInFront();
    win.webContents.send('kos-front', pageFront);
  }
  if (kosInFront()) {
    clearTimeout(uiOffTimer);
    uiOffTimer = null;
    if (!uiOn) {
      uiOn = true;
      tellInput('ui-on');
      console.log('K.OS link: K.OS in front, controller drives K.OS');
    }
  } else if (uiOn && !uiOffTimer) {
    uiOffTimer = setTimeout(() => {
      uiOffTimer = null;
      if (uiOn && !kosInFront()) {
        uiOn = false;
        tellInput('ui-off');
        console.log('K.OS link: K.OS not in front, controller goes to the game or app');
      }
    }, 200);
  }
}

function padLinkInfo(target) {
  // Tells a page whether kos-input is there (then the page ignores the
  // Gamepad API) and how many controllers are connected
  for (const w of target ? [target] : [win, menuWin]) {
    if (alive(w)) { w.webContents.send('kos-pad-link', linkClients.size > 0, padCount); }
  }
}

function routePad(name, down) {
  if (menuOpen) {
    if (alive(menuWin)) { menuWin.webContents.send('kos-pad', name, down); }
  } else if (homeInFront()) {
    win.webContents.send('kos-pad', name, down);
  }
  // Nothing in front that is K.OS: drop it (kos-input is about to hear ui-off)
}

function padReset() {
  // Every button up, for example when the controller moves between K.OS Home
  // and the Quick Menu or kos-input goes away
  for (const w of [win, menuWin]) {
    if (alive(w)) { w.webContents.send('kos-pad-reset'); }
  }
}

/* ---------- K.OS Home keeps the screen at power on ----------
   While Steam starts, its small windows (for example "verifying installation")
   can take the screen from K.OS Home. Then the controller went to that window
   and the music stayed faded out until the Xbox button was pressed. In the
   first minutes after power on, if another window is in front while no game or
   app is open or starting, K.OS Home takes the screen back after 3 seconds.
   Never before Steam has a signed-in user (Steam's sign-in window needs the
   screen), and never after Steam's own menu was opened (Xbox + Menu). */

const GUARD_FOR_MS = 3 * 60 * 1000;
let guardStrikes = 0;
let guardBusy = false;

function runningState() {
  return new Promise((resolve) => {
    const req = http.get(HOME_URL + 'api/running', { timeout: 1500 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => { try { resolve(JSON.parse(body)); } catch (e) { resolve(null); } });
    });
    req.on('timeout', () => { req.destroy(); resolve(null); });
    req.on('error', () => resolve(null));
  });
}

async function guardHome() {
  if (guardBusy) { return; }
  const now = Date.now();
  if (!homeLoadedAt || now - homeLoadedAt > GUARD_FOR_MS || now - steamMenuAt < GUARD_FOR_MS ||
      menuOpen || !alive(win) || homeInFront()) {
    guardStrikes = 0;
    return;
  }
  guardBusy = true;
  const r = await runningState();
  guardBusy = false;
  if (!r || !r.ok || r.appid || r.webapps || r.starting || !r.steamUser || menuOpen || homeInFront()) {
    guardStrikes = 0;
    return;
  }
  guardStrikes += 1;
  if (guardStrikes >= 2) {
    guardStrikes = 0;
    console.log('K.OS link: another window covered K.OS Home with nothing open, K.OS Home back in front');
    kwinAction('KOS Show Home');
  }
}

ipcMain.on('kos-pad-hello', (e) => {
  if ((alive(win) && e.sender === win.webContents) || (alive(menuWin) && e.sender === menuWin.webContents)) {
    e.sender.send('kos-pad-link', linkClients.size > 0, padCount);
  }
  // A freshly loaded K.OS Home learns where it stands (gamescope only)
  if (alive(win) && e.sender === win.webContents) { pageFront = null; updateUi(); }
});

function createMenuWindow() {
  // Full screen over the game. It must be resizable: a fixed-size window is
  // not made full screen on Wayland, and stayed a small box in the corner.
  const area = screen.getPrimaryDisplay().bounds;
  menuWin = new BrowserWindow({
    title: MENU_TITLE,
    show: false,
    x: area.x,
    y: area.y,
    width: area.width,
    height: area.height,
    fullscreen: true,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    // gamescope: the Quick Menu must never take the keyboard from the game
    // (that is what made Dark Souls 3 go black and silent)
    focusable: !GAMESCOPE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  menuWin.on('page-title-updated', (e) => e.preventDefault());
  menuWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      hideMenu(false);
    }
  });
  // Clicking or Alt+Tab to another window closes the menu
  menuWin.on('blur', () => {
    if (menuOpen && !keyboardMode && Date.now() - menuShownAt > 400) { hideMenu(false); }
  });
  const wc = menuWin.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(HOME_URL)) { e.preventDefault(); } });
  wc.on('context-menu', (e) => e.preventDefault());
  wc.on('before-input-event', (e, input) => { if (isBlockedKey(input)) { e.preventDefault(); } });
  wc.on('did-finish-load', () => { menuReady = true; });
  const menuUrl = () => HOME_URL + 'menu.html' + (menuYeniFailed ? '?klasik=1' : '');
  const menuYeniGone = (why) => {
    if (isYeniUrl(wc.getURL()) && !menuYeniFailed) {
      menuYeniFailed = true;
      console.log('K.OS theme: Yeni Quick Menu failed (' + why + '), Klasik Quick Menu');
    }
  };
  wc.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (isMainFrame && code !== -3) {
      if (isYeniUrl(url) && helperUp) { menuYeniGone('load error ' + code); }
      menuReady = false;
      setTimeout(() => { if (menuWin) { menuWin.loadURL(menuUrl()); } }, 3000);
    }
  });
  wc.on('render-process-gone', () => {
    menuYeniGone('page crashed');
    menuReady = false;
    setTimeout(() => { if (menuWin) { menuWin.loadURL(menuUrl()); } }, 1000);
  });
  // Same look as K.OS Home right now (Klasik unless Home shows Yeni)
  const homeIsYeni = alive(win) && isYeniUrl(win.webContents.getURL());
  menuWin.loadURL(HOME_URL + 'menu.html' + (homeIsYeni && !menuYeniFailed ? '' : '?klasik=1'));
}

// KWin blurs behind an X11 window that has _KDE_NET_WM_BLUR_BEHIND_REGION
// (x, y, width, height). Set on every show: cheap, and survives a window remap.
function blurBehind(w) {
  if (!BLUR || !alive(w)) { return; }
  const handle = w.getNativeWindowHandle();
  const xid = handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0));
  const { width, height } = w.getBounds();
  execFile('xprop', ['-id', '0x' + xid.toString(16), '-f', '_KDE_NET_WM_BLUR_BEHIND_REGION', '32c',
    '-set', '_KDE_NET_WM_BLUR_BEHIND_REGION', '0, 0, ' + width + ', ' + height], { timeout: 3000 }, (err) => {
    if (err) { console.log('K.OS blur: xprop failed: ' + err.message); }
  });
}

function showMenu() {
  if (!homeLoaded) { return; }
  if (!menuWin) { createMenuWindow(); }
  if (!menuReady) {
    menuWin.webContents.once('did-finish-load', () => showMenu());
    return;
  }
  hideToken += 1; // a Quick Menu hide still waiting is cancelled
  menuOverHome = homeInFront();
  menuOpen = true;
  menuShownAt = Date.now();
  menuWin.webContents.send('kos-menu-show');
  // K.OS Home too: losing focus to the Quick Menu is not leaving for a game (round 14)
  if (alive(win)) { win.webContents.send('kos-menu-show'); }
  if (GAMESCOPE) {
    // Shown as a gamescope overlay at exactly the screen's size, never focused.
    // The focus helper makes it visible. It is never hidden again: gamescope
    // stops listening to a hidden window, so closing it is done by making it
    // fully see-through instead (29 Nov test: hiding made it stick on screen).
    if (!menuWin.isVisible()) { menuWin.showInactive(); }
    const visible = () => {};
    focusAction('menu-show', visible, visible);
  } else {
    menuWin.show();
    if (!menuWin.isFullScreen()) { menuWin.setFullScreen(true); }
    menuWin.focus();
    blurBehind(menuWin);
  }
  padReset();
  tellInput('menu-open');
  updateUi();
}

// The K.OS keyboard over a web app (Xbox + Y, or "Klavye" in the Quick Menu).
// Same window as the Quick Menu, shown without taking the focus.
function showKeyboard() {
  if (!homeLoaded) { return; }
  if (!menuWin) { createMenuWindow(); }
  if (!menuReady) {
    menuWin.webContents.once('did-finish-load', () => showKeyboard());
    return;
  }
  // Only the Yeni Quick Menu has the keyboard. The Klasik one would hide itself
  // and leave the controller stuck on an invisible window.
  if (!isYeniUrl(menuWin.webContents.getURL())) { return; }
  hideToken += 1;
  keyboardMode = true;
  menuOverHome = false;
  menuOpen = true;
  menuShownAt = Date.now();
  menuWin.webContents.send('kos-menu-keyboard');
  if (GAMESCOPE) {
    if (!menuWin.isVisible()) { menuWin.showInactive(); }
    const visible = () => {};
    focusAction('menu-show', visible, visible);
  } else {
    menuWin.setFocusable(false);
    if (!menuWin.isVisible()) { menuWin.showInactive(); }
    if (!menuWin.isFullScreen()) { menuWin.setFullScreen(true); }
    // Keeps the keyboard above the full screen app and gives the app the focus
    // (opened from the Quick Menu, the menu had it). Undone when it hides.
    kwinAction('KOS Keyboard On');
  }
  padReset();
  tellInput('menu-open');
  updateUi();
}

// giveBack: the Quick Menu closes to go back to what it covered (B, Xbox tap,
// "Oyuna dön", screenshot, Steam overlay). If that was a game or app, ask for it
// by name: left alone, the window manager put K.OS Home in front instead.
// PS5 style: the game is brought to the front FIRST, while the Quick Menu still
// covers the screen, and only then the Quick Menu goes away. So K.OS Home is
// never seen in between.
const MENU_HIDE_AFTER_MS = 60;  // wait after the game is back in front
const MENU_HIDE_MAX_MS = 400;   // never keep the Quick Menu longer than this
let hideToken = 0;

function hideMenu(giveBack) {
  if (!menuOpen) { return; }
  menuOpen = false;
  keyboardMode = false;
  hideToken += 1;
  const token = hideToken;
  padReset();
  tellInput('menu-closed');
  const hideNow = () => {
    // Opened again in the meantime: keep it
    if (token !== hideToken || menuOpen) { return; }
    if (alive(menuWin)) {
      menuWin.webContents.send('kos-menu-hide');
      if (GAMESCOPE) {
        // See-through instead of hidden (see showMenu)
        const gone = () => {};
        focusAction('menu-hide', gone, gone);
      } else {
        menuWin.hide();
        menuWin.setFocusable(true); // after the keyboard: the Quick Menu takes the focus again
      }
    }
  };
  if (giveBack && !menuOverHome) {
    let started = false;
    const hideSoon = () => {
      if (started) { return; }
      started = true;
      setTimeout(hideNow, MENU_HIDE_AFTER_MS);
    };
    kwinAction('KOS Resume Game', hideSoon);
    setTimeout(hideSoon, MENU_HIDE_MAX_MS - MENU_HIDE_AFTER_MS);
  } else {
    hideNow();
  }
  updateUi();
}

function goHome() {
  hideMenu(false);
  // Give the window manager a moment to put the game back first
  setTimeout(() => kwinAction('KOS Show Home'), 150);
}

function pressKeys(combo) {
  hideMenu(true);
  if (/^KEY_[A-Z0-9_]+(\+KEY_[A-Z0-9_]+){0,3}$/.test(combo)) {
    setTimeout(() => tellInput('key ' + combo), 350);
  }
}

function handleLink(line) {
  const cmd = line.trim();
  if (cmd === 'menu') { if (menuOpen) { hideMenu(true); } else { showMenu(); } }
  else if (cmd === 'home') { goHome(); }
  else if (cmd === 'close') { hideMenu(true); }
  else if (cmd === 'steam') { steamMenuAt = Date.now(); }
  else if (cmd === 'keyboard') { keyboardOverWebapp(); }
  else if (cmd === 'keyboard-show') { if (!keyboardMode && !menuOpen) { keyboardOverWebapp(); } }
  else if (cmd === 'esc-hold') { webappInFront().then((yes) => { if (yes) { goHome(); } }); }
  else if (cmd === 'apps') { showApps(); }
  else if (cmd === 'windows') {
    goHome();
    setTimeout(() => { if (alive(win)) { win.webContents.send('kos-open', 'windows'); } }, 400);
  }
  else if (cmd.startsWith('pad ')) {
    const m = /^pad ([A-Z]{1,5}) ([01])$/.exec(cmd);
    if (m) { routePad(m[1], m[2] === '1'); }
  } else if (cmd.startsWith('pads ')) {
    const n = parseInt(cmd.slice(5), 10);
    if (n >= 0 && n < 100 && n !== padCount) { padCount = n; padLinkInfo(); }
  }
}

function startLink() {
  try { fs.unlinkSync(SOCKET); } catch (e) { /* no old socket */ }
  const server = net.createServer((c) => {
    linkClients.add(c);
    c.setEncoding('utf8');
    c.write((menuOpen ? 'menu-open' : 'menu-closed') + '\n');
    c.write((uiOn ? 'ui-on' : 'ui-off') + '\n');
    console.log('K.OS link: kos-input connected');
    padLinkInfo();
    let buf = '';
    c.on('data', (d) => {
      buf += d;
      if (buf.length > 4096) { buf = ''; }
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        handleLink(buf.slice(0, i));
        buf = buf.slice(i + 1);
      }
    });
    const gone = () => {
      if (!linkClients.delete(c)) { return; }
      if (linkClients.size === 0) {
        // kos-input stopped: K.OS Home falls back to reading the controller itself
        console.log('K.OS link: kos-input gone');
        padCount = 0;
        padReset();
        padLinkInfo();
      }
    };
    c.on('close', gone);
    c.on('error', gone);
  });
  server.on('error', (err) => console.error('K.OS link:', err.message));
  server.listen(SOCKET, () => { try { fs.chmodSync(SOCKET, 0o600); } catch (e) { /* fine */ } });
}

// Xbox + X: Açık uygulamalar, the Quick Menu window showing only the open game
// and apps (Yeni only; the Klasik page ignores the message and shows its menu).
// Pressed again: closes it.
function showApps() {
  if (menuOpen) { hideMenu(true); return; }
  showMenu();
  if (menuOpen && alive(menuWin)) { menuWin.webContents.send('kos-menu-apps'); }
}

// Xbox + Y: the keyboard only over a K.OS web app (Netflix, İnternet, YouTube).
// In Steam and in games, Steam's own keyboard is the one to use.
// A K.OS web app (not a game) is in front. A web app opened from its Steam
// tile runs as a non-Steam game: Steam gives those ids of 2^31 and up.
async function webappInFront() {
  if (homeInFront()) { return false; }
  const r = await runningState();
  const steamGame = r && r.appid > 0 && r.appid < 2147483648;
  return !!(r && r.ok && r.webapps && !steamGame);
}

async function keyboardOverWebapp() {
  if (keyboardMode) { hideMenu(true); return; }
  // A real Steam game in front keeps Steam's keyboard
  if (await webappInFront()) { showKeyboard(); }
}

const KEY_COMBO = /^KEY_[A-Z0-9_]+(\+KEY_[A-Z0-9_]+){0,3}$/;

ipcMain.on('kos-menu', (e, action, arg) => {
  if (!menuWin || e.sender !== menuWin.webContents) { return; }
  if (action === 'close' || action === 'resume') { hideMenu(true); }
  else if (action === 'home') { goHome(); }
  else if (action === 'keys') { pressKeys(String(arg || '')); }
  else if (action === 'keyboard') { showKeyboard(); }
  else if (action === 'type') {
    // keyboard mode only: one key press for the app in front
    const combo = String(arg || '');
    if (keyboardMode && KEY_COMBO.test(combo)) { tellInput('key ' + combo); }
  }
});

app.whenReady().then(() => {
  startScreenWatch();
  createWindow();
  startLink();
  // Load the Quick Menu in the background, so the Xbox button opens it at once
  setTimeout(() => { if (!menuWin && homeLoaded) { createMenuWindow(); } }, 4000);
  if (GAMESCOPE) { watchGamescopeFront(); }
  setInterval(() => { if (!menuWin && homeLoaded) { createMenuWindow(); } }, 10000);
  // Safety net: check once a second who is in front, in case a focus change
  // was missed (the controller must never stay stuck on K.OS behind a game)
  setInterval(updateUi, 1000);
  setInterval(guardHome, 1500);
});
app.on('window-all-closed', () => app.quit());
