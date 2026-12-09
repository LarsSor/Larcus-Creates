/*
  LIFLE AUDIO
  -----------
  Every sound is made in code with the Web Audio API: no audio files.
    LIFLE_AUDIO.unlock()          call from a click (browsers only allow sound after one)
    LIFLE_AUDIO.ambience(name)    crossfade to a scene's background sound (null = silence)
    LIFLE_AUDIO.sfx(name, arg)    one-off sounds: cry, heartbeat, whoosh, chime, click
    LIFLE_AUDIO.say(text, opts)   a spoken line (the doctor, the bingo caller)
    LIFLE_AUDIO.setMuted(bool) / .muted
  Ambience names match the `sound` of each scene in scenes/*.js.
*/
(function () {
  'use strict';
  const MUTE_KEY = 'lifle-muted';
  let ctx = null, master = null, noiseBuf = null, brownBuf = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* storage blocked */ }

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.7;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      // White noise and brown (deep, rumbly) noise, 2 seconds, looped where needed.
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      brownBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const w = noiseBuf.getChannelData(0), b = brownBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < w.length; i++) {
        w[i] = Math.random() * 2 - 1;
        last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  /* ---------- building blocks ---------- */
  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
  function filter(type, freq, q, dest) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; f.connect(dest); return f; }
  function noise(dest, brown, loop = true) {
    const s = ctx.createBufferSource(); s.buffer = brown ? brownBuf : noiseBuf; s.loop = loop;
    s.loopStart = 0; s.loopEnd = 2; s.connect(dest); s.start(now(), Math.random() * 1.5); return s;
  }
  function lfo(rate, depth, param) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return o;
  }
  // A short shaped note. env = [attack, decay] seconds.
  function tone(dest, freq, t, dur, vol, type = 'sine', glideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  // A short burst of filtered noise (clicks, taps, thumps, crackles).
  function burst(dest, t, dur, vol, type = 'bandpass', freq = 2000, q = 1) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> Hz

  /* ---------- reusable sound pieces ---------- */
  function bird(out, t) {
    const base = rnd(2600, 4200), n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) tone(out, base * rnd(0.9, 1.15), t + i * rnd(0.08, 0.14), rnd(0.05, 0.1), 0.05, 'sine', base * rnd(1.2, 1.5));
  }
  // Murmuring crowd: several band-passed noises gently wobbling in loudness.
  function crowd(out, vol) {
    const nodes = [];
    [350, 600, 900, 1400].forEach((f, i) => {
      const g = gain(vol / 4, out), bp = filter('bandpass', f, 2.2, g);
      nodes.push(noise(bp), lfo(rnd(0.4, 1.6), vol / 6, g.gain));
    });
    return nodes;
  }
  function hum(out, vol, freq = 220) { // air conditioning / room tone
    const g = gain(vol, out), lp = filter('lowpass', freq, 0.5, g); return [noise(lp, true)];
  }
  function every(state, min, max, fn) { // repeat fn at random intervals until the ambience stops
    const go = () => { if (state.dead) return; if (!document.hidden) fn(now() + 0.05); state.timers.push(setTimeout(go, rnd(min, max) * 1000)); };
    state.timers.push(setTimeout(go, rnd(0, max) * 1000));
  }
  function loop(state, ms, fn) { let i = 0; const id = setInterval(() => { if (!state.dead && !document.hidden) fn(now() + 0.05, i++); }, ms); state.timers.push(id); fn(now() + 0.05, i++); }

  /* ---------- ambiences: each builds sound into `out` and returns nodes to stop ---------- */
  const AMB = {
    playground(out, st) {
      const n = hum(out, 0.12, 500);
      every(st, 0.6, 2.4, (t) => bird(out, t));
      every(st, 2.5, 6, (t) => { // kids shouting far away: a bright wobbling vowel
        tone(out, rnd(500, 750), t, rnd(0.25, 0.5), 0.018, 'triangle', rnd(700, 900));
      });
      loop(st, 2600, (t) => tone(out, 1250, t, 0.35, 0.012, 'sine', 1500)); // creak of the swing
      return n;
    },
    musicbox(out, st) {
      const tune = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 76, 74];
      loop(st, 380, (t, i) => {
        const n = tune[i % tune.length];
        tone(out, N(n), t, 1.6, 0.07); tone(out, N(n) * 2.01, t, 0.6, 0.02);
        if (i % 4 === 0) tone(out, N(n - 24), t, 1.8, 0.035, 'triangle');
      });
      return hum(out, 0.04, 300);
    },
    party(out, st) {
      const n = crowd(out, 0.18);
      const melody = [67, 67, 69, 67, 72, 71, 0, 0, 67, 67, 69, 67, 74, 72, 0, 0];
      loop(st, 260, (t, i) => {
        const m = melody[i % 16]; if (m) tone(out, N(m), t, 0.22, 0.03, 'square');
        if (i % 2 === 0) tone(out, N(i % 8 < 4 ? 48 : 43), t, 0.2, 0.05, 'triangle');
      });
      every(st, 3, 7, (t) => tone(out, 300, t, 0.6, 0.04, 'sawtooth', 520)); // party blower
      every(st, 4, 9, (t) => { for (let k = 0; k < 6; k++) burst(out, t + k * 0.09, 0.06, 0.05, 'bandpass', 1500, 1); }); // clapping
      return n;
    },
    skatepark(out, st) {
      const n = hum(out, 0.18, 400); // city + wind
      every(st, 3, 6, (t) => { // board rolling past, then a clack
        const g = gain(0, out), bp = filter('bandpass', 300, 1.5, g), s = noise(bp, false);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.25, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + 1.6);
        s.stop(t + 1.7);
        burst(out, t + 1.65, 0.08, 0.4, 'bandpass', 1800, 2); burst(out, t + 1.75, 0.12, 0.25, 'lowpass', 400, 1);
      });
      every(st, 1.5, 4, (t) => bird(out, t));
      return n;
    },
    hallway(out, st) {
      const n = crowd(out, 0.3);
      every(st, 2, 5, (t) => { burst(out, t, 0.25, 0.4, 'lowpass', 300, 1); burst(out, t, 0.12, 0.15, 'bandpass', 2500, 3); }); // locker slam
      loop(st, 480, (t) => burst(out, t, 0.05, 0.05, 'bandpass', 900, 2)); // footsteps
      return n;
    },
    lofi(out, st) {
      const n = [];
      const crackle = gain(0.04, out); n.push(noise(filter('highpass', 3000, 0.5, crackle)));
      every(st, 0.05, 0.4, (t) => burst(out, t, 0.01, 0.08, 'highpass', 4000, 1)); // vinyl pops
      const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]];
      const pad = filter('lowpass', 1100, 0.7, gain(1, out));
      loop(st, 2400, (t, i) => chords[i % 4].forEach((m) => tone(pad, N(m), t, 2.3, 0.035, 'triangle')));
      loop(st, 300, (t, i) => {
        const s = i % 8;
        if (s === 0 || s === 5) tone(out, 110, t, 0.25, 0.25, 'sine', 45); // kick
        if (s === 2 || s === 6) burst(out, t, 0.14, 0.12, 'bandpass', 1800, 0.8); // snare
        burst(out, t, 0.03, 0.04, 'highpass', 7000, 1); // hat
      });
      return n;
    },
    office(out, st) {
      const n = hum(out, 0.22, 180);
      every(st, 0.08, 0.5, (t) => burst(out, t, 0.02, 0.07, 'bandpass', rnd(2500, 4000), 4)); // typing
      every(st, 14, 26, (t) => { for (let k = 0; k < 2; k++) { tone(out, 880, t + k * 0.5, 0.18, 0.03, 'square'); tone(out, 1100, t + k * 0.5 + 0.2, 0.18, 0.03, 'square'); } });
      every(st, 6, 12, (t) => tone(out, 1320, t, 0.4, 0.03)); // email ping
      return n;
    },
    kitchen(out, st) {
      const n = [];
      const sizzle = gain(0.06, out); n.push(noise(filter('highpass', 4500, 0.7, sizzle)), lfo(3, 0.02, sizzle.gain));
      every(st, 0.02, 0.15, (t) => burst(out, t, 0.008, 0.06, 'highpass', 5000, 1)); // fat popping
      every(st, 0.15, 0.6, (t) => tone(out, rnd(200, 400), t, 0.08, 0.04, 'sine', rnd(500, 800))); // pot bubbling
      loop(st, 1000, (t) => burst(out, t, 0.02, 0.05, 'bandpass', 3000, 6)); // wall clock
      n.push(...hum(out, 0.06, 200));
      return n;
    },
    traffic(out, st) {
      const n = [];
      const rain = gain(0.22, out); n.push(noise(filter('bandpass', 2400, 0.4, rain)));
      n.push(...hum(out, 0.3, 120)); // engine idle
      every(st, 0.03, 0.2, (t) => burst(out, t, 0.015, 0.05, 'bandpass', rnd(1500, 4000), 2)); // drops on glass
      loop(st, 1600, (t) => { burst(out, t + 0.6, 0.3, 0.1, 'lowpass', 600, 1); burst(out, t + 1.25, 0.3, 0.08, 'lowpass', 600, 1); }); // wipers
      loop(st, 800, (t) => burst(out, t, 0.02, 0.07, 'bandpass', 2000, 8)); // indicator tick
      return n;
    },
    bingo(out, st) {
      const n = crowd(out, 0.16);
      every(st, 0.08, 0.3, (t) => burst(out, t, 0.02, 0.03, 'bandpass', rnd(1500, 3000), 5)); // balls in the cage
      every(st, 8, 15, (t) => tone(out, rnd(200, 260), t, 0.4, 0.02, 'triangle', 180)); // a cough
      return n;
    },
    garden(out, st) {
      const n = hum(out, 0.1, 600);
      every(st, 0.4, 1.8, (t) => bird(out, t));
      every(st, 4, 9, (t) => { // a bee passing
        const o = ctx.createOscillator(), g = ctx.createGain(), lp = filter('lowpass', 900, 2, g);
        o.type = 'sawtooth'; o.frequency.value = rnd(180, 230); lfo(7, 8, o.frequency).stop(t + 2.7);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + 2.6);
        o.connect(lp); g.connect(out); o.start(t); o.stop(t + 2.7);
      });
      return n;
    },
    fireside(out, st) {
      const n = [];
      const roar = gain(0.2, out); n.push(noise(filter('lowpass', 500, 0.6, roar), true), lfo(0.6, 0.06, roar.gain));
      every(st, 0.03, 0.35, (t) => burst(out, t, rnd(0.005, 0.03), rnd(0.05, 0.25), 'highpass', rnd(1500, 4000), 1)); // crackles
      loop(st, 2000, (t, i) => burst(out, t, 0.05, 0.12, 'bandpass', i % 2 ? 1600 : 2000, 9)); // tick... tock
      return n;
    },
    apartment(out, st) { // a record playing softly, the city outside, a fridge humming
      const n = hum(out, 0.08, 160);
      const crackle = gain(0.025, out); n.push(noise(filter('highpass', 3500, 0.5, crackle)));
      const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]];
      const pad = filter('lowpass', 900, 0.7, gain(1, out));
      loop(st, 2800, (t, i) => chords[i % 4].forEach((m, k) => tone(pad, N(m), t + k * 0.06, 2.6, 0.022, 'triangle')));
      every(st, 6, 14, (t) => tone(out, rnd(300, 420), t, 1.6, 0.012, 'sine', rnd(500, 650))); // a far-off siren
      every(st, 0.1, 0.6, (t) => burst(out, t, 0.01, 0.05, 'highpass', 4500, 1)); // record pops
      return n;
    },
    cafe(out, st) { // chatter, cups, the milk steamer, a little jazz
      const n = crowd(out, 0.2);
      every(st, 0.6, 2.2, (t) => tone(out, rnd(2400, 3400), t, 0.25, 0.025, 'sine')); // cups and spoons
      every(st, 6, 11, (t) => { // milk steamer hiss
        const g = gain(0, out), hp = filter('highpass', 3000, 0.7, g), src = noise(hp, false);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.3); g.gain.linearRampToValueAtTime(0.0001, t + 2.2); src.stop(t + 2.3);
      });
      const jazz = [[50, 65, 69, 72], [55, 65, 69, 71], [48, 64, 67, 71], [57, 64, 67, 72]];
      loop(st, 2000, (t, i) => { jazz[i % 4].forEach((m, k) => tone(out, N(m), t + k * 0.02, 1.8, k ? 0.014 : 0.03, k ? 'sine' : 'triangle')); tone(out, N(jazz[i % 4][0] - 12 + 7), t + 1, 0.8, 0.025, 'triangle'); });
      return n;
    },
    concert(out, st) { // four-on-the-floor at 125 bpm, a synth line, a cheering crowd
      const n = crowd(out, 0.22);
      const bass = [36, 36, 43, 41];
      loop(st, 480, (t, i) => {
        tone(out, 120, t, 0.3, 0.35, 'sine', 42); // kick
        burst(out, t + 0.24, 0.05, 0.06, 'highpass', 7000, 1); // off-beat hat
        if (i % 2) burst(out, t, 0.16, 0.1, 'bandpass', 1600, 0.8); // clap
        tone(filter('lowpass', 500, 4, out), N(bass[Math.floor(i / 4) % 4]), t + 0.24, 0.22, 0.12, 'sawtooth');
        if (i % 8 === 0) [72, 76, 79].forEach((m, k) => tone(out, N(m), t + k * 0.12, 0.5, 0.02, 'square'));
      });
      every(st, 5, 10, (t) => { // the crowd roars
        const g = gain(0, out), bp = filter('bandpass', 1100, 0.6, g), src = noise(bp, false);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + 0.6); g.gain.linearRampToValueAtTime(0.0001, t + 2.6); src.stop(t + 2.7);
      });
      return n;
    },
    sideline(out, st) { // parents cheering, kids shouting, a whistle, the ball being kicked
      const n = [...hum(out, 0.12, 500), ...crowd(out, 0.1)];
      every(st, 0.8, 2.5, (t) => burst(out, t, 0.08, 0.2, 'lowpass', 300, 1)); // kicks
      every(st, 3, 7, (t) => tone(out, rnd(500, 700), t, rnd(0.3, 0.6), 0.02, 'triangle', rnd(700, 900))); // "come on!"
      every(st, 9, 16, (t) => { const o = tone(out, 2900, t, 0.5, 0.05, 'square'); lfo(30, 120, o.frequency).stop(t + 0.55); }); // the ref's whistle
      every(st, 1, 3, (t) => bird(out, t));
      return n;
    },
    hospital(out, st) {
      const n = hum(out, 0.12, 250);
      loop(st, 430, (t) => tone(out, 1000, t, 0.09, 0.04, 'sine')); // the baby's heart monitor
      n.push(...crowd(out, 0.05));
      return n;
    }
  };

  /* ---------- ambience player with crossfade ---------- */
  let current = null;
  function ambience(name) {
    if (!ctx || (current && current.name === name)) return;
    const old = current;
    current = null;
    if (old) {
      old.dead = true; old.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
      old.out.gain.cancelScheduledValues(now());
      old.out.gain.setTargetAtTime(0, now(), 0.4);
      setTimeout(() => { old.nodes.forEach((x) => { try { x.stop(); } catch (e) { /* already stopped */ } }); old.out.disconnect(); }, 2500);
    }
    if (!name || !AMB[name]) return;
    const st = { name, dead: false, timers: [], out: ctx.createGain() };
    st.out.gain.value = 0; st.out.connect(master);
    st.out.gain.setTargetAtTime(1, now(), 0.6);
    st.nodes = AMB[name](st.out, st) || [];
    current = st;
  }

  /* ---------- one-off sounds ---------- */
  const SFX = {
    // A newborn's first cry: a few wails with a pinched, nasal tone.
    cry(t) {
      const wails = [[0, 1.1], [1.4, 0.9], [2.6, 1.4], [4.3, 0.8], [5.4, 1.5]];
      wails.forEach(([at, dur]) => {
        const s = t + at, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(380, s); o.frequency.linearRampToValueAtTime(560, s + dur * 0.25);
        o.frequency.linearRampToValueAtTime(520, s + dur * 0.7); o.frequency.linearRampToValueAtTime(360, s + dur);
        lfo(6.5, 18, o.frequency).stop(s + dur + 0.05);
        const f1 = filter('bandpass', 1100, 3, g), f2 = filter('bandpass', 2600, 4, g), f3 = filter('lowpass', 900, 1, g);
        o.connect(f1); o.connect(f2); o.connect(f3);
        g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.25, s + 0.08);
        g.gain.setValueAtTime(0.25, s + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
        g.connect(master); o.start(s); o.stop(s + dur + 0.05);
      });
    },
    // One "lub-dub". arg = loudness.
    heartbeat(t, vol = 0.6) {
      tone(master, 62, t, 0.16, vol, 'sine', 40); tone(master, 55, t + 0.22, 0.14, vol * 0.7, 'sine', 38);
    },
    whoosh(t) {
      const g = gain(0, master), bp = filter('bandpass', 400, 1.2, g), s = noise(bp, false);
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3500, t + 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      s.stop(t + 0.8);
    },
    // Points sound: better answers get a longer, happier arpeggio. arg = tier 0-4.
    chime(t, tier = 2) {
      const sets = [[60, 56], [64, 62, 60], [60, 64, 67], [60, 64, 67, 72], [60, 64, 67, 72, 76, 79]];
      sets[tier].forEach((m, i) => { tone(master, N(m + 12), t + i * 0.08, 0.5, 0.12, tier ? 'triangle' : 'square'); });
      if (tier === 4) tone(master, N(96), t + 0.5, 0.9, 0.05);
    },
    click(t) { burst(master, t, 0.03, 0.15, 'bandpass', 2500, 3); }
  };
  function sfx(name, arg) { if (ctx && SFX[name]) SFX[name](now() + 0.02, arg); }

  /* ---------- speech ---------- */
  function say(text, o = {}) {
    if (muted || !('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.rate = o.rate || 1; u.pitch = o.pitch || 1; u.volume = o.volume || 0.9;
      const voices = speechSynthesis.getVoices();
      const v = voices.find((x) => /en[-_](GB|AU)/i.test(x.lang) && (o.male ? /male|daniel|george|arthur/i.test(x.name) : true)) || voices.find((x) => /^en/i.test(x.lang));
      if (v) u.voice = v;
      if (o.interrupt) speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* no speech on this device */ }
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, now(), 0.1);
    if (muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  }

  // Go quiet while the tab is hidden.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  window.LIFLE_AUDIO = {
    unlock, ambience, sfx, say, setMuted,
    get muted() { return muted; },
    get ready() { return !!ctx; }
  };
})();
