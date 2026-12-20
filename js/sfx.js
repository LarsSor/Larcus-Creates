/*
  SOUND
  -----
  Chiptune sound effects made live with the Web Audio API (no audio files).
  window.Sfx.tone / noise / play are the building blocks; the named sounds
  below are a starter palette to reuse or delete. The on/off choice is
  remembered in localStorage, and every .sound-toggle button flips it.
*/
(function () {
  'use strict';
  function store(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch (e) { /* storage blocked */ }
    return null;
  }

  var Sfx = {
    ctx: null, out: null, noiseBuf: null,
    on: store('mined-sound') !== 'off',
    init: function () {
      if (this.ctx) return this.ctx;
      try {
        var C = new (window.AudioContext || window.webkitAudioContext)();
        this.out = C.createGain(); this.out.gain.value = 0.7; this.out.connect(C.destination);
        var len = Math.floor(C.sampleRate * 0.5), buf = C.createBuffer(1, len, C.sampleRate), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf; this.ctx = C;
      } catch (e) { this.on = false; }
      return this.ctx;
    },
    // One square / triangle note. `slide` bends the pitch towards that frequency.
    tone: function (freq, dur, type, vol, delay, slide) {
      if (!this.on || !this.init()) return;
      var c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.04, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
    },
    // A burst of noise for hits, thuds and cymbals. Low `freq` = thud, high = hiss.
    noise: function (dur, vol, delay, freq, type) {
      if (!this.on || !this.init()) return;
      var c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; f.type = type || 'lowpass'; f.frequency.value = freq || 2000;
      g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur + 0.02);
    },
    // A little tune: notes in semitones above middle C, null = rest.
    play: function (notes, step, type, vol, delay) {
      var self = this;
      notes.forEach(function (n, i) { if (n !== null) self.tone(261.63 * Math.pow(2, n / 12), step * 1.6, type, vol, (delay || 0) + i * step); });
    },

    // ---- Starter palette ----
    blip: function () { this.tone(988, 0.05, 'square', 0.025); },
    good: function () { this.play([12, 16, 19], 0.06, 'square', 0.035); },
    bad: function () { this.tone(330, 0.25, 'square', 0.04, 0, 110); this.noise(0.12, 0.04, 0, 900); },
    coin: function () { this.play([31, 36], 0.045, 'square', 0.025); },
    thud: function () { this.noise(0.25, 0.12, 0, 300); this.tone(110, 0.2, 'triangle', 0.1, 0, 40); },
    tick: function () { this.tone(1046, 0.04, 'square', 0.02); },
    count: function (go) { this.tone(go ? 1046 : 523, go ? 0.3 : 0.12, 'square', 0.04); },
    fanfare: function () {
      var lead = [7, 12, 16, 19, 24, 28, 31, null, 28, 31, 36];
      this.play(lead, 0.07, 'square', 0.04);
      this.play([-12, null, -5, null, 0, null, -5, null, 0], 0.07, 'triangle', 0.07);
      var end = lead.length * 0.07;
      this.play([36], 0.25, 'square', 0.03, end);
      this.play([31], 0.25, 'square', 0.02, end);
      this.noise(0.4, 0.03, end, 6000, 'highpass');
    },
    jingle: function () {
      this.play([12, 16, 19, 24, null, 19, 24, null, 28, 28, 28], 0.1, 'square', 0.04);
      this.play([-12, null, -5, null, 0, null, -5, null, -12, -12, -12], 0.1, 'triangle', 0.07);
    }
  };

  function labels() {
    document.querySelectorAll('.sound-toggle').forEach(function (b) {
      if (b.classList.contains('icon-btn')) {   // the menu's icon button: crossed out when off
        b.classList.toggle('off', !Sfx.on); b.setAttribute('aria-pressed', String(Sfx.on)); b.title = 'Sound: ' + (Sfx.on ? 'on' : 'off');
      } else b.textContent = 'Sound: ' + (Sfx.on ? 'on' : 'off');
    });
  }
  Sfx.toggle = function () {
    Sfx.on = !Sfx.on;
    store('mined-sound', Sfx.on ? 'on' : 'off');
    labels();
    Sfx.blip();
  };
  document.querySelectorAll('.sound-toggle').forEach(function (b) { b.addEventListener('click', Sfx.toggle); });
  labels();

  window.Sfx = Sfx;
})();
