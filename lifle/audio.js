/*
  LIFLE AUDIO
  -----------
  Quiet, natural background sound made in code with the Web Audio API.

  The rule: code only makes sounds it can make convincingly - textures (rain,
  fire, wind, a room's hum, footsteps, cups) and soft music. It never fakes a
  human voice: synthesised babies, crowds and text-to-speech all sound robotic.
  Human sounds (the baby's cry, the doctor, the bingo caller) only play if a
  real recording is in sounds/ (see sounds/README.md). Without one, the game
  shows the words on screen instead.

    LIFLE_AUDIO.unlock()          call from a click (browsers only allow sound after one)
    LIFLE_AUDIO.ambience(name)    crossfade to a scene's background sound (null = silence)
    LIFLE_AUDIO.sfx(name, arg)    one-off sounds: cry, heartbeat, whoosh, chime, click
    LIFLE_AUDIO.say(text, {file}) plays the recording `file` if there is one, else nothing
    LIFLE_AUDIO.bingo('B, 7')     a soft "ball drop" (or the recording "bingo-call")
    LIFLE_AUDIO.setMuted(bool) / .muted
  Ambience names match the `sound` of each scene in scenes/*.js.
*/
(function () {
  'use strict';
  const MUTE_KEY = 'lifle-muted';
  const VOLUME = 0.55;
  let ctx = null, master = null, wet = null, noiseBuf = null, brownBuf = null, pinkBuf = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* storage blocked */ }

  /* ---------- setup ---------- */
  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20; comp.ratio.value = 2.5;
      master.connect(comp); comp.connect(ctx.destination);
      // A gentle room: what makes small sounds feel like they happen somewhere.
      const verb = ctx.createConvolver();
      verb.buffer = roomImpulse(1.6, 3);
      wet = ctx.createGain(); wet.gain.value = 0.22;
      wet.connect(verb); verb.connect(master);
      // 4 seconds each of white, pink (softer, like rain or air) and brown (deep rumble) noise.
      const len = ctx.sampleRate * 4;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      pinkBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      brownBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const w = noiseBuf.getChannelData(0), p = pinkBuf.getChannelData(0), b = brownBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const x = Math.random() * 2 - 1;
        w[i] = x;
        b0 = 0.99765 * b0 + x * 0.099; b1 = 0.963 * b1 + x * 0.2965; b2 = 0.57 * b2 + x * 1.0526;
        p[i] = (b0 + b1 + b2 + x * 0.1848) * 0.2;
        last = (last + 0.02 * x) / 1.02; b[i] = last * 3.5;
      }
      // Fade the loop seam so looped noise never clicks.
      [w, p, b].forEach((d) => { for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[len - 1 - i] *= k; } });
      loadRecordings();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function roomImpulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  /* ---------- building blocks ---------- */
  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note -> Hz
  function gain(v, dest) { const g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
  function filter(type, freq, q, dest) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; f.connect(dest); return f; }
  // Dry sound plus a little of the room.
  function room(dest, amount) { const g = gain(1, dest); g.connect(gain(amount, wet)); return g; }
  // Looping noise bed: kind = 'white' | 'pink' | 'brown'.
  function bed(dest, kind) {
    const s = ctx.createBufferSource(); s.buffer = kind === 'brown' ? brownBuf : kind === 'pink' ? pinkBuf : noiseBuf;
    s.loop = true; s.connect(dest); s.start(now(), Math.random() * 3); return s;
  }
  // Slow, irregular swells (wind, a fire breathing): two slow LFOs on a gain.
  function swell(param, depth) {
    return [0.07, 0.19].map((r) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = r * rnd(0.8, 1.2); g.gain.value = depth / 2; o.connect(g); g.connect(param); o.start(); return o; });
  }
  // A short burst of filtered noise (taps, steps, crackles, clinks).
  function burst(dest, t, dur, vol, type = 'bandpass', freq = 2000, q = 1) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
  }
  function tone(dest, freq, t, dur, vol, type = 'sine', glideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  // Soft felt piano: a few harmonics, darkening as the note fades.
  function piano(dest, freq, t, dur, vol) {
    const g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(5000, freq * 5), t); lp.frequency.exponentialRampToValueAtTime(Math.max(250, freq * 1.2), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(vol * 0.4, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(dest);
    [[1, 1], [2, 0.3], [3, 0.1]].forEach(([h, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = freq * h * (1 + rnd(-0.001, 0.001)); og.gain.value = a;
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  // Music-box tine: a bright, pure ring with a faint metallic overtone.
  function tine(dest, freq, t, vol) { tone(dest, freq, t, 2.2, vol); tone(dest, freq * 4.2, t, 0.3, vol * 0.12); }
  // A bird far away: one to three short, falling whistles. Kept rare and quiet.
  function bird(dest, t) {
    const f = rnd(3000, 4200), n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) tone(dest, f * rnd(0.97, 1.03), t + i * rnd(0.12, 0.2), 0.09, 0.012, 'sine', f * 0.8);
  }
  const step = (dest, t, vol = 0.05) => { burst(dest, t, 0.05, vol, 'lowpass', 500, 1); burst(dest, t + 0.01, 0.03, vol * 0.4, 'bandpass', 2500, 2); };
  const clink = (dest, t, vol = 0.012) => { tone(dest, rnd(2800, 3600), t, 0.25, vol); tone(dest, rnd(5000, 6000), t, 0.12, vol * 0.4); };
  const tick = (dest, t, f = 3000) => burst(dest, t, 0.015, 0.03, 'bandpass', f, 8);

  // Schedulers: stop automatically when the ambience is replaced.
  function every(st, min, max, fn) {
    const go = () => { if (st.dead) return; if (!document.hidden) fn(now() + 0.05); st.timers.push(setTimeout(go, rnd(min, max) * 1000)); };
    st.timers.push(setTimeout(go, rnd(min, max) * 1000));
  }
  function loop(st, ms, fn) { let i = 0; const run = () => { if (!st.dead && !document.hidden) fn(now() + 0.05, i++); }; st.timers.push(setInterval(run, ms)); run(); }

  /* ---------- reusable beds ---------- */
  const air = (out, vol, cut = 700) => { const g = gain(vol, out); return [bed(filter('lowpass', cut, 0.5, g), 'pink'), ...swell(g.gain, vol * 0.5)]; }; // outdoors
  const hum = (out, vol, cut = 180) => [bed(filter('lowpass', cut, 0.5, gain(vol, out)), 'brown')]; // indoors: fridge, AC, building
  const rain = (out, vol) => { const g = gain(vol, out); return [bed(filter('highpass', 600, 0.5, filter('lowpass', 7000, 0.5, g)), 'pink')]; };
  const murmur = (out, vol) => { // a busy room heard as a blur - no fake words, just the warm wash
    const g = gain(vol, out); return [bed(filter('bandpass', 450, 0.6, filter('lowpass', 1200, 0.5, g)), 'pink'), ...swell(g.gain, vol * 0.4)];
  };

  /* ---------- ambiences ---------- */
  const AMB = {
    playground(out, st) {
      every(st, 3, 9, (t) => bird(room(out, 0.8), t));
      every(st, 4, 8, (t) => { for (let k = 0; k < 4; k++) step(out, t + k * 0.28, 0.025); }); // someone running past
      return [...air(out, 0.12), ...murmur(out, 0.03)];
    },
    musicbox(out, st) {
      const tune = [72, 76, 79, 76, 74, 77, 81, 77, 72, 76, 79, 84, 83, 79, 76, 74];
      const r = room(out, 1);
      loop(st, 520, (t, i) => tine(r, N(tune[i % tune.length]), t + rnd(0, 0.02), 0.03)); // a wind-up box isn't perfectly even
      return hum(out, 0.03);
    },
    party(out, st) {
      const r = room(out, 0.8), tune = [67, 67, 69, 67, 72, 71, 0, 0, 67, 67, 69, 67, 74, 72, 0, 0];
      loop(st, 360, (t, i) => {
        const m = tune[i % 16]; if (m) piano(r, N(m), t, 0.9, 0.035);
        if (i % 4 === 0) piano(r, N(i % 16 < 8 ? 48 : 43), t, 1.4, 0.03);
      });
      return [...murmur(out, 0.06), ...hum(out, 0.03)];
    },
    skatepark(out, st) {
      every(st, 5, 10, (t) => { // wheels rolling past, then the clack of a landing
        const g = gain(0, room(out, 0.3)), s = ctx.createBufferSource(); s.buffer = brownBuf;
        s.connect(filter('lowpass', 900, 0.5, g)); s.start(t, rnd(0, 2)); s.stop(t + 1.8);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.22, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + 1.7);
        burst(room(out, 0.5), t + 1.75, 0.06, 0.12, 'bandpass', 1500, 1.5);
      });
      every(st, 4, 10, (t) => bird(room(out, 0.8), t));
      return air(out, 0.16);
    },
    hallway(out, st) {
      const r = room(out, 1);
      every(st, 0.25, 0.7, (t) => step(r, t, 0.035));
      every(st, 6, 12, (t) => { burst(r, t, 0.3, 0.12, 'lowpass', 220, 1); burst(r, t, 0.06, 0.03, 'bandpass', 1800, 2); }); // locker closing
      return [...murmur(out, 0.07), ...hum(out, 0.04)];
    },
    lofi(out, st) {
      const r = filter('lowpass', 2200, 0.5, room(out, 0.5));
      const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62]];
      loop(st, 2800, (t, i) => chords[i % 4].forEach((m, k) => piano(r, N(m), t + k * 0.03, 2.6, 0.022)));
      loop(st, 350, (t, i) => {
        const s = i % 8;
        if (s === 0 || s === 5) tone(r, 80, t, 0.3, 0.12, 'sine', 45); // soft kick
        if (s === 4) burst(r, t, 0.15, 0.04, 'bandpass', 1500, 0.7); // brushed snare
        if (s % 2 === 0) burst(r, t, 0.03, 0.008, 'highpass', 7000, 1); // hat
      });
      every(st, 0.2, 0.9, (t) => burst(out, t, 0.006, 0.015, 'highpass', 4000, 1)); // vinyl dust
      return hum(out, 0.04);
    },
    office(out, st) {
      every(st, 0.09, 0.35, (t) => burst(out, t, 0.015, 0.018, 'bandpass', rnd(1800, 2600), 3)); // keyboard
      every(st, 12, 25, (t) => tone(room(out, 0.6), 1318, t, 0.6, 0.008)); // a message arriving, far off
      return [...hum(out, 0.12, 220), ...murmur(out, 0.025)];
    },
    kitchen(out, st) {
      const sizzle = gain(0.025, out);
      every(st, 0.03, 0.18, (t) => burst(out, t, 0.006, 0.02, 'highpass', 4500, 1)); // fat popping
      loop(st, 1000, (t, i) => tick(room(out, 0.4), t, i % 2 ? 2600 : 3000)); // wall clock
      return [bed(filter('highpass', 3500, 0.5, sizzle), 'pink'), ...swell(sizzle.gain, 0.012), ...hum(out, 0.05)];
    },
    traffic(out, st) {
      every(st, 0.05, 0.25, (t) => burst(out, t, 0.02, 0.02, 'bandpass', rnd(2000, 4000), 2)); // drops on the glass
      loop(st, 1700, (t) => burst(out, t + 0.4, 0.4, 0.03, 'bandpass', 700, 0.8)); // wipers
      loop(st, 800, (t, i) => tick(out, t, i % 2 ? 2000 : 2300)); // indicator
      return [...rain(out, 0.1), ...hum(out, 0.18, 110)];
    },
    bingo(out, st) {
      every(st, 3, 7, (t) => { for (let k = 0; k < 8; k++) burst(out, t + k * rnd(0.04, 0.08), 0.02, 0.012, 'bandpass', rnd(1500, 2500), 4); }); // balls in the cage
      every(st, 5, 12, (t) => clink(room(out, 0.6), t)); // tea cups
      return [...murmur(out, 0.04), ...hum(out, 0.05)];
    },
    garden(out, st) {
      every(st, 2, 6, (t) => bird(room(out, 0.8), t));
      return air(out, 0.14, 900);
    },
    fireside(out, st) {
      const roar = gain(0.1, out);
      every(st, 0.05, 0.4, (t) => burst(out, t, rnd(0.004, 0.02), rnd(0.02, 0.1), 'highpass', rnd(1200, 3500), 1)); // crackles
      loop(st, 1000, (t, i) => tick(room(out, 0.5), t, i % 2 ? 1700 : 2000)); // tick... tock
      return [bed(filter('lowpass', 400, 0.5, roar), 'brown'), ...swell(roar.gain, 0.06)];
    },
    apartment(out, st) {
      const r = filter('lowpass', 1800, 0.5, room(out, 0.7));
      const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]];
      loop(st, 3400, (t, i) => { chords[i % 4].forEach((m, k) => piano(r, N(m), t + k * 0.06, 3, 0.018)); piano(r, N(chords[i % 4][0] - 24), t, 3, 0.025); });
      every(st, 0.2, 0.9, (t) => burst(out, t, 0.006, 0.012, 'highpass', 4000, 1)); // record dust
      return [...rain(out, 0.04), ...hum(out, 0.05)];
    },
    cafe(out, st) {
      every(st, 0.8, 2.5, (t) => clink(room(out, 0.6), t));
      every(st, 9, 16, (t) => { // milk steamer
        const g = gain(0, room(out, 0.3)), s = ctx.createBufferSource(); s.buffer = pinkBuf;
        s.connect(filter('highpass', 2500, 0.6, g)); s.start(t, rnd(0, 2)); s.stop(t + 2.4);
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 2.3);
      });
      const jazz = filter('lowpass', 1800, 0.5, room(out, 0.7));
      const chords = [[50, 65, 69, 72], [55, 65, 69, 71], [48, 64, 67, 71], [57, 64, 67, 72]];
      loop(st, 2400, (t, i) => { const c = chords[i % 4]; piano(jazz, N(c[0] - 12), t, 2.2, 0.03); c.slice(1).forEach((m, k) => piano(jazz, N(m), t + 0.6 + k * 0.03, 1.8, 0.016)); });
      return murmur(out, 0.07);
    },
    concert(out, st) {
      const far = filter('lowpass', 900, 0.5, room(out, 1)); // the band, heard from the crowd
      const bass = [36, 36, 43, 41];
      loop(st, 500, (t, i) => {
        tone(far, 70, t, 0.3, 0.2, 'sine', 40);
        if (i % 2) burst(far, t, 0.15, 0.06, 'bandpass', 1200, 0.7);
        tone(far, N(bass[Math.floor(i / 4) % 4]), t, 0.45, 0.07, 'triangle');
      });
      return [...murmur(out, 0.1), ...air(out, 0.05)];
    },
    sideline(out, st) {
      every(st, 1.5, 4, (t) => burst(room(out, 0.4), t, 0.07, 0.07, 'lowpass', 350, 1)); // the ball being kicked
      every(st, 3, 8, (t) => bird(room(out, 0.8), t));
      return [...air(out, 0.16), ...murmur(out, 0.025)];
    },
    hospital(out, st) {
      loop(st, 1000, (t) => tone(room(out, 0.4), 988, t, 0.12, 0.012)); // monitor
      return hum(out, 0.08, 250);
    }
  };

  /* ---------- real recordings (optional) ---------- */
  const files = {};
  function loadRecordings() {
    if (!/^https?:/.test(location.protocol)) return;
    fetch('sounds/sounds.json').then((r) => (r.ok ? r.json() : [])).then((list) => {
      (list || []).forEach((name) => {
        fetch(`sounds/${name}.mp3`).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab))
          .then((buf) => { files[name] = buf; if (current && current.name === name && !current.file) { current.name = ''; ambience(name); } })
          .catch(() => { /* missing or unreadable: the made-in-code sound plays instead */ });
      });
    }).catch(() => { /* no list: that's fine */ });
  }
  function playFile(name, dest, loopIt, vol = 1) {
    const s = ctx.createBufferSource(); s.buffer = files[name]; s.loop = !!loopIt; s.connect(gain(vol, dest)); s.start(); return s;
  }

  /* ---------- ambience player with crossfade ---------- */
  let current = null;
  function ambience(name) {
    if (!ctx || (current && current.name === name)) return;
    const old = current;
    current = null;
    if (old) {
      old.dead = true; old.timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
      old.out.gain.cancelScheduledValues(now());
      old.out.gain.setTargetAtTime(0, now(), 0.5);
      setTimeout(() => { old.nodes.forEach((x) => { try { x.stop(); } catch (e) { /* already stopped */ } }); old.out.disconnect(); }, 3000);
    }
    if (!name || (!AMB[name] && !files[name])) return;
    const st = { name, dead: false, timers: [], out: ctx.createGain(), file: !!files[name] };
    st.out.gain.value = 0; st.out.connect(master);
    st.out.gain.setTargetAtTime(1, now(), 0.8);
    st.nodes = files[name] ? [playFile(name, st.out, true)] : (AMB[name](st.out, st) || []);
    current = st;
  }

  /* ---------- one-off sounds ---------- */
  const SFX = {
    // No convincing baby can be made in code: without cry.mp3 the birth gets a
    // soft, warm chord instead - the "first breath" moment.
    cry(t) { const r = room(master, 1); [48, 55, 60, 64, 67].forEach((m, k) => piano(r, N(m), t + k * 0.12, 3.5, 0.05)); },
    heartbeat(t, vol = 0.6) { // a muffled "lub-dub", felt more than heard
      const lp = filter('lowpass', 120, 0.7, gain(vol * 0.8, master));
      tone(lp, 60, t, 0.14, 1, 'sine', 42); tone(lp, 55, t + 0.2, 0.12, 0.7, 'sine', 40);
    },
    whoosh(t) {
      const g = gain(0, room(master, 0.5)), bp = filter('bandpass', 300, 0.8, g), s = ctx.createBufferSource(); s.buffer = pinkBuf;
      s.connect(bp); s.start(t, rnd(0, 2)); s.stop(t + 0.9);
      bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(1800, t + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    },
    chime(t, tier = 2) { // better answers get a longer, brighter phrase
      const sets = [[64, 60], [67, 64], [60, 64, 67], [60, 64, 67, 72], [60, 64, 67, 72, 76]];
      const r = room(master, 1);
      sets[tier].forEach((m, i) => piano(r, N(m + 12), t + i * 0.09, 1.6, 0.07));
    },
    click(t) { burst(master, t, 0.02, 0.04, 'bandpass', 2500, 3); }
  };
  function sfx(name, arg) {
    if (!ctx) return;
    if (files[name]) { playFile(name, master, false); return; }
    if (SFX[name]) SFX[name](now() + 0.02, arg);
  }

  // Spoken lines play only as real recordings; the game shows the words on screen.
  function say(text, o = {}) { if (ctx && o.file && files[o.file]) playFile(o.file, master, false); }
  // Bingo: the sound of the ball dropping (or a recorded caller, if there is one).
  function bingo() {
    if (!ctx) return;
    if (files['bingo-call']) { playFile('bingo-call', master, false); return; }
    const t = now() + 0.02, r = room(master, 0.6);
    burst(r, t, 0.04, 0.05, 'bandpass', 1400, 3); burst(r, t + 0.12, 0.03, 0.03, 'bandpass', 1600, 3);
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, now(), 0.1);
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  window.LIFLE_AUDIO = {
    unlock, ambience, sfx, say, bingo, setMuted,
    get muted() { return muted; },
    get ready() { return !!ctx; }
  };
})();
