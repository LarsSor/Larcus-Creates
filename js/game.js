/*
  GAME LOGIC
  ----------
  Sections, in order:
    1. Helpers (random numbers, noise, colours)
    2. Sound
    3. Menu
    4. Questions deck
    5. The world: two mine shafts dropping through layers of caves
    6. Painting the world into pixel-art tiles
    7. Match flow: answering, dropping, ore, creatures, bot, timer
    8. Drawing each frame: cages, creatures, light and dark, mouse lantern
    9. Results
  Look and names come from js/theme.js; questions from js/questions.js.
*/
(function () {
  'use strict';
  var T = window.THEME;
  var Q = window.QUESTIONS;

  /* ================= 1. Helpers ================= */
  var $ = function (s) { return document.querySelector(s); };
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  // Slow start, very fast middle, soft landing: the "swoosh" of every dash.
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  // Same inputs always give the same "random" number 0..1 (keeps rocks in place).
  function hash(x, y, s) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // Smooth random hills 0..1.
  function noise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // Seeded random generator: the same seed builds the same world.
  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function weighted(list, r) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].weight;
    r = (r === undefined ? Math.random() : r) * total;
    for (i = 0; i < list.length; i++) { r -= list[i].weight; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  // shade(hex, -0.3) = 30% darker, shade(hex, 0.3) = 30% lighter.
  function shade(hex, k) {
    var c = rgb(hex), f = k < 0 ? 0 : 255; k = Math.abs(k);
    return 'rgb(' + Math.round(lerp(c[0], f, k)) + ',' + Math.round(lerp(c[1], f, k)) + ',' + Math.round(lerp(c[2], f, k)) + ')';
  }
  function layerIndexAt(y) {
    var idx = 0;
    for (var i = 0; i < T.layers.length; i++) if (y >= T.layers[i].from) idx = i;
    return idx;
  }
  function layerAt(y) { return T.layers[layerIndexAt(y)]; }
  function has(L, f) { return !!L.features && L.features.indexOf(f) >= 0; }
  function darkAt(y) { return clamp((y - 3) / T.world.darkDepth, 0, 1) * T.world.maxDark; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================= 2. Sound (tiny synth beeps, no files) ================= */
  var Sfx = {
    ctx: null, on: true,
    out: function () {
      if (!this.on) return null;
      try { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      return this.ctx;
    },
    tone: function (freq, dur, type, vol, delay, toFreq) {
      var c = this.out(); if (!c) return;
      try {
        var t = c.currentTime + (delay || 0);
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
        if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
        g.gain.setValueAtTime(vol || 0.04, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
      } catch (e) { /* sound is optional */ }
    },
    right: function () { this.tone(520, 0.1, 'square'); this.tone(780, 0.14, 'square', 0.04, 0.08); },
    dash: function () { this.tone(160, 0.35, 'sawtooth', 0.018, 0, 700); this.tone(90, 0.4, 'triangle', 0.04, 0, 220); },
    wrong: function () { this.tone(140, 0.3, 'sawtooth', 0.05); this.tone(70, 0.4, 'triangle', 0.06, 0.05); },
    ore: function () { this.tone(1100 + Math.random() * 500, 0.07, 'sine', 0.025); },
    fight: function () { this.tone(220, 0.06, 'triangle', 0.06); this.tone(330, 0.06, 'triangle', 0.05, 0.07); },
    win: function () { [523, 784].forEach(function (f, i) { Sfx.tone(f, 0.12, 'square', 0.04, i * 0.08); }); },
    layer: function () { [392, 523, 659].forEach(function (f, i) { Sfx.tone(f, 0.18, 'triangle', 0.05, i * 0.1); }); },
    tick: function () { this.tone(880, 0.05, 'sine', 0.03); },
    end: function () { [523, 659, 784, 1046].forEach(function (f, i) { Sfx.tone(f, 0.25, 'square', 0.04, i * 0.13); }); }
  };

  /* ================= 3. Menu ================= */
  var settings = { opponent: 'bot', match: 'timed-90', category: 'mixed', difficulty: 'normal' };
  document.title = T.gameTitle + ' - quiz cave race';
  $('#title').textContent = T.gameTitle;
  $('#tagline').textContent = T.tagline;

  document.querySelectorAll('.group').forEach(function (g) {
    g.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach(function (x) { x.classList.remove('sel'); });
      b.classList.add('sel');
      settings[g.dataset.group] = b.dataset.value;
      refreshMenu();
    });
  });
  function refreshMenu() {
    var local = settings.opponent === 'local';
    $('#opt-bot').classList.toggle('hidden', local);
    $('#name2').classList.toggle('hidden', !local);
    $('#controls-hint').textContent = local
      ? 'Player 1 answers with keys 1 2 3 4, Player 2 with 7 8 9 0 (or tap the buttons). Your mouse is a lantern.'
      : 'Answer with keys 1 2 3 4, or click / tap. Move your mouse to shine your lantern into the dark.';
  }
  refreshMenu();
  $('#start').addEventListener('click', startMatch);
  $('#again').addEventListener('click', startMatch);
  $('#to-menu').addEventListener('click', toMenu);
  $('#quit').addEventListener('click', toMenu);
  $('#mute').addEventListener('click', function () {
    Sfx.on = !Sfx.on; this.textContent = 'Sound: ' + (Sfx.on ? 'on' : 'off');
  });

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('#' + id).classList.add('active');
  }
  function toMenu() { match = null; show('menu'); }

  /* ================= 4. Questions deck ================= */
  // Both players get the SAME questions in the same order, so it's fair.
  function makeDeck(category) {
    var list = [], pool = [];
    function nextTrivia() {
      if (!pool.length) pool = shuffle(Q.trivia);
      return pool.pop();
    }
    return function get(i) {
      while (list.length <= i) {
        var n = list.length, raw;
        var useMath = category === 'math' || (category === 'mixed' && Math.random() < 0.45);
        raw = useMath ? Q.makeMath(1 + Math.floor(n / 4)) : nextTrivia();
        var order = shuffle([0, 1, 2, 3]);
        list.push({ text: raw.q, choices: order.map(function (k) { return raw.a[k]; }), correct: order.indexOf(0) });
      }
      return list[i];
    };
  }

  /* ================= 5. The world ================= */
  /*
    Everything is pixel art. World units are "big pixels" (px): y = 0 is the
    grass and y grows downward; PXM pixels make one meter of depth.
    Two mine shafts go straight down, one per explorer, at SHAFT_X[0] and
    SHAFT_X[1]. Rock, caves, tunnels and decorations are worked out pixel by
    pixel from the world seed, one 128 x 128 tile at a time, and cached.
    Each match gets a new seed, so a new map.
  */
  var PXM = T.world.pxPerMeter;
  var TS = 128, PAD = 10, TW = TS + PAD * 2;
  var SHAFT_X = [-32, 32], SHW = 11;           // shaft centres and half width
  var CROSS_H = 22, TUN_H = 13, BAND = 70;     // tunnel heights; one side tunnel per BAND px
  var ROCK = 0, SKY = 1, CAVE = 2, SHAFT = 3, TUN = 4;
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function mod(a, n) { return ((a % n) + n) % n; }
  function bay(x, y) { return (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }
  var world = null;

  var C = T.colors;
  var WOOD = rgb(C.beam), WOOD_D = rgb(C.beamDark), RAIL = rgb(C.rail), ROPE = C.rope;
  var GRASS = rgb(C.grass), GRASS_D = rgb(C.grassDark), SKY0 = rgb(C.sky[0]), SKY1 = rgb(C.sky[1]);
  var MOUNT = rgb(C.mountain), HILL = rgb(C.hill), PINE = rgb(C.pine);
  var WATER = rgb(C.water), LAVA = rgb(C.lava), LAVA_HI = rgb('#ffd23f'), LAVA_D = rgb('#b3261a');
  var BONECOL = rgb('#e8dcc0'), ROOT = rgb('#3b2414'), FLAME = rgb('#ffcf5a'), METAL = rgb('#3a3d44');
  var WHITE = [255, 255, 255], CART = rgb('#7a4a2a'), SNOW = rgb('#eef4ff'), ROOF = rgb('#8e3b2a');
  var RSH = [0.6, 0.76, 0.9, 1.04];
  var BONE = ['X.....X', 'XXXXXXX', 'X.....X'];
  var CARTSPR = ['.o.oo.oo.o.', 'MMMMMMMMMMM', '.MmmmmmmmM.', '.MmmmmmmmM.', '..MMMMMMM..', '..k.....k..'];

  var LAY = T.layers.map(function (L, i) {
    var next = T.layers[i + 1];
    return {
      L: L, i: i, top: rgb(L.top), bot: rgb(L.bottom), speck: rgb(L.speck),
      glow: L.glow ? rgb(L.glow) : null, kind: L.glowKind || '',
      y0: L.from * PXM, y1: next ? next.from * PXM : L.from * PXM + 900,
      roots: has(L, 'roots'), bones: has(L, 'bones'), tites: has(L, 'stalactites'),
      mites: has(L, 'stalagmites'), shrooms: has(L, 'mushrooms'), crystals: has(L, 'crystals'),
      ruins: has(L, 'ruins'), lava: L.pool === 'lava',
      minerals: L.minerals.map(function (m) { return { m: m, c: rgb(m.color), w: m.weight }; })
    };
  });
  // Which layer a pixel is in (the borders between layers are wavy).
  function layerIdxPx(x, y) {
    var i = LAY.length - 1;
    while (i > 0 && y < LAY[i].y0 + (noise(x / 37, i * 7.3, 91) - 0.5) * 16) i--;
    return i;
  }
  function pickMineral(Ld, r) {
    var tot = 0, k;
    for (k = 0; k < Ld.minerals.length; k++) tot += Ld.minerals[k].w;
    r *= tot;
    for (k = 0; k < Ld.minerals.length; k++) { r -= Ld.minerals[k].w; if (r <= 0) return Ld.minerals[k]; }
    return Ld.minerals[0];
  }
  // The grass line: flat around the mine, gentle bumps further out.
  function groundY(x) {
    var far = clamp((Math.abs(x) - 95) / 40, 0, 1);
    return Math.round((noise(x / 34, 0.5, 3) - 0.5) * 14 * far);
  }

  function makeWorld(seed) {
    var r = rng(seed), W = T.world, w = { seed: seed, ores: [], foes: [] }, y;
    // Ore chunks in the shaft walls. Both shafts get the same list, so it's fair.
    for (y = 9 * PXM; y < 4000 * PXM; y += lerp(W.oreSpacing[0], W.oreSpacing[1], r()) * PXM) {
      var Ld = LAY[layerIndexAt(y / PXM)];
      w.ores.push({ y: Math.round(y), side: r() < 0.5 ? -1 : 1, mm: pickMineral(Ld, r()), big: r() < 0.3, got: [false, false], tw: r() });
    }
    // Creatures waiting in the tunnels that join the two shafts.
    for (y = 26 * PXM; y < 4000 * PXM; y += lerp(W.foeSpacing[0], W.foeSpacing[1], r()) * PXM) {
      var L = T.layers[layerIndexAt(y / PXM)];
      w.foes.push({ y: Math.round(y), type: T.creatures[L.creatures[Math.floor(r() * L.creatures.length)]], claimed: -1, at: 0, ph: r() * 6 });
    }
    return w;
  }

  // A side tunnel (with rails and timber) leading off the outer wall of a shaft.
  function sideTunnel(si, band) {
    var s = world.seed;
    if (band < 1 || hash(si, band, s + 11) > 0.62) return null;
    var side = si === 0 ? -1 : 1, x0 = SHAFT_X[si] + side * SHW;
    var len = 34 + Math.floor(hash(si, band, s + 13) * 120);
    return {
      kind: 'tun', side: side, x0: x0, len: len, x1: x0 + side * len,
      y: band * BAND + 16 + Math.floor(hash(si, band, s + 12) * (BAND - 24)),
      cart: hash(si, band, s + 14) < 0.5 ? Math.floor(16 + hash(si, band, s + 15) * (len - 30)) : -1,
      ore: pickMineral(LAY[layerIndexAt(band * BAND / PXM)], hash(si, band, s + 16)).c
    };
  }
  // Old natural caves that open onto the surface, away from the mine.
  var ENTRANCES = [[-150, -4, -126, 26, 10], [-126, 26, -96, 48, 9], [-96, 48, -110, 80, 8],
                   [160, -4, 132, 30, 10], [132, 30, 104, 44, 8]];
  function segD2(x, y, e) {
    var dx = e[2] - e[0], dy = e[3] - e[1], u = clamp(((x - e[0]) * dx + (y - e[1]) * dy) / (dx * dx + dy * dy), 0, 1);
    var px = e[0] + dx * u - x, py = e[1] + dy * u - y;
    return px * px + py * py;
  }

  // What is at pixel (x, y)? cx holds the tunnels near this tile; cx.hit
  // gets the index of the tunnel the pixel belongs to.
  function openType(x, y, cx) {
    if (y < groundY(x)) return SKY;
    if (y >= 0 && (Math.abs(x - SHAFT_X[0]) <= SHW || Math.abs(x - SHAFT_X[1]) <= SHW)) return SHAFT;
    var k, t, s = world.seed;
    for (k = 0; k < cx.items.length; k++) {
      t = cx.items[k];
      if (t.kind === 'foe') {
        if (y <= t.y && y > t.y - CROSS_H && x > SHAFT_X[0] && x < SHAFT_X[1]) { cx.hit = k; return TUN; }
        continue;
      }
      var u = (x - t.x0) * t.side;
      if (y <= t.y && y > t.y - TUN_H && u >= 0 && u <= t.len) { cx.hit = k; return TUN; }
      var ex = x - (t.x1 + t.side * 6), ey = y - (t.y - 8);
      if (ex * ex + ey * ey * 1.7 < 150 + (noise(x / 5, y / 5, 7) - 0.5) * 110) return CAVE;
    }
    for (k = 0; k < ENTRANCES.length; k++) {
      var rr = ENTRANCES[k][4] + (noise(x / 6, y / 6, 8) - 0.5) * 5;
      if (segD2(x, y, ENTRANCES[k]) < rr * rr) return CAVE;
    }
    if (y < 12) return ROCK;
    var shallow = Math.max(0, (40 - y) / 40) * 0.1;
    var n = noise(x / 62, y / 34, s + 1) * 0.62 + noise(x / 21, y / 14, s + 2) * 0.38;
    if (n > 0.63 + shallow - Math.min(0.05, y / PXM / 8000)) return CAVE;
    if (Math.abs(noise(x / 44, y / 28, s + 3) - 0.5) < 0.026 - shallow * 0.2) return CAVE;
    return ROCK;
  }

  /* ================= 6. Painting tiles, pixel by pixel ================= */
  var tiles = new Map();
  var PC = [0, 0, 0], BASE = [0, 0, 0], EM = 0;
  function setc(c, k) { PC[0] = c[0] * k; PC[1] = c[1] * k; PC[2] = c[2] * k; }
  function setb(k) { setc(BASE, k); }
  function mixc(a, b2, t) { PC[0] = lerp(a[0], b2[0], t); PC[1] = lerp(a[1], b2[1], t); PC[2] = lerp(a[2], b2[2], t); }

  function genTile(tx, ty) {
    var X0 = tx * TS - PAD, Y0 = ty * TS - PAD, s = world.seed;
    var cv = document.createElement('canvas'); cv.width = TS; cv.height = TS;
    var g = cv.getContext('2d');
    var tile = { cv: cv, lights: [], roam: [], spark: [], tx: tx, ty: ty };
    var cx = { items: [], hit: -1 }, k, i, j;
    world.foes.forEach(function (f) { if (f.y >= Y0 - 2 && f.y - CROSS_H <= Y0 + TW) cx.items.push({ kind: 'foe', y: f.y }); });
    for (var band = Math.floor((Y0 - 30) / BAND); band <= Math.floor((Y0 + TW + 30) / BAND); band++)
      for (var si = 0; si < 2; si++) { var tn = sideTunnel(si, band); if (tn) cx.items.push(tn); }

    var n = TW * TW, open = new Uint8Array(n), tid = new Int16Array(n);
    for (j = 0; j < TW; j++) for (i = 0; i < TW; i++) {
      k = j * TW + i; cx.hit = -1;
      open[k] = openType(X0 + i, Y0 + j, cx);
      tid[k] = cx.hit;
    }
    // How far each open pixel is from the rock above (up) and below (dn).
    var up = new Uint8Array(n), dn = new Uint8Array(n), run;
    for (i = 0; i < TW; i++) {
      run = 40;
      for (j = 0; j < TW; j++) { k = j * TW + i; if (open[k] === ROCK) run = 0; else { up[k] = run; run = Math.min(run + 1, 40); } }
      run = 40;
      for (j = TW - 1; j >= 0; j--) { k = j * TW + i; if (open[k] === ROCK) run = 0; else { dn[k] = run; run = Math.min(run + 1, 40); } }
    }

    var img = g.createImageData(TS, TS), D = img.data;
    var emit = new Float32Array(64 * 3);
    for (j = PAD; j < PAD + TS; j++) {
      var y = Y0 + j;
      for (i = PAD; i < PAD + TS; i++) {
        var x = X0 + i, o, b = bay(x, y);
        k = j * TW + i; o = open[k]; EM = 0;
        if (o === SKY) skyPix(x, y, b);
        else {
          var Ld = LAY[layerIdxPx(x, Math.max(0, y))];
          mixc(Ld.top, Ld.bot, clamp((y - Ld.y0) / (Ld.y1 - Ld.y0), 0, 1));
          BASE[0] = PC[0]; BASE[1] = PC[1]; BASE[2] = PC[2];
          if (o === ROCK) rockPix(x, y, k, open, Ld, b, s, tile);
          else if (o === SHAFT) shaftPix(x, y, s, tile);
          else if (o === TUN) tunPix(x, y, cx.items[tid[k]], b, s, tile);
          else cavePix(x, y, k, open, up[k], dn[k], Ld, b, s, dn);
        }
        var q = ((j - PAD) * TS + (i - PAD)) * 4;
        D[q] = PC[0]; D[q + 1] = PC[1]; D[q + 2] = PC[2]; D[q + 3] = 255;
        if (EM) {
          var c = (((j - PAD) >> 4) << 3) | ((i - PAD) >> 4);
          emit[c * 3] += EM; emit[c * 3 + 1] += x * EM; emit[c * 3 + 2] += y * EM;
        }
      }
    }
    g.putImageData(img, 0, 0);
    // Glowing pixels (lava, crystals, moss, runes) become light sources.
    for (k = 0; k < 64; k++) {
      var w = emit[k * 3];
      if (w > 1.5) tile.lights.push({ x: emit[k * 3 + 1] / w, y: emit[k * 3 + 2] / w, r: 12 + Math.min(26, Math.sqrt(w) * 2.6), i: Math.min(0.75, 0.18 + w * 0.012), f: 1 });
    }
    spawnRoamers(tile, X0, Y0, open, s);
    return tile;
  }

  function skyPix(x, y, b) {
    var si, sx, ry;
    // Headframes: the wooden towers over each shaft.
    for (si = 0; si < 2; si++) {
      sx = SHAFT_X[si]; ry = -y;
      if (ry > 0 && ry <= 47 && Math.abs(x - sx) <= 16) {
        var lx = sx - 15 + ry * 10 / 44, rx = sx + 15 - ry * 10 / 44;
        if (ry <= 44 && (Math.abs(x - lx) < 1 || Math.abs(x - rx) < 1)) return setc(WOOD_D, 1);
        if (ry <= 44 && ry % 11 === 5 && x > lx && x < rx) return setc(WOOD, 1.05);
        if (ry <= 40 && ry % 11 > 5 && Math.abs((x - lx) - (ry % 11 - 5) * 2.6) < 0.8 && x < rx) return setc(WOOD_D, 0.8);
        if (ry >= 44 && Math.abs(x - sx) <= 8) return setc(WOOD, ry === 47 ? 1.2 : 0.85);
      }
    }
    // Little mine sheds beside the towers.
    var ax = Math.abs(x);
    if (ax >= 56 && ax <= 82 && y >= -16) {
      var cxs = 69, dxs = Math.abs(ax - cxs);
      if (y < -10) { if (-y - 10 <= 6 - dxs * 6 / 14) return setc(ROOF, (y + 16) % 2 ? 0.85 : 1); }
      else if (ax >= 58 && ax <= 80) {
        if (dxs <= 2 && y >= -6) return setc(METAL, 0.8);                                // door
        if (ax >= 74 && ax <= 76 && y >= -8 && y <= -6) return setc(FLAME, 0.9);         // window
        return setc(WOOD, ((ax >> 1) & 1) ? 0.9 : 0.75);
      }
    }
    // Pine trees, away from the mine.
    if (ax > 100) {
      var tg = Math.floor(x / 9);
      if (hash(tg, 1, 5) < 0.55) {
        var tcx = tg * 9 + 4, th = 9 + Math.floor(hash(tg, 2, 5) * 10), base = groundY(tcx), ty = y - (base - th);
        if (ty >= 0 && y < base) {
          if (y >= base - 2) { if (x === tcx) return setc(WOOD_D, 1); }
          else {
            var half = Math.floor(ty * 0.38) - ((ty % 4) < 1 ? 1 : 0);
            if (Math.abs(x - tcx) <= half || (ty === 0 && x === tcx)) return setc(PINE, x < tcx ? 1.35 : 1);
          }
        }
      }
    }
    var hh = 4 + noise(x / 27, 2.2, 6) * 18;
    if (y > -hh) return setc(HILL, y < -hh + 1.5 ? 1.25 : (b < 0.3 ? 0.85 : 1));
    var mh = 20 + noise(x / 60, 0.3, 5) * 36 + (noise(x / 17, 0.7, 5) - 0.5) * 8;
    if (y > -mh) {
      if (y < -mh + 3 && mh > 44) return setc(SNOW, 1);
      var mh2 = 20 + noise((x + 1) / 60, 0.3, 5) * 36 + (noise((x + 1) / 17, 0.7, 5) - 0.5) * 8;
      return setc(MOUNT, mh2 > mh ? 1.1 : 0.85);
    }
    if (y < -66 && y > -210) {
      var cn = noise(x / 30, y / 10, 77) * 0.7 + noise(x / 9, y / 5, 78) * 0.3;
      if (cn > 0.68) return setc(WHITE, cn > 0.73 ? 1 : 0.86);
    }
    var t = clamp((y + 210) / 210, 0, 1), qt = Math.floor(t * 7 + b - 0.5) / 7;
    mixc(SKY0, SKY1, clamp(qt, 0, 1));
  }

  function rockPix(x, y, k, open, Ld, b, s, tile) {
    var d = y - groundY(x);
    if (d < 3 && y < 30) {                                       // the grass
      if (d < 2) return setc(b < 0.5 ? GRASS : GRASS_D, d === 0 ? 1.15 : 1);
      return setc(b < 0.5 ? GRASS_D : BASE, 0.75);
    }
    var cxl, cyl, dx, dy;
    // Ore nuggets everywhere in the rock: cheap ones up top, gems deeper down.
    cxl = Math.floor(x / 11); cyl = Math.floor(y / 11);
    if (hash(cxl, cyl, s + 30) < 0.15) {
      var ox = cxl * 11 + 3 + Math.floor(hash(cxl, cyl, s + 31) * 5), oy = cyl * 11 + 3 + Math.floor(hash(cxl, cyl, s + 32) * 5);
      dx = x - ox; dy = y - oy;
      var ad = Math.abs(dx) + Math.abs(dy);
      if (ad <= 1 || (ad === 2 && hash(x, y, s + 33) < 0.55)) {
        var mm = pickMineral(LAY[layerIdxPx(ox, oy)], hash(cxl, cyl, s + 34));
        setc(mm.c, (dx === -1 && dy === -1) || (dx === 0 && dy === -1) ? 1.45 : dy > 0 ? 0.72 : 1);
        if (dx === 0 && dy === 0 && mm.m.value >= 30) tile.spark.push(x, y);
        if (mm.m.value >= 100) EM = 0.3;
        return;
      }
    }
    // Crystal clusters, magma veins and roots.
    if (Ld.kind === 'crystal' || Ld.kind === 'rune') {
      cxl = Math.floor(x / 23); cyl = Math.floor(y / 19);
      if (hash(cxl, cyl, s + 35) < 0.16) {
        dx = x - (cxl * 23 + 11); dy = y - (cyl * 19 + 9);
        if (Math.abs(dx) * 2 + Math.abs(dy) <= 4) { setc(Ld.glow, dx === 0 ? 1.15 : 0.8); EM = 0.9; return; }
      }
    }
    if (Ld.kind === 'magma') {
      var mv = Math.abs(noise(x / 26, y / 22, s + 60) - 0.5);
      if (mv < 0.008) { setc(b < 0.5 ? LAVA : LAVA_HI, 1); EM = 1.2; return; }
      if (mv < 0.018) { mixc(BASE, Ld.glow, 0.35); return; }
    }
    if (Ld.roots && y < 26 * PXM) {
      var gx = Math.floor(x / 15);
      if (hash(gx, 1, s + 50) < 0.55) {
        var len = 14 + hash(gx, 2, s + 50) * 70;
        var rx = gx * 15 + 7 + Math.round(Math.sin(y / 6 + gx) * 1.6 + (noise(gx * 3.1, y / 10, s + 51) - 0.5) * 6);
        if (x === rx && y < len) return setc(ROOT, 1.2 - y / len * 0.4);
      }
    }
    if (Ld.bones) {
      cxl = Math.floor(x / 37); cyl = Math.floor(y / 29);
      if (hash(cxl, cyl, s + 40) < 0.2) {
        dx = x - (cxl * 37 + 10 + Math.floor(hash(cxl, cyl, s + 41) * 16));
        dy = y - (cyl * 29 + 8 + Math.floor(hash(cxl, cyl, s + 42) * 12));
        if (dy >= 0 && dy < 3 && dx >= 0 && dx < 7 && BONE[dy].charAt(dx) === 'X') return setc(BONECOL, dy === 0 ? 1.05 : 0.85);
      }
    }
    // Plain rock: layered strata with cracks...
    var v = noise(x * 0.055 + y * 0.1, y * 0.03 - x * 0.01, s + 5) * 0.72 + hash(x >> 1, y >> 1, s + 6) * 0.28;
    var m = RSH[clamp(Math.floor(v * 4 + (b - 0.5) * 0.9), 0, 3)];
    if (mod(y * 0.32 + x * 0.14 + noise(x / 18, y / 18, s + 7) * 8, 9) < 0.9) m *= 0.72;
    // ...lit along the edges where it meets a cave.
    var aU = open[k - TW] !== ROCK, aD = open[k + TW] !== ROCK;
    if (aU) {
      if (Ld.kind === 'moss' && noise(x / 7, y / 7, s + 20) > 0.45) { setc(Ld.glow, 0.85); EM = 0.5; return; }
      m = Math.max(m, 1) * 1.32;
    } else if (open[k - 2 * TW] !== ROCK) m *= 1.16;
    else if (aD) m *= 0.48;
    else if (open[k - 1] !== ROCK || open[k + 1] !== ROCK) m *= 1.22;
    else if (open[k - 2] !== ROCK || open[k + 2] !== ROCK) m *= 1.1;
    if (hash(x, y, s + 8) < 0.025) return setc(Ld.speck, 0.95);
    setb(m);
  }

  function shaftPix(x, y, s, tile) {
    var sx = x < 0 ? SHAFT_X[0] : SHAFT_X[1], dx = x - sx, ax = Math.abs(dx);
    if (ax >= SHW - 1) return setc(ax === SHW ? WOOD_D : WOOD, (y % 24) < 3 ? 1.1 : (((y >> 2) & 1) ? 0.85 : 0.95));
    var by = y % 24;
    if (by < 3) return setc(WOOD, by === 0 ? 1.15 : by === 2 ? 0.6 : 0.9);       // cross beams
    if (ax === 8) return setc(RAIL, y % 6 === 0 ? 0.55 : 0.85);                     // guide rails
    // Lanterns hung on the lining.
    var ly = y % 72, lside = (Math.floor(y / 72) & 1) ? 1 : -1, lx = sx + lside * (SHW - 4);
    if (y > 20 && ly >= 36 && ly <= 39 && Math.abs(x - lx) <= 1) {
      if (ly === 36 || ly === 39) return setc(METAL, 1);
      if (x === lx && ly === 37) tile.lights.push({ x: x, y: y, r: 34, i: 0.8, f: 1 });
      EM = 0.2;
      return setc(FLAME, x === lx ? 1.2 : 0.85);
    }
    // Back wall: dark planks.
    var seam = ((dx + 64) % 4) === 0, knot = hash(x >> 2, y >> 3, s + 99);
    setc(WOOD_D, seam ? 0.3 : (0.45 + knot * 0.12) * (y < 8 ? 1.2 : 1));
  }

  function tunPix(x, y, it, b, s, tile) {
    var foe = it.kind === 'foe', H = foe ? CROSS_H : TUN_H, fy = it.y - y;
    var u = foe ? x - SHAFT_X[0] - SHW : (x - it.x0) * it.side;
    if (fy === 0) return setc(WOOD_D, (x & 3) < 2 ? 0.95 : 0.5);                  // sleepers
    if (fy === 1) return setc(RAIL, 1.05);                                         // rail
    if (fy >= H - 2) return setc(WOOD, fy === H - 1 ? 0.7 : 1.05);                // lintel
    if (u % 14 < 2 && u > 1) return setc(WOOD, u % 14 === 0 ? 1.1 : 0.72);        // posts
    if (Math.floor(u / 14) % 3 === 1 && u % 14 === 7 && fy >= H - 5 && fy <= H - 3) {
      if (fy === H - 4) tile.lights.push({ x: x, y: y, r: 26, i: 0.7, f: 1 });
      EM = 0.2;
      return setc(fy === H - 3 ? METAL : FLAME, 1);
    }
    if (!foe && it.cart >= 0 && u >= it.cart && u < it.cart + 11 && fy >= 2 && fy <= 7) {
      var ch = CARTSPR[7 - fy].charAt(u - it.cart);
      if (ch === 'o') return setc(it.ore, b < 0.5 ? 1.1 : 0.85);
      if (ch === 'M') return setc(RAIL, 0.8);
      if (ch === 'm') return setc(CART, 1);
      if (ch === 'k') return setc(METAL, 0.6);
    }
    setb((hash(x >> 1, y >> 1, s + 97) < 0.3 ? 0.34 : 0.28) * (fy > H - 5 ? 0.8 : 1));
  }

  function cavePix(x, y, k, open, u, d, Ld, b, s, dn) {
    var g, c0, L, wdt;
    // Water or lava lying on flat stretches of floor.
    if (d <= 2 && y > 14 && dn[k - 2] === d && dn[k + 2] === d && dn[k - 1] === d && dn[k + 1] === d) {
      if (noise(x / 38, y / 30, s + 70) > (Ld.lava ? 0.42 : 0.56)) {
        if (Ld.lava) { EM = 1.5; return setc(d === 2 ? (b < 0.6 ? LAVA_HI : LAVA) : (noise(x / 4, y / 3, s + 71) > 0.5 ? LAVA : LAVA_D), 1); }
        return setc(WATER, d === 2 ? 1.6 : (b < 0.5 ? 1 : 0.8));
      }
    }
    // Stalactites hanging from the ceiling.
    if (Ld.tites) {
      g = Math.floor(x / 6);
      if (hash(g, Ld.i, s + 80) < 0.5) {
        c0 = g * 6 + 1 + Math.floor(hash(g, 1, s + 80) * 4); L = 3 + hash(g, 2, s + 80) * 9;
        wdt = L * (1 - Math.abs(x - c0) / 2.4);
        if (u < wdt) return setb(x <= c0 ? 0.95 : 0.7);
      }
    }
    // Glowing crystals growing up from the floor and down from the ceiling.
    if (Ld.crystals) {
      g = Math.floor(x / 5);
      if (hash(g, 3, s + 81) < 0.4) {
        c0 = g * 5 + 2; L = 3 + hash(g, 4, s + 81) * 8;
        wdt = L * (1 - Math.abs(x - c0) / 1.8);
        if (d < wdt || u < wdt * 0.6) { EM = 1; return setc(Ld.glow || WHITE, x === c0 ? 1.25 : x < c0 ? 1 : 0.7); }
      }
    }
    if (Ld.mites) {
      g = Math.floor(x / 7);
      if (hash(g, 5, s + 82) < 0.4) {
        c0 = g * 7 + 3; L = 2 + hash(g, 6, s + 82) * 6;
        wdt = L * (1 - Math.abs(x - c0) / 2.6);
        if (d < wdt) return setb(x <= c0 ? 0.9 : 0.66);
      }
    }
    // Glowing mushrooms.
    if (Ld.shrooms && d <= 3) {
      g = Math.floor(x / 9);
      if (hash(g, 7, s + 83) < 0.35) {
        c0 = g * 9 + 4;
        if (x === c0 && d <= 1) return setc(BONECOL, 0.8);
        if ((d === 2 && Math.abs(x - c0) <= 1) || (d === 3 && x === c0)) { EM = 0.8; return setc(Ld.glow, d === 3 ? 1.2 : 0.9); }
      }
    }
    var near = u < 2 || d < 2 || open[k - 1] === ROCK || open[k + 1] === ROCK;
    // Ancient ruins: carved brick walls with glowing runes.
    if (Ld.ruins) {
      var row = Math.floor(y / 5), off = (row & 1) * 4, bx = Math.floor((x + off) / 8), bm = mod(x + off, 8), ym = mod(y, 5);
      var mort = ym === 0 || bm === 0;
      if (!mort && hash(bx, row, s + 91) < 0.06 && bm >= 3 && bm <= 5 && ym >= 2) { EM = 0.7; return setc(Ld.glow, 1); }
      return setb((mort ? 0.22 : 0.42 + hash(bx, row, s + 90) * 0.12) * (near ? 0.75 : 1));
    }
    // The cave's back wall: dark, rough, and darker close to the rock.
    var v = noise(x / 9, y / 7, s + 95) * 0.6 + hash(x >> 1, y >> 1, s + 96) * 0.4;
    setb((v + (b - 0.5) * 0.35 > 0.55 ? 0.42 : 0.33) * (near ? 0.75 : 1));
  }

  // Creatures that live in the caves: walkers patrol a floor, bats flutter.
  function spawnRoamers(tile, X0, Y0, open, s) {
    for (var sj = PAD + 8; sj < PAD + TS; sj += 22) for (var si = PAD + 6; si < PAD + TS; si += 22) {
      var kk = sj * TW + si, wx = X0 + si, wy = Y0 + sj;
      if (open[kk] !== CAVE || wy < 24 || hash(wx, wy, s + 120) > 0.3) continue;
      var names = LAY[layerIdxPx(wx, wy)].L.creatures;
      var type = T.creatures[names[Math.floor(hash(wx, wy, s + 121) * names.length)]];
      var ph = hash(wx, wy, s + 122) * 6;
      if (type.shape === 'bat') { tile.roam.push({ bat: true, type: type, x: wx, y: wy, ph: ph }); continue; }
      var fj = sj;
      while (fj < TW - 2 && open[(fj + 1) * TW + si] !== ROCK && fj - sj < 26) fj++;
      if (open[(fj + 1) * TW + si] !== ROCK) continue;
      var walk = function (dir) {
        var out = [], ci = si, cj = fj;
        for (var step = 0; step < 26; step++) {
          var ni = ci + dir, nj = -1;
          if (ni < 1 || ni >= TW - 1) break;
          for (var q = 0; q < 3; q++) {
            var tj = cj + [0, -1, 1][q];
            if (tj > 0 && tj < TW - 1 && open[tj * TW + ni] === CAVE && open[(tj + 1) * TW + ni] === ROCK && open[(tj - 1) * TW + ni] === CAVE) { nj = tj; break; }
          }
          if (nj < 0) break;
          ci = ni; cj = nj; out.push([X0 + ci, Y0 + cj]);
        }
        return out;
      };
      var path = walk(-1).reverse().concat([[wx, Y0 + fj]], walk(1));
      if (path.length >= 10) tile.roam.push({ type: type, path: path, ph: ph, sp: 5 + hash(wx, wy, s + 123) * 7 });
    }
  }

  function getTile(tx, ty) {
    var key = tx + ',' + ty, t = tiles.get(key);
    if (!t) { t = genTile(tx, ty); tiles.set(key, t); }
    return t;
  }
  // Paint tiles ahead of the explorers in spare time, so dives stay smooth.
  function prefetch(deadline) {
    var deepest = Math.max(match.players[0].goal, match.players[1].goal) * PXM;
    var tx0 = Math.floor(camX / TS), tx1 = Math.floor((camX + PW) / TS);
    var ty0 = Math.floor(camY / TS), ty1 = Math.floor((deepest + PH) / TS);
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      if (performance.now() > deadline) return;
      if (!tiles.has(tx + ',' + ty)) getTile(tx, ty);
    }
    if (tiles.size > 80) {
      tiles.forEach(function (t, key) { if (t.ty < ty0 - 2 || t.ty > ty1 + 3) tiles.delete(key); });
    }
  }

  /* ================= 7. Match flow ================= */
  var BOT = {
    easy:   { acc: 0.6,  min: 4.0, max: 8.0 },
    normal: { acc: 0.75, min: 2.8, max: 6.0 },
    hard:   { acc: 0.9,  min: 1.8, max: 3.8 }
  };
  var KEYS = [['1', '2', '3', '4'], ['7', '8', '9', '0']];
  var match = null;
  var camX = 0, camY = 0;

  function startMatch() {
    var parts = settings.match.split('-');
    var local = settings.opponent === 'local';
    world = makeWorld((Math.random() * 1e9) | 0);
    tiles.clear();
    match = {
      id: Math.random(), local: local,
      timed: parts[0] === 'timed',
      seconds: parts[0] === 'timed' ? +parts[1] : 0,
      count: parts[0] === 'count' ? +parts[1] : 0,
      deck: makeDeck(settings.category),
      state: 'countdown',
      startAt: 0, endAt: 0, shake: 0,
      players: [], fx: [], pops: [], fly: [], streaks: [], banner: null, t: 0
    };
    var n1 = $('#name1').value.trim() || 'Player 1';
    var n2 = local ? ($('#name2').value.trim() || 'Player 2') : ('Bot (' + settings.difficulty + ')');
    match.players.push(makePlayer(0, n1, false));
    match.players.push(makePlayer(1, n2, !local));
    buildHud();
    $('#results').classList.add('hidden');
    $('#clock').classList.remove('low');
    $('#clock').textContent = match.timed ? match.seconds : '';
    show('play');
    resize();
    updateCamera(0);
    prefetch(performance.now() + 400);
    countdown();
  }

  function makePlayer(i, name, isBot) {
    return {
      i: i, name: name, isBot: isBot,
      score: 0, shownScore: 0, s: 0, goal: 0, vel: 0,
      oi: 0, fi: 0, swingUntil: 0, jamUntil: 0,
      streak: 0, best: 0, answered: 0, correct: 0, qi: -1, q: null, qStart: 0,
      locked: true, done: false, botAt: 0,
      loot: {}, kills: 0, layerIdx: 0, maxY: 0
    };
  }

  function buildHud() {
    var bar = $('#qbar');
    bar.innerHTML = '';
    bar.classList.toggle('two', match.local);
    match.players.forEach(function (p) {
      var card = $('#card' + p.i);
      card.classList.remove('flash-ok', 'flash-bad');
      card.querySelector('.pname').textContent = p.name;
      p.card = {
        root: card, score: card.querySelector('.pscore'), depth: card.querySelector('.pdepth'),
        layer: card.querySelector('.player-layer'), tag: card.querySelector('.ptag')
      };
      p.ui = null;
      if (p.isBot) return;
      var keys = match.local ? KEYS[p.i] : KEYS[0];
      var el = document.createElement('div');
      el.className = 'qpanel p' + p.i;
      el.innerHTML = (match.local ? '<div class="qwho">' + esc(p.name) + '</div>' : '') +
        '<div class="qprog"></div><div class="qtext">Get ready...</div><div class="choices">' +
        [0, 1, 2, 3].map(function (k) {
          return '<button data-k="' + k + '" disabled><span class="key">' + keys[k] + '</span><span class="txt"></span></button>';
        }).join('') + '</div>';
      bar.appendChild(el);
      p.ui = {
        qprog: el.querySelector('.qprog'), qtext: el.querySelector('.qtext'),
        choices: el.querySelector('.choices'), btns: el.querySelectorAll('.choices button')
      };
      p.ui.choices.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (b) answer(p, +b.dataset.k);
      });
    });
  }

  function countdown() {
    var ov = $('#countdown'), num = $('#countdown-num'), id = match.id, n = 3;
    ov.classList.remove('hidden');
    (function step() {
      if (!match || match.id !== id) { ov.classList.add('hidden'); return; }
      num.textContent = n > 0 ? n : T.words.go;
      num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
      Sfx.tone(n > 0 ? 440 : 880, 0.15, 'square', 0.05);
      if (n > 0) { n--; setTimeout(step, 800); }
      else {
        setTimeout(function () { ov.classList.add('hidden'); }, 500);
        match.state = 'playing';
        match.startAt = performance.now();
        match.endAt = match.startAt + match.seconds * 1000;
        match.players.forEach(nextQuestion);
      }
    })();
  }

  function audible(p) { return !p.isBot || match.local; }

  function nextQuestion(p) {
    if (!match || match.state !== 'playing') return;
    if (match.count && p.answered >= match.count) {
      p.done = true; p.locked = true;
      if (p.ui) {
        p.ui.qprog.textContent = 'All ' + match.count + ' questions answered';
        p.ui.qtext.textContent = 'Done! Waiting for the other explorer...';
        p.ui.btns.forEach(function (b) { b.disabled = true; b.querySelector('.txt').textContent = ''; b.className = ''; });
      }
      checkAllDone();
      return;
    }
    p.qi++;
    p.q = match.deck(p.qi);
    p.qStart = performance.now();
    p.locked = false;
    if (p.ui) {
      p.ui.qprog.textContent = match.count ? ('Question ' + (p.answered + 1) + ' / ' + match.count) : ('Question ' + (p.qi + 1));
      p.ui.qtext.textContent = p.q.text;
      p.ui.btns.forEach(function (b, k) {
        b.className = ''; b.querySelector('.txt').textContent = p.q.choices[k]; b.disabled = false;
      });
    }
    if (p.isBot) {
      var d = BOT[settings.difficulty];
      p.botAt = p.qStart + rand(d.min, d.max) * 1000;
    }
  }

  function flashCard(p, ok) {
    var r = p.card.root;
    r.classList.remove('flash-ok', 'flash-bad'); void r.offsetWidth;
    r.classList.add(ok ? 'flash-ok' : 'flash-bad');
  }

  function cageY(p) { return Math.round(p.s * PXM); }

  function answer(p, k) {
    if (!match || match.state !== 'playing' || p.locked || p.done) return;
    p.locked = true;
    var ok = k === p.q.correct, id = match.id;
    p.answered++;
    if (p.ui) {
      p.ui.btns.forEach(function (b) { b.disabled = true; });
      if (k >= 0) p.ui.btns[k].classList.add(ok ? 'right' : 'wrong', 'picked');
      p.ui.btns[p.q.correct].classList.add('right');
    }
    flashCard(p, ok);
    var secs = (performance.now() - p.qStart) / 1000;
    if (ok) {
      p.correct++; p.streak++; p.best = Math.max(p.best, p.streak);
      dig(p, secs <= T.dig.quickSeconds);
      if (audible(p)) { Sfx.right(); Sfx.dash(); }
    } else {
      p.streak = 0;
      p.jamUntil = performance.now() + (match.timed ? 1500 : 900);
      popAt(SHAFT_X[p.i], cageY(p) - 30, T.words.wrong, '#ff6a6a');
      rockfall(p);
      if (audible(p)) Sfx.wrong();
    }
    setTimeout(function () {
      if (!match || match.id !== id) return;
      nextQuestion(p);
    }, ok ? 450 : (match.timed ? 1500 : 1000));
  }

  // A right answer: send the cage further down.
  function dig(p, quick) {
    var D = T.dig;
    p.goal += D.base + Math.min(p.streak - 1, D.streakCap) * D.streakBonus + (quick ? D.quickBonus : 0);
    if (quick) popAt(SHAFT_X[p.i], cageY(p) - 30, 'Quick +' + D.quickBonus + 'm', '#9cf');
  }

  function checkAllDone() {
    if (match.players.every(function (p) { return p.done; })) {
      match.state = 'ending';
      setTimeout(function () { finish(); }, 2200);
    }
  }

  function botThink(p, now) {
    if (!p.isBot || p.locked || p.done || now < p.botAt) return;
    var ok = Math.random() < BOT[settings.difficulty].acc;
    var k = p.q.correct;
    if (!ok) { var wrongs = [0, 1, 2, 3].filter(function (x) { return x !== p.q.correct; }); k = pick(wrongs); }
    answer(p, k);
  }

  document.addEventListener('keydown', function (e) {
    if ($('#menu').classList.contains('active') && e.key === 'Enter') { startMatch(); return; }
    if (!match || match.state !== 'playing') return;
    for (var pi = 0; pi < (match.local ? 2 : 1); pi++) {
      var k = KEYS[pi].indexOf(e.key);
      if (k >= 0) answer(match.players[pi], k);
    }
  });

  // ---- Effects ----
  function popAt(x, y, text, color) { match.pops.push({ x: x, y: y, text: text, color: color, t: 0 }); }
  function burst(x, y, color, n, speed) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random());
      match.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, g: 160, life: 0.5 + Math.random() * 0.5, c: color, sz: Math.random() < 0.3 ? 2 : 1 });
    }
  }
  function rockfall(p) {
    var sx = SHAFT_X[p.i], y = cageY(p);
    for (var i = 0; i < 16; i++) {
      match.fx.push({ x: sx + rand(-9, 9), y: y - rand(30, 70), vx: rand(-8, 8), vy: rand(40, 90), g: 260, life: 0.7 + Math.random() * 0.4, c: '#8a7560', sz: Math.random() < 0.5 ? 2 : 1 });
    }
    if (p.i === 0 || match.local) match.shake = 0.35;
  }

  function updatePlayer(p, dt, now) {
    var D = T.dash, dist = p.goal - p.s;
    // Speed up hard, then brake so the cage stops exactly on its goal.
    if (dist <= 0.01 && Math.abs(p.vel) < 1) { p.s = p.goal; p.vel = 0; }
    else {
      var want = Math.min(D.maxSpeed, Math.sqrt(2 * D.accel * Math.max(0, dist)));
      var dv = want - p.vel, lim = D.accel * dt * (want < p.vel ? 1.8 : 1);
      p.vel += clamp(dv, -lim, lim);
      p.s += p.vel * dt;
      if (p.s >= p.goal) { p.s = p.goal; p.vel = 0; }
    }
    var y = p.s * PXM, sx = SHAFT_X[p.i];
    // Ore chunks in the walls go into the cage as it passes.
    while (p.oi < world.ores.length && world.ores[p.oi].y <= y) {
      var o = world.ores[p.oi++], val = o.mm.m.value * (o.big ? 2 : 1);
      o.got[p.i] = true;
      p.score += val;
      if (!p.loot[o.mm.m.name]) p.loot[o.mm.m.name] = { count: 0, value: 0, color: o.mm.m.color, sort: o.mm.m.value };
      p.loot[o.mm.m.name].count++; p.loot[o.mm.m.name].value += val;
      match.fly.push({ p: p, x: sx + o.side * (SHW + 1), y: o.y, t: 0, c: o.mm.m.color, val: val });
    }
    // The first explorer past a tunnel creature defeats it and takes the reward.
    while (p.fi < world.foes.length && world.foes[p.fi].y <= y) {
      var f = world.foes[p.fi++];
      if (f.claimed >= 0) continue;
      f.claimed = p.i; f.at = match.t;
      p.score += f.type.reward; p.kills++;
      p.swingUntil = now + 500;
      burst(0, f.y - 5, f.type.color, 22, 60);
      popAt(0, f.y - 16, '+' + f.type.reward + ' ' + f.type.name, '#ffd23f');
      if (audible(p)) Sfx.fight();
    }
    var li = layerIndexAt(p.s);
    if (li > p.layerIdx) {
      p.layerIdx = li;
      if (!p.isBot || match.local) {
        match.banner = { text: T.layers[li].name, sub: (match.local ? p.name + ' reached' : 'Layer ' + (li + 1)), t: 0, c: T.colors.players[p.i] };
        Sfx.layer();
      }
    }
    p.maxY = Math.max(p.maxY, p.s);
    p.shownScore += (p.score - p.shownScore) * Math.min(1, dt * 8);
  }

  function updateEffects(dt) {
    match.fx.forEach(function (q) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.life -= dt; });
    match.fx = match.fx.filter(function (q) { return q.life > 0; });
    match.pops.forEach(function (q) { q.t += dt; });
    match.pops = match.pops.filter(function (q) { return q.t < 1.4; });
    match.fly.forEach(function (q) {
      q.t += dt * 3.2;
      if (q.t >= 1 && !q.done) {
        q.done = true;
        popAt(SHAFT_X[q.p.i] + (q.p.i ? 10 : -10), cageY(q.p) - 14, '+' + q.val, q.c);
        if (audible(q.p)) Sfx.ore();
      }
    });
    match.fly = match.fly.filter(function (q) { return !q.done; });
    if (match.banner) { match.banner.t += dt; if (match.banner.t > 2.8) match.banner = null; }
  }

  /* ================= 8. Drawing each frame ================= */
  var cv = $('#world'), pc = cv.getContext('2d');
  var S = 4, PW = 300, PH = 200, visH = 150;
  var lightCv = document.createElement('canvas'), lg = lightCv.getContext('2d'), lightImg = null, LB = null;
  var mouse = { x: -1, y: -1, seen: false };

  function resize() {
    var vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
    S = Math.max(2, Math.round(vh / T.pixel.targetHeight));
    while (S > 2 && vw / S < T.pixel.minWidth) S--;
    PW = Math.ceil(vw / S); PH = Math.ceil(vh / S);
    cv.width = PW; cv.height = PH;
    cv.style.width = PW * S + 'px'; cv.style.height = PH * S + 'px';
    lightCv.width = PW; lightCv.height = PH;
    lightImg = lg.createImageData(PW, PH); LB = new Float32Array(PW * PH);
    for (var k = 0; k < PW * PH; k++) { lightImg.data[k * 4] = 7; lightImg.data[k * 4 + 1] = 4; lightImg.data[k * 4 + 2] = 12; }
  }
  window.addEventListener('resize', function () { if (match) resize(); });
  function trackMouse(e) { mouse.x = e.clientX / S; mouse.y = e.clientY / S; mouse.seen = true; }
  $('#play').addEventListener('pointermove', trackMouse);
  $('#play').addEventListener('pointerdown', trackMouse);

  function updateCamera(dt) {
    var P = match.players, fy = match.local ? (P[0].s + P[1].s) / 2 : P[0].s, sh = 0;
    visH = PH - Math.ceil(qbarHeight() / S);
    if (match.shake > 0) { match.shake -= dt; sh = Math.round((Math.random() - 0.5) * 5 * Math.min(1, match.shake * 3)); }
    camY = Math.round(fy * PXM) - Math.round(visH * T.camera.focusY) + sh;
    camX = -Math.floor(PW / 2);
  }

  var frameNo = 0;
  var qbarCache = { t: -1, h: 0 };
  function qbarHeight() {
    if (frameNo !== qbarCache.t) { qbarCache.t = frameNo; qbarCache.h = $('#qbar').offsetHeight || 0; }
    return qbarCache.h;
  }

  var last = performance.now();
  function loop() {
    var now = performance.now();   // same clock as the countdown and answer timers
    var dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
    frameNo++;
    if (match && world && $('#play').classList.contains('active')) {
      match.t += dt;
      if (match.state === 'playing') {
        if (match.timed) {
          var left = Math.max(0, Math.ceil((match.endAt - now) / 1000));
          var clock = $('#clock');
          if (clock.textContent !== String(left)) {
            clock.textContent = left;
            if (left <= 10 && left > 0) { clock.classList.add('low'); Sfx.tick(); }
          }
          if (now >= match.endAt) {
            match.state = 'ending';
            match.players.forEach(function (p) { p.locked = true; if (p.ui) p.ui.btns.forEach(function (b) { b.disabled = true; }); });
            setTimeout(finish, 2200);
          }
        } else {
          // In question races, a question times out after 20 seconds.
          match.players.forEach(function (p) {
            if (!p.locked && !p.done && now - p.qStart > 20000) answer(p, -1);
          });
          var a = match.players[0], b = match.players[1];
          $('#clock').textContent = Math.min(a.answered, match.count) + ' | ' + Math.min(b.answered, match.count);
        }
        match.players.forEach(function (p) { botThink(p, now); });
      }
      match.players.forEach(function (p) { updatePlayer(p, dt, now); });
      updateEffects(dt);
      updateCamera(dt);
      draw(match.t, now, dt);
      match.players.forEach(hud);
      prefetch(now + 8);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function draw(t, now, dt) {
    var g = pc;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#07040c'; g.fillRect(0, 0, PW, PH);
    var vis = drawTiles(g);
    var P = match.players;
    P.forEach(function (p) { drawHeadgear(g, p); });
    drawWallOres(g, t);
    drawSparkles(g, vis, t);
    drawRoamers(g, vis, t);
    drawFoes(g, t);
    P.forEach(function (p) { drawCage(g, p, t, now); });
    drawFly(g);
    drawFx(g);
    drawLighting(g, vis, t);
    drawSpeed(g, dt);
    P.forEach(function (p) { drawNameTag(g, p); });
    drawPops(g);
    P.forEach(function (p) { drawOffscreen(g, p); });
    drawGauge(g);
    drawBanner(g);
    drawLantern(g, t);
  }

  function drawTiles(g) {
    var vis = [];
    var tx0 = Math.floor(camX / TS), tx1 = Math.floor((camX + PW - 1) / TS);
    var ty0 = Math.floor(camY / TS), ty1 = Math.floor((camY + PH - 1) / TS);
    for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) {
      var tile = getTile(tx, ty);
      g.drawImage(tile.cv, tx * TS - camX, ty * TS - camY);
      vis.push(tile);
    }
    return vis;
  }

  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function css(c, k) { return 'rgb(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ')'; }

  // Winding wheel on top of each headframe, plus the rope down to the cage.
  var WHEEL = [];
  (function () {
    for (var dy = -6; dy <= 6; dy++) for (var dx = -6; dx <= 6; dx++) {
      var d = Math.round(Math.sqrt(dx * dx + dy * dy));
      if (d === 6) WHEEL.push([dx, dy]);
    }
  })();
  function drawHeadgear(g, p) {
    var sx = SHAFT_X[p.i] - camX, wy = -52 - camY, cy = cageY(p) - camY;
    var top = Math.max(wy + 6, -1);
    if (cy - 16 > top) px(g, sx, top, 1, cy - 16 - top, ROPE);
    if (wy < -10 || wy > PH + 10) return;
    g.fillStyle = css(WOOD_D, 1);
    WHEEL.forEach(function (q) { g.fillRect(sx + q[0], wy + q[1], 1, 1); });
    var a = p.s * PXM / 6;
    g.fillStyle = css(WOOD, 1.1);
    for (var k = 0; k < 4; k++) {
      var ang = a + k * Math.PI / 4;
      for (var r = -5; r <= 5; r++) g.fillRect(sx + Math.round(Math.cos(ang) * r), wy + Math.round(Math.sin(ang) * r), 1, 1);
    }
    px(g, sx, wy, 1, 1, '#222');
  }

  // Ore chunks waiting in each shaft wall (each explorer has their own).
  function drawWallOres(g, t) {
    var y0 = camY - 6, y1 = camY + PH + 6;
    for (var k = 0; k < world.ores.length; k++) {
      var o = world.ores[k];
      if (o.y < y0) continue;
      if (o.y > y1) break;
      for (var si = 0; si < 2; si++) {
        if (o.got[si]) continue;
        var x = SHAFT_X[si] + o.side * (SHW + 1) - camX, y = o.y - camY, w = o.big ? 5 : 4, h = o.big ? 4 : 3;
        var xl = x - (o.side < 0 ? w - 2 : 1);
        px(g, xl - 1, y - 1, w + 2, h + 2, '#1a1210');
        px(g, xl, y, w, h, o.mm.m.color);
        px(g, xl, y, w, 1, css(o.mm.c, 1.35));
        px(g, xl, y + h - 1, w, 1, css(o.mm.c, 0.7));
        px(g, xl + 1, y, 1, 1, '#fff');
        if ((t * 0.9 + o.tw) % 1 < 0.08) { px(g, xl + 1, y - 2, 1, 5, '#fff'); px(g, xl - 1, y, 5, 1, '#fff'); }
      }
    }
  }

  function drawSparkles(g, vis, t) {
    vis.forEach(function (tile) {
      for (var k = 0; k < tile.spark.length; k += 2) {
        var x = tile.spark[k], y = tile.spark[k + 1];
        if ((t * 0.5 + hash(x, y, 3)) % 1 < 0.05) {
          var sx = x - camX, sy = y - camY;
          px(g, sx, sy - 1, 1, 3, '#fff'); px(g, sx - 1, sy, 3, 1, '#fff');
        }
      }
    });
  }

  // ---- Creatures (pixel sprites) ----
  var SPR = {
    blob: [['...dddd....', '..daaaaad..', '.daaaaaaaed', 'daaaaaaaaap', '.daaaaaaad.', '..k.k..k.k.'],
           ['...dddd....', '..daaaaad..', '.daaaaaaaed', 'daaaaaaaaap', '.daaaaaaad.', '.k.k....k.k']],
    bug:   [['..kdddk..', '.daaaaad.', 'daawaaaae', 'daaaaaaad', '.ddddddd.', 'k.k.k.k..'],
            ['..kdddk..', '.daaaaad.', 'daawaaaae', 'daaaaaaad', '.ddddddd.', '.k.k.k.k.']],
    bat:   [['d.........d', 'dd..a.a..dd', 'ddaaaaaaadd', '.d.aeaea.d.', '....aaa....'],
            ['....a.a....', '...aaaaa...', '.ddaeaeadd.', 'dd.aaaaa.dd', 'd.........d']],
    golem: [['...dddd...', '..daaaad..', '..daeead..', '..daaaad..', '.ddaaaadd.', 'daaaaaaaad', 'dadaaaadad', 'dd.daad.dd', '...da.ad..', '..dd..dd..'],
            ['...dddd...', '..daaaad..', '..daeead..', '..daaaad..', '.ddaaaadd.', 'daaaaaaaad', 'dadaaaadad', 'dd.daad.dd', '..da..ad..', '.dd....dd.']],
    spider:[['...aaaaa...', '..aaaaaaa..', 'k.aeaaaea.k', '.kaaaaaaak.', 'k..k...k..k', '.k..k.k..k.'],
            ['...aaaaa...', '..aaaaaaa..', 'k.aeaaaea.k', '.kaaaaaaak.', '.k..k.k..k.', 'k..k...k..k']]
  };
  var sprCache = {};
  function sprite(type, frame, flip) {
    var key = type.shape + type.color + frame + (flip ? 'f' : '');
    if (sprCache[key]) return sprCache[key];
    var rows = SPR[type.shape][frame], h = rows.length, w = rows[0].length, sc = type.size >= 2 ? 2 : 1;
    var c = document.createElement('canvas'); c.width = w * sc; c.height = h * sc;
    var g = c.getContext('2d'), base = rgb(type.color);
    var pal = { a: type.color, d: css(base, 0.6), e: type.glow ? '#fff6a0' : '#ffffff', k: '#1a1010', w: '#ffffff', p: '#ff9aa8' };
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var ch = rows[y].charAt(flip ? w - 1 - x : x);
      if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x * sc, y * sc, sc, sc); }
    }
    sprCache[key] = c;
    return c;
  }
  // Draw a creature with its feet at (x, y) in screen pixels.
  function drawCreature(g, type, x, y, t, face) {
    if (type.shape === 'worm') {
      var base = rgb(type.color);
      for (var n = 5; n >= 0; n--) {
        var sx = Math.round(x - face * (n * 3 - 7)), sy = Math.round(y - 3 - Math.abs(Math.sin(t * 6 + n * 0.8)) * 2);
        px(g, sx - 1, sy - 1, 3, 3, css(base, n ? 0.85 - n * 0.05 : 1));
        if (!n) px(g, sx + face, sy - 1, 1, 1, '#fff6a0');
      }
      return;
    }
    var frame = Math.floor(t * 6) & 1;
    var c = sprite(type, frame, face < 0);
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height + 1));
  }

  function drawRoamers(g, vis, t) {
    vis.forEach(function (tile) {
      tile.roam.forEach(function (r) {
        var x, y, face;
        if (r.bat) {
          x = r.x + Math.sin(t * 0.9 + r.ph) * 14; y = r.y + Math.sin(t * 2.3 + r.ph) * 4;
          face = Math.cos(t * 0.9 + r.ph) > 0 ? 1 : -1;
        } else {
          var L = r.path.length - 1, u = ((t * r.sp / L + r.ph) % 2 + 2) % 2;
          var idx = Math.round(u < 1 ? u * L : (2 - u) * L);
          x = r.path[idx][0]; y = r.path[idx][1]; face = u < 1 ? 1 : -1;
        }
        var sx = x - camX, sy = y - camY;
        if (sx < -12 || sx > PW + 12 || sy < -14 || sy > PH + 14) return;
        drawCreature(g, r.type, sx, sy, t + r.ph, face);
      });
    });
  }

  // The creature in each tunnel between the shafts.
  function drawFoes(g, t) {
    world.foes.forEach(function (f) {
      var sy = f.y - camY;
      if (sy < -30 || sy > PH + 10 || f.claimed >= 0) return;
      var sx = Math.round(Math.sin(t * 0.8 + f.ph) * 6) - camX;
      drawCreature(g, f.type, sx, sy, t + f.ph, Math.cos(t * 0.8 + f.ph) > 0 ? 1 : -1);
    });
  }

  // ---- Cage and miner ----
  var MINER = ['..yyy..', '.yyyyyL', '.sssss.', '.sskss.', '..sss..', '.ccccc.', 'ccccccc', 's.ccc.s', '.bb.bb.', '.kk.kk.'];
  function drawCage(g, p, t, now) {
    var fast = Math.abs(p.vel) > 40, jit = fast ? ((frameNo >> 1) & 1) : 0;
    var sx = SHAFT_X[p.i] - camX + jit, fy = cageY(p) - camY;
    if (fy < -20 || fy > PH + 20) return;
    var face = p.i === 0 ? 1 : -1, col = T.colors.players[p.i];
    var stunned = now < p.jamUntil;
    px(g, sx - 8, fy - 14, 17, 13, '#24160c');                          // back of the cage
    // The miner.
    var pal = { y: T.colors.explorerHelmet, L: '#fff6c0', s: T.colors.explorerSkin, k: '#1a1010', c: col, b: '#5a3b1f' };
    var mx = sx - 3, my = fy - 12 + (stunned ? 1 : 0);
    for (var r = 0; r < MINER.length; r++) for (var c = 0; c < 7; c++) {
      var ch = MINER[r].charAt(face > 0 ? c : 6 - c);
      if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(mx + c, my + r, 1, 1); }
    }
    // Pickaxe: resting on the shoulder, swinging after a fight.
    var swing = now < p.swingUntil, hx = sx + face * 3, hy = fy - 7;
    var ang = swing ? (Math.sin(now / 45) > 0 ? -0.2 : 1.2) : 0.6;
    g.fillStyle = '#8b5a2b';
    for (var q = 0; q < 6; q++) g.fillRect(hx + Math.round(Math.cos(ang) * q * face), hy - Math.round(Math.sin(ang) * q), 1, 1);
    var tx = hx + Math.round(Math.cos(ang) * 6 * face), ty = hy - Math.round(Math.sin(ang) * 6);
    px(g, tx - 1, ty - 1, 3, 1, '#c9ced6'); px(g, tx - 1 - face, ty, 1, 1, '#c9ced6'); px(g, tx + 1 + face * 0, ty, 1, 1, '#9aa1aa');
    if (stunned) {
      for (var st = 0; st < 3; st++) {
        var a = now / 180 + st * 2.1;
        px(g, sx + Math.round(Math.cos(a) * 5), my - 3 + Math.round(Math.sin(a) * 1.5), 1, 1, '#ffd23f');
      }
    }
    // The frame: roof, posts, floor, a gate with bars, a flag in your colour.
    var wd = css(WOOD_D, 1), wl = css(WOOD, 1.1);
    px(g, sx - 9, fy - 16, 19, 2, wd); px(g, sx - 9, fy - 16, 19, 1, wl);
    px(g, sx - 9, fy - 16, 2, 16, wd); px(g, sx + 8, fy - 16, 2, 16, wd);
    px(g, sx - 9, fy - 2, 19, 2, wd); px(g, sx - 9, fy - 2, 19, 1, wl);
    px(g, sx - 7, fy - 7, 15, 1, wl);
    for (var bx = -6; bx <= 6; bx += 3) px(g, sx + bx, fy - 6, 1, 4, '#9aa1aa');
    px(g, sx, fy - 17, 1, 1, '#c9ced6');
    px(g, sx - 4, fy - 18, 1, 1, '#9aa1aa'); px(g, sx + 4, fy - 18, 1, 1, '#9aa1aa');
    px(g, sx - 2, fy - 17, 1, 1, '#9aa1aa'); px(g, sx + 2, fy - 17, 1, 1, '#9aa1aa');
    px(g, sx + face * 8, fy - 22, 1, 6, '#c9ced6');
    var wave = (Math.floor(t * 5) & 1) && Math.abs(p.vel) > 5;
    px(g, sx + face * 8 + (face > 0 ? 1 : -3), fy - 22, 3, 2, col);
    if (wave) px(g, sx + face * 8 + (face > 0 ? 4 : -4), fy - 21, 1, 1, col);
    // Sparks off the guide rails at full speed.
    if (fast && Math.random() < 0.6) {
      var side = Math.random() < 0.5 ? -1 : 1;
      match.fx.push({ x: SHAFT_X[p.i] + side * 8, y: cageY(p) - rand(0, 14), vx: side * rand(10, 40), vy: rand(-60, -10), g: 200, life: 0.25, c: Math.random() < 0.5 ? '#ffd23f' : '#ff8a3d', sz: 1 });
    }
  }

  function drawFly(g) {
    match.fly.forEach(function (q) {
      var e = easeInOut(Math.min(1, q.t)), tx = SHAFT_X[q.p.i], ty = cageY(q.p) - 8;
      var x = lerp(q.x, tx, e), y = lerp(q.y, ty, e) - Math.sin(e * Math.PI) * 10;
      px(g, Math.round(x - camX) - 1, Math.round(y - camY) - 1, 3, 3, q.c);
      px(g, Math.round(x - camX) - 1, Math.round(y - camY) - 1, 1, 1, '#fff');
    });
  }
  function drawFx(g) {
    match.fx.forEach(function (q) { px(g, Math.round(q.x - camX), Math.round(q.y - camY), q.sz, q.sz, q.c); });
  }

  // ---- Light and darkness ----
  // The deeper you are, the darker it gets. Lights cut holes in the dark:
  // your mouse lantern, the miners' helmet lamps, lanterns, lava, crystals.
  function ambient(y) { return y < 0 ? 1 : 1 - Math.min(T.world.maxDark, y / (T.world.darkDepth * PXM) * T.world.maxDark); }
  function drawLighting(g, vis, t) {
    if (camY + PH < 0) return;
    var x, y, k, W = PW, H = PH;
    for (y = 0; y < H; y++) { var a = ambient(camY + y); k = y * W; for (x = 0; x < W; x++) LB[k + x] = a; }
    var src = [];
    vis.forEach(function (tile) {
      tile.lights.forEach(function (l) {
        var fl = l.f ? 0.9 + Math.sin(t * 9 + l.x * 0.7) * 0.06 + Math.sin(t * 23 + l.y) * 0.04 : 1;
        src.push([l.x - camX, l.y - camY, l.r * fl, l.i * fl]);
      });
    });
    match.players.forEach(function (p) { src.push([SHAFT_X[p.i] - camX + (p.i ? -2 : 2), cageY(p) - camY - 11, 44, 1.0]); });
    world.foes.forEach(function (f) { if (f.type.glow && f.claimed < 0) src.push([-camX, f.y - camY - 4, 20, 0.6]); });
    if (mouse.seen) src.push([mouse.x, mouse.y, T.world.lantern * (0.97 + Math.sin(t * 11) * 0.03), 1.25]);
    for (var s = 0; s < src.length; s++) {
      var L = src[s], lx = L[0], ly = L[1], r = L[2], inten = L[3], r2 = r * r;
      var xa = Math.max(0, Math.floor(lx - r)), xb = Math.min(W - 1, Math.ceil(lx + r));
      var ya = Math.max(0, Math.floor(ly - r)), yb = Math.min(H - 1, Math.ceil(ly + r));
      for (y = ya; y <= yb; y++) {
        var dy2 = (y - ly) * (y - ly); k = y * W;
        if (dy2 >= r2) continue;
        for (x = xa; x <= xb; x++) {
          var d2 = (x - lx) * (x - lx) + dy2;
          if (d2 < r2) { var f = 1 - d2 / r2; LB[k + x] += inten * f * f; }
        }
      }
    }
    // Turn light into chunky, dithered steps of darkness (the 8-bit look).
    var D = lightImg.data;
    for (y = 0; y < H; y++) {
      var by = (y & 3) << 2; k = y * W;
      for (x = 0; x < W; x++) {
        var dk = 1 - LB[k + x], q = 0;
        if (dk > 0.03) q = Math.min(1, Math.floor(dk * 5 + (BAYER[by | (x & 3)] + 0.5) / 16) / 5);
        D[(k + x) * 4 + 3] = q * 248;
      }
    }
    lg.putImageData(lightImg, 0, 0);
    g.drawImage(lightCv, 0, 0);
  }

  // Speed streaks while the world rushes past.
  function drawSpeed(g, dt) {
    var P = match.players, fp = match.local ? (Math.abs(P[0].vel) > Math.abs(P[1].vel) ? P[0] : P[1]) : P[0];
    var v = Math.abs(fp.vel), st = match.streaks;
    if (!st.length) for (var k = 0; k < 22; k++) st.push({ x: Math.random(), y: Math.random() * PH });
    if (v < 25) return;
    var len = Math.min(46, v * 0.32);
    g.fillStyle = 'rgba(255,240,210,' + Math.min(0.35, (v - 25) / 200).toFixed(3) + ')';
    st.forEach(function (q) {
      q.y -= v * PXM * dt * 1.4;
      if (q.y + len < 0) { q.y = visH + Math.random() * 60; q.x = Math.random(); }
      g.fillRect(Math.floor(q.x * PW), Math.round(q.y), 1, Math.round(len));
    });
  }

  // ---- Pixel font (3 x 5) for all in-world text ----
  var FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
    K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
    P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
    Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
    9: '111101111001110', '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', '.': '000000000000010',
    ':': '000010000010000', "'": '010010000000000', '(': '001010010010001', ')': '100010010010100', '/': '001001010100100',
    '?': '110001010000010', '&': '010101010101011', '|': '010010010010010', '^': '010101000000000'
  };
  function textW(str, sc) { return str.length * 4 * sc - sc; }
  function ptext(g, str, x, y, color, sc, align) {
    sc = sc || 1;
    str = String(str).toUpperCase();
    var w = textW(str, sc);
    x = Math.round(align === 'c' ? x - w / 2 : align === 'r' ? x - w : x); y = Math.round(y);
    var pass = function (ox, oy, c) {
      g.fillStyle = c;
      for (var i = 0; i < str.length; i++) {
        var gl = FONT[str.charAt(i)] || FONT[str.charAt(i).toUpperCase()];
        if (!gl) continue;
        for (var b = 0; b < 15; b++) if (gl.charCodeAt(b) === 49) g.fillRect(x + ox + (i * 4 + b % 3) * sc, y + oy + Math.floor(b / 3) * sc, sc, sc);
      }
    };
    pass(-1, 0, '#000'); pass(1, 0, '#000'); pass(0, -1, '#000'); pass(0, 1, '#000'); pass(1, 1, '#000');
    pass(0, 0, color);
  }

  function drawNameTag(g, p) {
    var sx = SHAFT_X[p.i] - camX, fy = cageY(p) - camY;
    if (fy - 30 < hudTop() + 6 || fy > visH) return;
    var name = p.isBot ? 'BOT' : (match.local ? p.name : 'YOU');
    ptext(g, name.slice(0, 10), sx, fy - 30, T.colors.players[p.i], 1, 'c');
  }
  function drawPops(g) {
    match.pops.forEach(function (q) {
      if (q.t > 1.1 && (Math.floor(q.t * 20) & 1)) return;   // blink out
      ptext(g, q.text, q.x - camX, q.y - camY - Math.min(1, q.t * 2) * 10, q.color, 1, 'c');
    });
  }
  function hudTop() { return Math.ceil(78 / S) + 2; }
  function drawOffscreen(g, p) {
    var fy = cageY(p) - camY, sx = SHAFT_X[p.i] - camX, col = T.colors.players[p.i];
    var other = match.players[1 - p.i], gap = Math.round(Math.abs(p.s - other.s));
    if (fy < hudTop() + 4) ptext(g, '^ ' + gap + 'M', sx, hudTop(), col, 1, 'c');
    else if (fy - 20 > visH) ptext(g, 'v ' + gap + 'M', sx, visH - 9, col, 1, 'c');
  }
  // Depth gauge on the right: layers, and where both explorers are.
  function drawGauge(g) {
    if (PW < 200) return;
    var top = hudTop() + 4, bot = visH - 8, x = PW - 9, h = bot - top;
    if (h < 60) return;
    var P = match.players, maxM = Math.max(T.layers[T.layers.length - 1].from * 1.15, Math.max(P[0].s, P[1].s) + 60);
    var Y = function (m) { return top + Math.round(m / maxM * h); };
    px(g, x - 1, top - 1, 6, h + 2, '#000');
    T.layers.forEach(function (L, i) {
      var a = Y(L.from), b = i + 1 < T.layers.length ? Y(T.layers[i + 1].from) : bot;
      px(g, x, a, 4, Math.max(1, b - a), L.top);
      px(g, x, a, 4, 1, css(rgb(L.top), 1.4));
    });
    P.forEach(function (p) {
      var y = Y(p.s), c = T.colors.players[p.i];
      px(g, x - 4, y - 1, 3, 3, '#000'); px(g, x - 3, y, 2, 1, c);
      px(g, x - 1, y - 1, 6, 3, c);
    });
  }
  function drawBanner(g) {
    var b = match.banner;
    if (!b) return;
    if (b.t > 2.4 && (Math.floor(b.t * 16) & 1)) return;
    var sc = PW > 280 ? 2 : 1, y = hudTop() + 6 + (b.t < 0.2 ? Math.round((0.2 - b.t) * -60) : 0);
    ptext(g, b.sub, PW / 2, y, b.c, 1, 'c');
    ptext(g, b.text, PW / 2, y + 8, '#ffd23f', sc, 'c');
  }
  // The lantern you carry with the mouse.
  var LANTERN = ['.kkk.', '.k.k.', 'kkkkk', 'kyYyk', 'kYWYk', 'kyYyk', 'kkkkk'];
  function drawLantern(g, t) {
    if (!mouse.seen) return;
    var pal = { k: '#3a2a1a', y: '#ff9f2f', Y: '#ffd85a', W: (Math.sin(t * 13) > -0.6 ? '#fff6c0' : '#ffe08a') };
    var x = Math.round(mouse.x) - 2, y = Math.round(mouse.y) - 4;
    for (var r = 0; r < LANTERN.length; r++) for (var c = 0; c < 5; c++) {
      var ch = LANTERN[r].charAt(c);
      if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x + c, y + r, 1, 1); }
    }
  }

  function hud(p) {
    var cd = p.card, s = String(Math.round(p.shownScore));
    if (cd.score.textContent !== s) cd.score.textContent = s;
    var d = T.words.depthName + ' ' + Math.round(p.s) + ' ' + T.words.unit;
    if (cd.depth.textContent !== d) cd.depth.textContent = d;
    var ln = T.layers[p.layerIdx].name;
    if (cd.layer.textContent !== ln) cd.layer.textContent = ln;
    var other = match.players[1 - p.i], lead = Math.round(p.s - other.s), bits = [];
    if (p.streak >= 2) bits.push(p.streak + ' in a row!');
    if (lead >= 3) bits.push('Deeper by ' + lead + ' ' + T.words.unit);
    var tag = bits.join(' · ');
    if (cd.tag.textContent !== tag) cd.tag.textContent = tag;
  }

  /* ================= 9. Results ================= */
  function finish() {
    if (!match || match.state === 'results') return;
    match.state = 'results';
    Sfx.end();
    var ps = match.players, a = ps[0], b = ps[1];
    var win = a.score === b.score ? (a.goal === b.goal ? null : (a.goal > b.goal ? a : b)) : (a.score > b.score ? a : b);
    $('#winner').textContent = win ? win.name + ' wins!' : "It's a tie!";
    $('#result-cols').innerHTML = ps.map(function (p) {
      var items = Object.keys(p.loot).map(function (k) { return [k, p.loot[k]]; })
        .sort(function (x, y) { return y[1].sort - x[1].sort; })
        .map(function (e) {
          return '<li><span class="gem" style="background:' + e[1].color + '"></span>' + esc(e[0]) + ' x' + e[1].count + ' <span style="margin-left:auto;opacity:.7">' + e[1].value + '</span></li>';
        }).join('');
      return '<div class="rcol"><h3 style="color:' + T.colors.players[p.i] + '">' + esc(p.name) + (p === win ? ' 🏆' : '') + '</h3>' +
        '<div class="big-num">' + p.score + ' ' + T.words.scoreName.toLowerCase() + '</div>' +
        '<div>' + T.words.depthName + ': ' + Math.round(p.maxY) + ' ' + T.words.unit + ' (' + esc(layerAt(p.maxY).name) + ')</div>' +
        '<div>Correct: ' + p.correct + ' / ' + p.answered + ' · Best streak: ' + p.best + '</div>' +
        '<div>Creatures defeated: ' + p.kills + '</div>' +
        '<ul>' + (items || '<li>No minerals... yet!</li>') + '</ul></div>';
    }).join('');
    $('#results').classList.remove('hidden');
  }
})();
