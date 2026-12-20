/*
  MUSIC
  -----
  Background chiptune, written as note patterns and played live with the
  Web Audio API (no audio files). It shares the AudioContext from js/sfx.js
  but has its own on/off switch (every .music-toggle button flips it).

    Music.play('menu' | 'dig' | 'shop')   switch track (crossfades)
    Music.tension(0..3)                    dig track adds layers as it rises
    Music.duck(true/false)                 dip the volume under big moments

  Patterns: one token per 16th note. A note like "C#5", "-" holds the
  previous note, "." is a rest.
*/
(function () {
  'use strict';
  var Sfx = window.Sfx;
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { /* storage blocked */ }
    return null;
  }

  // ---------- note helpers ----------
  var NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(tok) {
    var m = /^([A-G])(#|b)?(-?\d)$/.exec(tok);
    if (!m) return null;
    return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  }
  // Keep bass roots in one comfortable octave (C2-B2) whatever the chord.
  function root(ch) { var r = ch[0]; while (r > 47) r -= 12; while (r < 36) r += 12; return r; }
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  // "A4 - - . C5 -" -> [{at, len, n}] in 16th steps
  function parse(str) {
    var toks = str.trim().split(/\s+/), out = [], cur = null;
    toks.forEach(function (t, i) {
      if (t === '-') { if (cur) cur.len++; return; }
      cur = null;
      if (t === '.') return;
      var n = midi(t);
      if (n !== null) { cur = { at: i, len: 1, n: n }; out.push(cur); }
    });
    return { notes: out, steps: toks.length };
  }
  // One chord per bar -> generated bass / arp lines
  var CHORD = {
    Am: [57, 60, 64], F: [53, 57, 60], C: [48, 52, 55], G: [55, 59, 62], E: [52, 56, 59],
    Dm: [50, 53, 57], Bb: [46, 50, 53], A: [45, 49, 52], Gm: [55, 58, 62],
    Em: [52, 55, 59], D: [50, 54, 57], Gmaj: [55, 59, 62]
  };

  // ---------- the tracks ----------
  // Each track: bpm, chords (one per bar), lead (string per bar), and a
  // `step(ctx)` describing bass / arp / drums for each 16th.
  var TRACKS = {
    // "Lantern Light": adventurous A minor, for the menu and results.
    menu: {
      bpm: 104, swing: 0,
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'E'],
      lead: [
        'A4 - - - C5 - E5 - D5 - C5 - B4 - C5 -',
        'A4 - - - - - . . F4 - A4 - C5 - . .',
        'G4 - - - C5 - E5 - G5 - - - E5 - . .',
        'D5 - - - - - B4 - G4 - - - . . . .',
        'A4 - - - C5 - E5 - A5 - - - G5 - E5 -',
        'F5 - - - E5 - C5 - A4 - - - C5 - . .',
        'D5 - - - B4 - D5 - G5 - - - F5 - D5 -',
        'E5 - - - - - - - G#4 - B4 - E5 - . .'
      ],
      leadEvery: 2,  // lead sits out every other pass so it doesn't wear thin
      voice: function (s, ch, pass) {
        var r = root(ch), v = [];
        if (s % 2 === 0) v.push({ ch: 'bass', n: s % 4 === 0 ? r : r + 12, len: 1.6 });
        v.push({ ch: 'arp', n: ch[s % 3] + 12, len: 0.8 });
        if (s === 0 || s === 8 || (pass % 2 && s === 10)) v.push({ ch: 'kick' });
        if (s === 4 || s === 12) v.push({ ch: 'snare' });
        if (s % 2 === 0) v.push({ ch: 'hat', open: s === 14 });
        return v;
      }
    },

    // "Deep Shaft": driving D minor for the rounds; layers pile on with tension.
    dig: {
      bpm: 126, swing: 0,
      chords: ['Dm', 'Dm', 'Bb', 'A'],
      lead: [
        'D5 . . D5 . . F5 . E5 . . D5 . C5 . A4',
        'D5 . . D5 . . F5 . A5 - - G5 F5 - E5 -',
        'D5 . . D5 . . F5 . D5 . . Bb4 . F5 . D5',
        'C#5 - - - E5 - - - A5 - - - G5 - E5 -'
      ],
      voice: function (s, ch, pass, tension) {
        var r = root(ch), v = [];
        // bass ostinato: root 16ths with an octave kick on the off-beats
        var bp = [0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 1, 12, 0];
        if (tension >= 1 || s % 2 === 0) v.push({ ch: 'bass', n: r + bp[s], len: 0.7 });
        if (tension >= 1) {
          if (s === 0 || s === 6 || s === 8 || s === 11) v.push({ ch: 'kick' });
          if (s === 4 || s === 12) v.push({ ch: 'snare' });
        } else if (s === 0 || s === 8) v.push({ ch: 'kick', soft: true });
        if (tension >= 3 ? true : s % 2 === 0) v.push({ ch: 'hat', open: s === 14 && tension >= 2 });
        if (tension >= 1 && s % 2 === 0) v.push({ ch: 'arp', n: ch[(s / 2) % 3] + 12, len: 0.9 });
        if (tension >= 3) v.push({ ch: 'arp2', n: ch[s % 3] + 24, len: 0.5 });
        return v;
      },
      leadFrom: 2   // the lead line only comes in at tension 2+
    },

    // "Trading Post": a swung, bouncy G major shuffle for the shop.
    shop: {
      bpm: 100, swing: 0.32,
      chords: ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'G'],
      lead: [
        'D5 - B4 - G4 - B4 - D5 - - - G5 - - -',
        'E5 - - - C5 - E5 - G5 - E5 - C5 - - -',
        'F#5 - - - D5 - A4 - D5 - F#5 - A5 - - -',
        'G5 - - - D5 - B4 - G4 - - - . . . .',
        'E5 - G5 - B5 - - - A5 - G5 - E5 - - -',
        'C5 - E5 - G5 - - - E5 - C5 - A4 - - -',
        'D5 - - - A4 - D5 - F#5 - E5 - D5 - C5 -',
        'B4 - - - G4 - - - G5 - - - . . . .'
      ],
      voice: function (s, ch) {
        var r = root(ch), v = [];
        if (s === 0 || s === 8) v.push({ ch: 'bass', n: s === 0 ? r : r + 7, len: 3 });
        if (s === 6 || s === 14) v.push({ ch: 'bass', n: r + 12, len: 1 });
        if (s === 4 || s === 12) ch.forEach(function (n) { v.push({ ch: 'stab', n: n, len: 1.2 }); });
        if (s === 0 || s === 8) v.push({ ch: 'kick', soft: true });
        if (s === 4 || s === 12) v.push({ ch: 'rim' });
        if (s % 2 === 0) v.push({ ch: 'shaker' });
        return v;
      }
    }
  };
  Object.keys(TRACKS).forEach(function (k) {
    var t = TRACKS[k];
    t.bars = t.lead.map(parse);
    t.chordNotes = t.chords.map(function (c) { return CHORD[c]; });
  });

  // ---------- synth voices ----------
  var bus = null, waves = {};
  function pulse(c, duty) {
    var N = 32, re = new Float32Array(N), im = new Float32Array(N);
    for (var n = 1; n < N; n++) im[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
    return c.createPeriodicWave(re, im);
  }
  function setup() {
    var c = Sfx.init();
    if (!c) return null;
    if (!bus) {
      var comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      bus = c.createGain(); bus.gain.value = 0;
      bus.connect(comp); comp.connect(c.destination);
      waves.p12 = pulse(c, 0.125); waves.p25 = pulse(c, 0.25);
    }
    return c;
  }
  function osc(c, t, n, dur, wave, vol, opt) {
    opt = opt || {};
    var o = c.createOscillator(), g = c.createGain();
    if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave);
    o.frequency.setValueAtTime(hz(n), t);
    if (opt.vib) {   // a slow vibrato on held lead notes, like the old chips
      var l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(hz(n) * 0.008, t + Math.min(0.35, dur));
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setValueAtTime(vol * (opt.sustain || 0.75), t + Math.max(0.01, dur * 0.25));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
  }
  function hit(c, t, kind, soft) {
    var g = c.createGain(), k = soft ? 0.55 : 1;
    if (kind === 'kick') {
      var o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.5 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.2);
      return;
    }
    var s = c.createBufferSource(), f = c.createBiquadFilter(), dur, vol;
    s.buffer = Sfx.noiseBuf;
    if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; dur = 0.14; vol = 0.22; osc(c, t, 50, 0.07, 'triangle', 0.12); }
    else if (kind === 'rim') { f.type = 'bandpass'; f.frequency.value = 3200; dur = 0.04; vol = 0.14; }
    else if (kind === 'shaker') { f.type = 'highpass'; f.frequency.value = 6000; dur = 0.05; vol = 0.05; }
    else { f.type = 'highpass'; f.frequency.value = 7500; dur = soft ? 0.18 : 0.035; vol = 0.07; }   // hat (soft = open)
    g.gain.setValueAtTime(vol * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
  }

  // ---------- sequencer ----------
  var M = {
    on: (function () { var v = store('mined-music'); return v ? v !== 'off' : store('mined-sound') !== 'off'; })(),
    want: null, track: null, step: 0, pass: 0, next: 0, lvl: 0, ducked: false, fadeUntil: 0
  };
  var LEVEL = 0.14, DUCK = 0.06;

  function target() { return !M.on || !M.track ? 0 : M.ducked ? DUCK : LEVEL; }
  function ramp(v, secs) {
    var c = Sfx.ctx; if (!c || !bus) return;
    bus.gain.cancelScheduledValues(c.currentTime);
    bus.gain.setValueAtTime(bus.gain.value, c.currentTime);
    bus.gain.linearRampToValueAtTime(v, c.currentTime + secs);
  }
  function startTrack(name) {
    M.track = TRACKS[name] || null; M.step = 0; M.pass = 0;
    M.next = Sfx.ctx.currentTime + 0.08;
    ramp(target(), 0.6);
  }

  function schedule(t, T, stepInBar, bar) {
    var c = Sfx.ctx, sd = 60 / T.bpm / 4;
    if (T.swing && stepInBar % 4 === 2) t += sd * T.swing;
    var ch = T.chordNotes[bar];
    T.voice(stepInBar, ch, M.pass, M.lvl).forEach(function (v) {
      if (v.ch === 'bass') osc(c, t, v.n, v.len * sd, 'triangle', 0.32, { sustain: 0.9 });
      else if (v.ch === 'arp') osc(c, t, v.n, v.len * sd, waves.p12, 0.035);
      else if (v.ch === 'arp2') osc(c, t, v.n, v.len * sd, waves.p25, 0.025);
      else if (v.ch === 'stab') osc(c, t, v.n, v.len * sd, waves.p25, 0.028, { sustain: 0.4 });
      else hit(c, t, v.ch === 'hat' ? 'hat' : v.ch, v.soft || v.open);
    });
    var leadOn = T.leadFrom != null ? M.lvl >= T.leadFrom : !(T.leadEvery && M.pass % T.leadEvery === 1);
    if (leadOn) T.bars[bar].notes.forEach(function (nt) {
      if (nt.at === stepInBar) osc(c, t, nt.n, nt.len * sd * 0.92, waves.p25, 0.06, { vib: nt.len >= 4 });
    });
  }

  function tick() {
    var c = Sfx.ctx;
    if (!c || !bus || !M.track || c.state !== 'running') return;
    var T = M.track, sd = 60 / T.bpm / 4, steps = T.bars.length * 16;
    if (M.next < c.currentTime - 0.1) M.next = c.currentTime + 0.05;   // woke from a pause: don't rush to catch up
    while (M.next < c.currentTime + 0.18) {
      if (M.on) schedule(M.next, T, M.step % 16, Math.floor(M.step / 16));
      M.next += sd;
      M.step++;
      if (M.step >= steps) { M.step = 0; M.pass++; }
    }
  }
  setInterval(tick, 30);

  function begin() {
    if (!setup()) return;
    if (Sfx.ctx.state === 'suspended') Sfx.ctx.resume();
    if (M.want && (!M.track || M.track !== TRACKS[M.want])) startTrack(M.want);
  }
  // Browsers only allow sound after the first click or key press.
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, begin, { capture: true, passive: true });
  });
  document.addEventListener('visibilitychange', function () {
    var c = Sfx.ctx; if (!c) return;
    if (document.hidden) c.suspend(); else c.resume();
  });

  var Music = {
    play: function (name) {
      if (M.want === name) return;
      M.want = name;
      if (!Sfx.ctx || !bus) return;            // starts on the first click
      if (!M.track) { startTrack(name); return; }
      ramp(0, 0.35);
      clearTimeout(M.swap);
      M.swap = setTimeout(function () { startTrack(M.want); }, 380);
    },
    tension: function (lvl) { M.lvl = Math.max(0, Math.min(3, lvl | 0)); },
    duck: function (on) { if (M.ducked === !!on) return; M.ducked = !!on; ramp(target(), on ? 0.25 : 0.8); },
    toggle: function () {
      M.on = !M.on;
      store('mined-music', M.on ? 'on' : 'off');
      labels();
      begin();
      ramp(target(), 0.3);
    }
  };
  function labels() {
    document.querySelectorAll('.music-toggle').forEach(function (b) {
      if (b.classList.contains('icon-btn')) {   // the menu's icon button: crossed out when off
        b.classList.toggle('off', !M.on); b.setAttribute('aria-pressed', String(M.on)); b.title = 'Music: ' + (M.on ? 'on' : 'off');
      } else b.textContent = 'Music: ' + (M.on ? 'on' : 'off');
    });
  }
  document.querySelectorAll('.music-toggle').forEach(function (b) { b.addEventListener('click', Music.toggle); });
  labels();

  // Follow the screens: menu tune, dig tune in a match, shuffle in the shop.
  document.addEventListener('mined:screen', function (e) {
    Music.play(e.detail === 'shop' ? 'shop' : e.detail === 'play' ? 'dig' : 'menu');
    Music.tension(0); Music.duck(false);
  });
  Music.play('menu');

  window.Music = Music;
})();
