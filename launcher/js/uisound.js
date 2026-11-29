/*
  K.OS UI sounds for the Quick Menu and K.OS Home (Yeni): the same soft
  generated tones as K.OS Home (Klasik, js/audio.js), so every screen sounds
  alike. No sound files. Klasik plays its own copy through js/audio.js.

  The "Arayüz sesleri" switch is saved as kos.uiSounds; every page reads it.
  The tones follow Klasik's theme color (kos.accent), like Klasik's music.

  window.KOSUiSound.play(name)   name: move, select, back, tab, toggle-on,
                                 toggle-off, menu-open, menu-close, notify,
                                 error, launch (mapped to the four tones)
  window.KOSUiSound.setOn(bool)  turns all UI sounds on or off
  window.KOSUiSound.wake()       call on a button press (controller presses
                                 do it through window.kos.onPad below)
*/
(function () {
  'use strict';

  var KEYS = { '#E5322D': 50, '#F97316': 52, '#3B82F6': 48, '#22D3EE': 45, '#8B5CF6': 53, '#22C55E': 55 };
  var KIND = {
    move: 'move', tab: 'move',
    select: 'select', 'toggle-on': 'select', 'toggle-off': 'select', notify: 'select',
    back: 'back', error: 'back', 'menu-close': 'back',
    launch: 'open', 'menu-open': 'open',
    edge: 'edge'
  };

  var ctx = null;
  var out = null;
  var on = read('kos.uiSounds', true) !== false;

  function read(key, d) {
    try { var v = localStorage.getItem(key); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  function root() {
    var r = KEYS[String(read('kos.accent', '#E5322D')).toUpperCase()];
    return typeof r === 'number' ? r : 50;
  }
  function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  function setup() {
    if (ctx) { return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { return false; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    out = ctx.createGain();
    out.gain.value = 1.4;
    out.connect(comp);
    return true;
  }

  function wake() {
    if (!setup()) { return; }
    if (ctx.state === 'suspended') { ctx.resume().catch(function () {}); }
  }

  function play(name) {
    if (!on) { return true; }
    var kind = KIND[name];
    if (!kind || !setup()) { return false; }
    // Asleep (after a long pause, or the first press came from the controller,
    // which is not a key press for the browser): wake up first, then play, so
    // the first sound is never lost (round 13a)
    if (ctx.state === 'suspended') {
      ctx.resume().then(function () { tones(kind); }, function () {});
      return true;
    }
    tones(kind);
    return true;
  }

  function tones(kind) {
    var r = root();
    var t = ctx.currentTime;
    var spec = {
      move: [[r + 36, 0, 0.05, 0.06]],
      select: [[r + 31, 0, 0.09, 0.07], [r + 36, 0.06, 0.12, 0.07]],
      back: [[r + 36, 0, 0.08, 0.06], [r + 31, 0.05, 0.12, 0.06]],
      open: [[r + 24, 0, 0.3, 0.06], [r + 31, 0.07, 0.3, 0.05], [r + 36, 0.14, 0.4, 0.05]],
      // End of a row: one soft low tick (round 13a)
      edge: [[r + 24, 0, 0.05, 0.035]]
    }[kind];
    spec.forEach(function (n) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq(n[0]);
      g.gain.setValueAtTime(0, t + n[1]);
      g.gain.linearRampToValueAtTime(n[3], t + n[1] + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n[1] + n[2]);
      o.connect(g);
      g.connect(out);
      o.start(t + n[1]);
      o.stop(t + n[1] + n[2] + 0.05);
    });
  }

  window.KOSUiSound = {
    play: play,
    has: function () { return true; },
    setOn: function (v) { on = !!v; },
    isOn: function () { return on; },
    wake: wake
  };

  ['keydown', 'pointerdown'].forEach(function (ev) { window.addEventListener(ev, wake, true); });
  window.addEventListener('storage', function (e) { if (e.key === 'kos.uiSounds') { on = read('kos.uiSounds', true) !== false; } });
})();
