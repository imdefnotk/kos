/*
  K.OS UI sounds: plays the short sound files in audio/ui/ (move, select, back,
  tab, toggle-on, toggle-off, menu-open, menu-close, notify, error, launch).

  Used by K.OS Home (Klasik), the Quick Menu and K.OS Home (Yeni). The files are
  made from art/sounds/ui-source/ by art/sounds/make_ui_sounds.py, which also
  tests them. All files are loaded once and kept in memory, so a sound starts
  the moment a button is pressed.

  The "Arayüz sesleri" switch in Ayarlar is saved as kos.uiSounds; every page
  reads the same setting.

  window.KOSUiSound.play(name)   plays a sound (false when it could not play)
  window.KOSUiSound.has(name)    true when that sound file is loaded
  window.KOSUiSound.setOn(bool)  turns all UI sounds on or off
  window.KOSUiSound.wake()       call on a button press (browsers start sound only after one)
*/
(function () {
  'use strict';

  var NAMES = ['move', 'select', 'back', 'tab', 'toggle-on', 'toggle-off',
    'menu-open', 'menu-close', 'notify', 'error', 'launch'];
  var BASE = '/audio/ui/';
  var GAP_MS = 45; // the same sound never restarts faster than this (held stick)

  var ctx = null;
  var out = null;
  var buffers = {};
  var lastAt = {};
  var playing = {};
  var on = readOn();

  function readOn() {
    try {
      var v = localStorage.getItem('kos.uiSounds');
      return v === null ? true : JSON.parse(v) !== false;
    } catch (e) { return true; }
  }

  function setup() {
    if (ctx) { return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { return false; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    out = ctx.createGain();
    out.gain.value = 1;
    out.connect(ctx.destination);
    NAMES.forEach(load);
    return true;
  }

  function load(name) {
    if (!window.fetch) { return; }
    fetch(BASE + name + '.ogg').then(function (r) {
      if (!r.ok) { throw new Error('missing'); }
      return r.arrayBuffer();
    }).then(function (data) {
      return new Promise(function (resolve, reject) { ctx.decodeAudioData(data, resolve, reject); });
    }).then(function (buf) { buffers[name] = buf; }).catch(function () {});
  }

  function wake() {
    if (!setup()) { return; }
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
  }

  function play(name) {
    if (!on) { return true; } // switched off: count as handled, play nothing
    if (!setup()) { return false; }
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
    var buf = buffers[name];
    if (!buf) { return false; }
    var now = Date.now();
    if (lastAt[name] && now - lastAt[name] < GAP_MS) { return true; }
    lastAt[name] = now;
    // A new move or tab sound cuts the previous one short, so fast scrolling
    // does not pile up into noise.
    if ((name === 'move' || name === 'tab') && playing[name]) {
      try { playing[name].stop(); } catch (e) {}
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(out);
    src.onended = function () { if (playing[name] === src) { playing[name] = null; } };
    src.start();
    playing[name] = src;
    return true;
  }

  window.KOSUiSound = {
    play: play,
    has: function (name) { return !!buffers[name]; },
    setOn: function (v) { on = !!v; },
    isOn: function () { return on; },
    wake: wake
  };

  // Start loading at once, so the first press already has its sound
  setup();
  ['keydown', 'pointerdown'].forEach(function (ev) { window.addEventListener(ev, wake, true); });
  // Another page changed the switch (Klasik Ayarlar while the Quick Menu is loaded)
  window.addEventListener('storage', function (e) { if (e.key === 'kos.uiSounds') { on = readOn(); } });
})();
