/*
  LIFLE CINEMATIC LOOK
  --------------------
  Makes the flat SVG scenes look filmed rather than drawn. Every scene gets:
    - colour grading: slightly calmer colours and more contrast (less "cartoon")
    - real lighting: a soft glow around the scene's light source (sun, lamp, fire,
      screen) and shadows that deepen the further you are from it
    - light shafts for sunny scenes, and a lens flare that slides as the camera moves
    - floating particles that catch the light: dust in rooms, pollen outdoors,
      embers by the fire, soft out-of-focus lights at night
    - fine moving film grain over everything
  Each scene's settings are in LOOK below (positions are in the 1600 x 900 drawing).
  game.js calls LIFLE_FX.attach(div, scene) when it builds a scene, LIFLE_FX.show(scene)
  when it switches scenes, and LIFLE_FX.follow(cam) once so particles get parallax.
*/
(function () {
  'use strict';

  // light: [x, y] of the main light, rgb: its colour, glow: how bright (0-1), reach: size (0-1 of screen width)
  // shade: how dark the far corners get, mode: which particles, rays/flare: sun effects,
  // flicker/beat: the light moves with a fire or the music, clouds: cloud shadows drift over the ground,
  // grade: CSS colour grading
  const LOOK = {
    delivery:   { light: [800, 40], rgb: '255,252,240', glow: 0.35, reach: 0.7, shade: 0.2, mode: null },
    playground: { light: [1330, 150], rgb: '255,240,200', glow: 0.55, reach: 0.55, shade: 0.28, mode: 'pollen', rays: true, flare: true, clouds: true },
    bedroom:    { light: [300, 560], rgb: '255,190,110', glow: 0.5, reach: 0.4, shade: 0.5, mode: 'dust', night: true, grade: 'saturate(.85) contrast(1.08)' },
    party:      { light: [1325, 265], rgb: '255,246,225', glow: 0.4, reach: 0.6, shade: 0.25, mode: 'dust', rays: true },
    skatepark:  { light: [1390, 450], rgb: '255,170,95', glow: 0.6, reach: 0.6, shade: 0.35, mode: 'dust', rays: true, flare: true, grade: 'saturate(.9) contrast(1.08)' },
    hallway:    { light: [800, 330], rgb: '230,242,255', glow: 0.35, reach: 0.5, shade: 0.3, mode: 'dust' },
    gaming:     { light: [800, 390], rgb: '150,130,255', glow: 0.45, reach: 0.45, shade: 0.5, mode: 'dust', night: true, grade: 'saturate(.9) contrast(1.1)' },
    apartment:  { light: [1460, 350], rgb: '255,200,125', glow: 0.45, reach: 0.45, shade: 0.45, mode: 'dust', night: true },
    cafe:       { light: [200, 330], rgb: '255,240,212', glow: 0.45, reach: 0.65, shade: 0.28, mode: 'dust', rays: true },
    festival:   { light: [800, 345], rgb: '255,120,225', glow: 0.5, reach: 0.5, shade: 0.45, mode: 'bokeh', night: true, beat: true, grade: 'saturate(.95) contrast(1.1)' },
    office:     { light: [800, 40], rgb: '232,242,255', glow: 0.35, reach: 0.7, shade: 0.28, mode: 'dust' },
    kitchen:    { light: [800, 195], rgb: '255,190,120', glow: 0.5, reach: 0.55, shade: 0.32, mode: 'dust', rays: true },
    car:        { light: [1190, 240], rgb: '255,70,55', glow: 0.35, reach: 0.35, shade: 0.45, mode: 'lights', night: true, grade: 'saturate(.85) contrast(1.1)' },
    sideline:   { light: [262, 105], rgb: '255,242,205', glow: 0.5, reach: 0.55, shade: 0.25, mode: 'pollen', rays: true, flare: true, clouds: true },
    bingo:      { light: [800, 80], rgb: '255,215,160', glow: 0.35, reach: 0.65, shade: 0.32, mode: 'dust' },
    garden:     { light: [1375, 95], rgb: '255,244,205', glow: 0.55, reach: 0.55, shade: 0.25, mode: 'pollen', rays: true, flare: true, clouds: true },
    fireside:   { light: [680, 520], rgb: '255,140,55', glow: 0.55, reach: 0.5, shade: 0.5, mode: 'embers', flicker: true, grade: 'saturate(.9) contrast(1.08)' }
  };
  const DEFAULT = { light: [800, 200], rgb: '255,245,225', glow: 0.3, reach: 0.6, shade: 0.28, mode: 'dust' };
  const GRADE = 'saturate(.86) contrast(1.06)'; // calmer colours, a touch more contrast

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const attached = []; // { div, scene, look, fx }
  let current = null, cam = { x: 0, y: 0 };

  const el = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };
  // Repeatable randomness (same light shafts every time for a scene).
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  // Where a point of the drawing lands on screen, as fractions (0-1). The SVG fills the
  // screen like CSS "cover"; tall screens show only the middle, centred on scene.focus.
  function toScreen(scene, x, y) {
    const W = innerWidth, H = innerHeight, portrait = W < H;
    const scale = Math.max(W / 1600, H / 900);
    const cx = portrait ? (scene.focus || 800) : 800;
    return [((x - cx) * scale + W / 2) / W, ((y - 450) * scale + H / 2) / H];
  }

  function place(a) {
    const [lx, ly] = toScreen(a.scene, a.look.light[0], a.look.light[1]);
    a.lx = lx; a.ly = ly;
    a.fx.style.setProperty('--lx', (lx * 100).toFixed(1) + '%');
    a.fx.style.setProperty('--ly', (ly * 100).toFixed(1) + '%');
    a.fx.style.setProperty('--reach', (a.look.reach * Math.max(innerWidth, innerHeight)).toFixed(0) + 'px');
  }

  // Add the lighting overlay to one scene.
  function attach(div, scene) {
    const look = LOOK[scene.id] || DEFAULT;
    div.style.filter = look.grade || GRADE;
    const fx = el('fx' + (look.flicker ? ' flicker' : '') + (look.beat ? ' beat' : '') + (look.night ? ' night' : ''), div);
    fx.style.setProperty('--rgb', look.rgb);
    fx.style.setProperty('--glow', look.glow);
    fx.style.setProperty('--shade', look.shade);
    el('fx-glow', fx);
    if (look.rays) {
      // Light shafts: a fan of soft beams of random widths spreading from the light.
      const r = rng(scene.id.length * 977 + scene.id.charCodeAt(0));
      let stops = [], a = 0;
      while (a < 360) {
        const gap = 4 + r() * 14, w = 2 + r() * 7, o = (0.05 + r() * 0.12).toFixed(3);
        stops.push(`rgba(var(--rgb),0) ${a.toFixed(1)}deg`, `rgba(var(--rgb),${o}) ${(a + w / 2).toFixed(1)}deg`, `rgba(var(--rgb),0) ${(a + w).toFixed(1)}deg`);
        a += w + gap;
      }
      el('fx-rays', fx).style.backgroundImage = `conic-gradient(from 0deg at var(--lx) var(--ly), ${stops.join(', ')})`;
    }
    if (look.clouds) el('fx-clouds', fx); // shadows of passing clouds sliding over the ground
    el('fx-shade', fx);
    const a = { div, scene, look, fx };
    attached.push(a);
    place(a);
  }

  /* ---------- Particles: one canvas above every scene ---------- */
  let canvas, ctx, parts = [], mode = null, W = 0, H = 0, dpr = 1, last = 0, running = false;
  const sprites = {};
  // A soft round dot of a colour, drawn once and reused (much faster than drawing gradients every frame).
  function sprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.55)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (sprites[rgb] = c);
  }
  // A soft disc with a brighter rim, like an out-of-focus light seen through a lens.
  function bokehSprite(rgb) {
    const key = 'b' + rgb;
    if (sprites[key]) return sprites[key];
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, `rgba(${rgb},.55)`); gr.addColorStop(0.8, `rgba(${rgb},.7)`); gr.addColorStop(0.92, `rgba(${rgb},.9)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fill();
    return (sprites[key] = c);
  }

  function setupCanvas() {
    const host = document.getElementById('scenes');
    canvas = document.createElement('canvas');
    canvas.className = 'fx-particles';
    host.appendChild(canvas);
    ctx = canvas.getContext('2d');
    // Film grain: a small tile of random noise, made once, that jumps around 12 times a second.
    const n = document.createElement('canvas'); n.width = n.height = 160;
    const g = n.getContext('2d'), img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0);
    el('fx-grain', host).style.backgroundImage = `url(${n.toDataURL()})`;
    resize();
  }
  function resize() {
    if (!canvas) return;
    dpr = Math.min(1.5, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    attached.forEach(place);
  }

  // Make a fresh particle for the current mode. Positions are fractions of the screen;
  // z is how close it is to the camera (near ones are bigger, faster and move more with the camera).
  function spawn(p, fresh) {
    const a = current, z = 0.25 + Math.random() * 0.9;
    p.z = z; p.ph = Math.random() * 6.28; p.tw = 0.5 + Math.random() * 1.5;
    p.x = Math.random(); p.y = Math.random(); p.life = 0;
    if (mode === 'dust') {
      p.size = (0.8 + Math.random() * 1.8) * (0.6 + z); p.rgb = '255,246,225'; p.a = 0.5 + Math.random() * 0.5;
      // A few big, blurry motes right in front of the lens.
      if (Math.random() < 0.08) { p.z = 1.4; p.size = 7 + Math.random() * 8; p.a = 0.12; }
    } else if (mode === 'pollen') {
      p.size = (1.2 + Math.random() * 2.4) * (0.6 + z); p.rgb = Math.random() < 0.7 ? '255,252,238' : '255,236,170'; p.a = 0.55 + Math.random() * 0.4;
      if (Math.random() < 0.1) { p.z = 1.5; p.size = 9 + Math.random() * 9; p.a = 0.14; }
    } else if (mode === 'embers') {
      // Embers start in the fire and rise; a fresh one starts at the bottom of its life.
      const [fx, fy] = toScreen(a.scene, 680, 520);
      p.x = fx + (Math.random() - 0.5) * 0.08; p.y = fy - Math.random() * 0.04;
      p.vy = -(0.05 + Math.random() * 0.09); p.max = 1.6 + Math.random() * 2.4;
      p.size = 1 + Math.random() * 2.2; p.rgb = Math.random() < 0.5 ? '255,170,60' : '255,110,40'; p.a = 0.9; p.z = 0.5;
      if (!fresh) p.life = Math.random() * p.max; // spread out the first batch
    } else if (mode === 'bokeh' || mode === 'lights') {
      const pal = mode === 'bokeh' ? ['255,90,216', '90,216,255', '255,242,168', '160,120,255', '255,140,90'] : ['255,70,55', '255,180,90', '255,230,170', '120,170,255'];
      p.rgb = pal[Math.floor(Math.random() * pal.length)];
      p.size = 18 + Math.random() * 40; p.a = 0.05 + Math.random() * 0.1; p.z = 1.2;
      if (mode === 'lights') { p.y = 0.25 + Math.random() * 0.5; p.size = 14 + Math.random() * 30; }
    }
    return p;
  }

  function countFor(m) {
    const small = Math.min(W, H) < 600 ? 0.6 : 1; // fewer on phones
    return Math.round(({ dust: 60, pollen: 40, embers: 26, bokeh: 16, lights: 12 }[m] || 0) * small);
  }

  function show(scene) {
    if (!canvas) setupCanvas();
    current = scene ? attached.find((a) => a.scene === scene) || null : null;
    mode = current ? current.look.mode : null;
    parts = [];
    for (let i = 0; i < countFor(mode); i++) parts.push(spawn({}, false));
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (current && !document.hidden) {
      const L = current.look, lx = current.lx, ly = current.ly, reach = L.reach;
      ctx.globalCompositeOperation = 'lighter'; // light adds up, like real light
      // Lens flare: ghost circles on the line from the sun through the middle of the screen.
      // The sun sits on the far background, so the flare shifts as the camera moves.
      if (L.flare) {
        const sx = lx * W - cam.x * 0.12 * 40, sy = ly * H - cam.y * 0.12 * 24, cx = W / 2, cy = H / 2;
        const pulse = 0.85 + 0.15 * Math.sin(t * 0.7);
        [[0.35, 26, '255,210,150', 0.1], [0.62, 12, '160,220,255', 0.14], [0.9, 48, '255,190,120', 0.06], [1.25, 20, '200,160,255', 0.09], [1.6, 70, '150,210,255', 0.045]].forEach(([k, s, rgb, al]) => {
          const x = sx + (cx - sx) * k * 2, y = sy + (cy - sy) * k * 2, size = s * Math.min(W, H) / 700;
          ctx.globalAlpha = al * pulse;
          ctx.drawImage(bokehSprite(rgb), x - size, y - size, size * 2, size * 2);
        });
      }
      for (const p of parts) {
        // Each kind of particle moves its own way.
        if (mode === 'dust') {
          // Dust hangs in the air: tiny slow drifts, mostly sinking, swirling now and then.
          p.x += (Math.sin(t * 0.31 * p.tw + p.ph) * 0.004 + 0.0015) * dt * p.z;
          p.y += (Math.cos(t * 0.23 * p.tw + p.ph * 1.3) * 0.004 + 0.002) * dt * p.z;
        } else if (mode === 'pollen') {
          // Pollen and seeds ride the breeze, which comes in gusts.
          const gust = 0.5 + 0.5 * Math.sin(t * 0.25) * Math.sin(t * 0.09 + 1);
          p.x += (0.006 + gust * 0.018) * dt * p.z;
          p.y += (Math.sin(t * 0.6 * p.tw + p.ph) * 0.01 - 0.002) * dt * p.z;
        } else if (mode === 'embers') {
          // Embers ride the hot air: up fast, wandering side to side, cooling and fading.
          p.life += dt;
          if (p.life > p.max) { spawn(p, true); continue; }
          p.y += p.vy * dt; p.vy *= 1 - 0.25 * dt;
          p.x += Math.sin(t * 2.2 * p.tw + p.ph) * 0.012 * dt;
        } else {
          p.x += Math.sin(t * 0.1 * p.tw + p.ph) * 0.003 * dt;
          p.y += Math.cos(t * 0.13 * p.tw + p.ph) * 0.003 * dt;
        }
        // Wrap around the screen edges.
        if (p.x < -0.05) p.x += 1.1; else if (p.x > 1.05) p.x -= 1.1;
        if (p.y < -0.05) p.y += 1.1; else if (p.y > 1.05) p.y -= 1.1;
        // Parallax: near particles slide more when the camera moves.
        const px = p.x * W - cam.x * p.z * 40, py = p.y * H - cam.y * p.z * 24;
        let a = p.a;
        if (mode === 'dust' || mode === 'pollen') {
          // Particles light up when they float through the light, and nearly vanish in shadow.
          const dx = (p.x - lx) * W, dy = (p.y - ly) * H, d = Math.sqrt(dx * dx + dy * dy) / (reach * Math.max(W, H));
          a *= 0.12 + 0.88 * Math.max(0, 1 - d) * Math.max(0, 1 - d);
          a *= 0.65 + 0.35 * Math.sin(t * p.tw * 1.7 + p.ph); // they twinkle as they turn
        } else if (mode === 'embers') {
          const k = p.life / p.max;
          a *= Math.min(1, p.life * 6) * (1 - k) * (0.7 + 0.3 * Math.sin(t * 13 + p.ph)); // fade in, cool down, sparkle
        } else if (L.beat) {
          a *= 1 + 0.8 * Math.exp(-((t % 0.48) / 0.12)); // the lights throb with the music
        } else {
          a *= 0.7 + 0.3 * Math.sin(t * 0.8 * p.tw + p.ph);
        }
        if (a <= 0.003) continue;
        ctx.globalAlpha = Math.min(1, a);
        const s = p.size * (H / 900 + 0.3), img = (mode === 'bokeh' || mode === 'lights') ? bokehSprite(p.rgb) : sprite(p.rgb);
        ctx.drawImage(img, px - s, py - s, s * 2, s * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // "Reduce motion": draw one still frame and stop.
    if (calm) { running = false; return; }
    if (document.hidden) setTimeout(() => frame(performance.now()), 250); else requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  window.LIFLE_FX = { attach, show, follow: (c) => { cam = c; } };
})();
