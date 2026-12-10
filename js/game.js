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
  Look and names come from js/theme.js; prompts from js/prompts/ and the big
  answer banks in js/banks/ (made by tools/build_banks.py).
*/
(function () {
  'use strict';
  var T = window.THEME;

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

  /* ================= 2. Sound ================= */
  // The chiptune engine lives in js/sfx.js (window.Sfx, with the Sound on/off
  // buttons). These are the game's named sounds, built from its pieces.
  var Chip = window.Sfx, Cos = window.Cosmetics;
  var Sfx = {
    tone: function (f, d, type, vol, delay, slide) { Chip.tone(f, d, type, vol, delay, slide); },
    right: function () { Chip.good(); },
    dash: function () { Chip.tone(160, 0.35, 'sawtooth', 0.018, 0, 700); Chip.noise(0.4, 0.025, 0.05, 1500); },
    wrong: function () { Chip.bad(); Chip.thud(); },
    ore: function () { Chip.coin(); },
    fight: function () { Chip.thud(); Chip.play([12, 19], 0.06, 'square', 0.03, 0.05); },
    layer: function () { Chip.jingle(); },
    dig: function (n) { for (var k = 0; k < 2 + (n || 1) * 2; k++) { Chip.noise(0.07, 0.07, k * 0.14, 1200); Chip.tone(140 + (k & 1) * 30, 0.05, 'square', 0.02, k * 0.14); } },
    vein: function (tier) { Chip.play([12, 16, 19, 24, 28].slice(0, 2 + Math.min(3, tier)).map(function (n) { return n + tier * 2; }), 0.05, 'square', 0.03); },
    cave: function () {
      Chip.tone(120, 0.25, 'sawtooth', 0.02, 0, 60);                    // the creak...
      Chip.thud(); Chip.noise(1.6, 0.1, 0.25, 260); Chip.tone(80, 1.2, 'sawtooth', 0.045, 0.25, 35);
      for (var k = 0; k < 6; k++) Chip.noise(0.1, 0.08, 0.3 + k * 0.18, 500);   // ...and the rocks
    },
    creak: function () { Chip.tone(70 + Math.random() * 30, 0.45, 'sawtooth', 0.012, 0, 50); },
    lever: function () { Chip.tone(196, 0.05, 'square', 0.03); Chip.noise(0.09, 0.07, 0.07, 500); Chip.tone(98, 0.12, 'triangle', 0.08, 0.07, 60); },
    rumble: function (secs) { Chip.noise(secs, 0.018, 0, 220); Chip.tone(55, secs, 'triangle', 0.035, 0, 40); },
    // A rising run of notes: the rarer the answer, the longer and higher it goes.
    rarity: function (tier) {
      if (tier < 0) { Chip.tone(196, 0.3, 'square', 0.03, 0, 98); return; }
      Chip.play([0, 4, 7, 12, 16, 19, 24].slice(0, tier + 3).map(function (n) { return n + 12; }), 0.07 - tier * 0.006, 'square', 0.032);
      if (tier >= 3) Chip.jingle();
    },
    tick: function () { Chip.tick(); },
    end: function () { Chip.fanfare(); }
  };

  /* ================= 3. Menu ================= */
  var settings = { opponent: 'bot', match: 'count-12', category: 'mixed', difficulty: 'normal', rules: 'dig' };
  document.title = T.gameTitle + (T.subtitle ? ' - ' + T.subtitle : '');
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
    $('#opt-topic').classList.toggle('hidden', settings.match.indexOf('daily') === 0);
    $('#controls-hint').textContent = local
      ? 'Take turns typing one answer per prompt (no peeking!). Your mouse is a lantern.'
      : 'Type one answer per prompt and press Enter. Move your mouse to shine your lantern into the dark.';
  }
  refreshMenu();
  $('#start').addEventListener('click', startMatch);
  $('#again').addEventListener('click', startMatch);
  $('#to-menu').addEventListener('click', toMenu);
  $('#quit').addEventListener('click', toMenu);

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('#' + id).classList.add('active');
    document.dispatchEvent(new CustomEvent('mined:screen', { detail: id }));
  }
  function toMenu() { match = null; show('menu'); }
  // The Trading Post (js/shop.js) opens from the menu and the results.
  window.MinedGame = { show: show, leave: function () { match = null; } };

  /* ================= 4. Prompts and answers ================= */
  /*
    Prompts live in js/prompts/*.js. Each one lists its answers in five rarity
    tiers, from Coal (everyone says it) to Diamond (almost nobody thinks of it).
    "=" joins other ways of writing the same answer. Typed answers are matched
    loosely: case, accents, "the", plurals and small typos don't matter.
  */
  function norm(s) {
    s = String(s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    // Letters that aren't "a letter plus an accent": Ødegaard, Æsir, Straße, Łódź...
    s = s.replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ß/g, 'ss').replace(/ł/g, 'l')
      .replace(/đ/g, 'd').replace(/ð/g, 'd').replace(/þ/g, 'th').replace(/ı/g, 'i');
    s = s.replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    s = s.replace(/^(the|a|an) /, '');
    return s.split(' ').map(function (w) {
      if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
      if (w.length > 4 && /(ches|shes|sses|xes|oes)$/.test(w)) return w.slice(0, -2);
      if (w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
      return w;
    }).join(' ');
  }
  var PROMPTS = (window.PROMPTS || []).map(function (raw) {
    var pr = { cat: raw[0], q: raw[1], tiers: [], map: {} };
    for (var t = 0; t < 5; t++) {
      var list = [];
      String(raw[2 + t] || '').split(';').forEach(function (entry) {
        var names = entry.split('=').map(function (x) { return x.trim(); }).filter(Boolean);
        if (!names.length) return;
        var ans = { name: names[0], tier: t };
        var added = 0;
        names.forEach(function (n) { var k = norm(n); if (k && !(k in pr.map)) { pr.map[k] = ans; added++; } });
        if (added) list.push(ans);
      });
      pr.tiers.push(list);
    }
    pr.keys = Object.keys(pr.map).map(function (k) { return [k.replace(/ /g, ''), pr.map[k]]; });
    return pr;
  });
  // Edit distance (a swapped pair of letters, "Riachu", counts as one edit),
  // giving up once it's over `max`.
  function lev(a, b, max) {
    var pp = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var low = i;
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], pp[j - 2] + 1);
        if (cur[j] < low) low = cur[j];
      }
      if (low > max) return max + 1;
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  // Is `text` an answer to this prompt, and how rare is it? If it isn't, but
  // it's very close to one, `near` holds that answer for a "Did you mean...?".
  function judge(pr, text) {
    var typed = String(text || '').trim(), k = norm(typed);
    if (!k) return { tier: -1, empty: true, typed: '' };
    var hit = pr.map[k], near = null;
    if (!hit) {
      var flat = k.replace(/ /g, ''), bd = 99, bn = 99;
      // "Very close" = 1 letter off in a 5+ letter word, 2 in a 9+ letter word.
      var nearMax = flat.length >= 9 ? 2 : flat.length >= 5 ? 1 : 0;
      for (var n = 0; n < pr.keys.length; n++) {
        var kf = pr.keys[n][0];
        if (kf === flat) { hit = pr.keys[n][1]; break; }
        // Big Wikidata lists are full of names one letter apart, so be stricter with those.
        var max = pr.keys[n][1].gen ? (kf.length >= 8 ? 1 : 0) : kf.length >= 9 ? 2 : kf.length >= 5 ? 1 : 0;
        var lim = Math.max(max, nearMax);
        if (!lim || Math.abs(kf.length - flat.length) > lim) continue;
        var d = lev(kf, flat, lim);
        if (d <= max && d < bd) { bd = d; hit = pr.keys[n][1]; }
        else if (d <= nearMax && d < bn) { bn = d; near = pr.keys[n][1]; }
      }
    }
    return hit ? { tier: hit.tier, name: hit.name, gen: hit.gen, typed: typed } : { tier: -1, typed: typed, near: near };
  }
  // Both players get the SAME prompts in the same order, so it's fair.
  function makeDeck(topic) {
    var pool = PROMPTS.filter(function (p) { return topic === 'mixed' || p.cat === topic; });
    var list = shuffle(pool.length ? pool : PROMPTS);
    return function (i) { return list[i % list.length]; };
  }

  /*
    Daily 7: everyone in the world gets the same 7 prompts on the same day.
    The date picks them. Days walk through a fixed shuffled order of all
    prompts, so you see every prompt once before any comes back.
  */
  function today() { var d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  function dailyDeck(day) {
    var all = PROMPTS.slice().sort(function (a, b) { return a.q < b.q ? -1 : 1; }), n = all.length;
    var orders = {};
    function order(c) {  // the c-th lap through all prompts, shuffled the same way for everyone
      if (!orders[c]) {
        var a = all.slice();
        for (var i = n - 1; i > 0; i--) { var j = Math.floor(hash(c, i, 777) * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
        orders[c] = a;
      }
      return orders[c];
    }
    return function (i) { var k = day * 7 + (i % 7); return order(Math.floor(k / n))[k % n]; };
  }
  function dailyKey() { return 'mined-daily-' + today(); }

  /*
    Big answer banks. js/banks/index.js lists which prompts have one; the file
    itself is only loaded when that prompt is in your match. Its answers are
    added after the handwritten ones, which always win. The bot and the
    "Rare finds" list stick to the handwritten answers, so they say things
    people recognise.
  */
  var bankState = {};
  // Variant prompts ("Name a footballer who has played for Liverpool") exist
  // only as bank files: they start empty and fill up when their file loads.
  (window.BANK_PROMPTS || []).forEach(function (v) {
    if (!window.BANK_FILES) window.BANK_FILES = {};
    window.BANK_FILES[v[1]] = v[2];
    PROMPTS.push({ cat: v[0], q: v[1], tiers: [[], [], [], [], []], map: {}, keys: [], bankOnly: true });
  });
  window.MINED_BANK = function (q, tiers) {
    var pr = PROMPTS.filter(function (p) { return p.q === q; })[0];
    if (!pr || pr.bank) return;
    pr.bank = 0;
    tiers.forEach(function (str, t) {
      String(str || '').split(';').forEach(function (entry) {
        var names = entry.split('=').map(function (x) { return x.trim(); }).filter(Boolean);
        if (!names.length) return;
        // If its first name is already an answer, the rest are other names for that answer.
        var ans = pr.map[norm(names[0])] || { name: names[0], tier: t, gen: true };
        if (ans.gen && ans.tier !== t) ans = { name: names[0], tier: t, gen: true };
        names.forEach(function (n) {
          var k = norm(n);
          if (k && !(k in pr.map)) { pr.map[k] = ans; pr.keys.push([k.replace(/ /g, ''), ans]); pr.bank++; }
        });
        if (pr.bankOnly && ans.tier === t && pr.tiers[t].indexOf(ans) < 0) pr.tiers[t].push(ans);  // no handwritten answers, so the bot uses these
      });
    });
  };
  function loadBank(pr) {
    var file = window.BANK_FILES && window.BANK_FILES[pr.q];
    if (!file || bankState[file]) return;
    bankState[file] = 'loading';
    var s = document.createElement('script');
    s.src = 'js/banks/' + file + '.js';
    s.onload = function () { bankState[file] = 'done'; };
    s.onerror = function () { bankState[file] = 'failed'; };
    document.head.appendChild(s);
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
  var ICE = rgb('#d6f2ff'), GOLD = rgb('#e8a92a'), GOLD_HI = rgb('#fff1a0'), GEMS = [rgb('#ff3d5a'), rgb('#3d7bff'), rgb('#2ee68a')];
  var RSH = [0.6, 0.76, 0.9, 1.04];
  var BONE = ['X.....X', 'XXXXXXX', 'X.....X'];
  var CARTSPR = ['.o.oo.oo.o.', 'MMMMMMMMMMM', '.MmmmmmmmM.', '.MmmmmmmmM.', '..MMMMMMM..', '..k.....k..'];

  var LAY = T.layers.map(function (L, i) {
    var next = T.layers[i + 1];
    return {
      L: L, i: i, top: rgb(L.top), bot: rgb(L.bottom), speck: rgb(L.speck),
      glow: L.glow ? rgb(L.glow) : null, kind: L.glowKind || '',
      y0: L.from * PXM, y1: next ? next.from * PXM : L.from * PXM + 900,
      roots: has(L, 'roots'), bones: has(L, 'bones'), tites: has(L, 'stalactites') || has(L, 'icicles'),
      mites: has(L, 'stalagmites'), shrooms: has(L, 'mushrooms'), crystals: has(L, 'crystals'),
      ruins: has(L, 'ruins'), lava: L.pool === 'lava', ice: L.pool === 'ice', dry: L.pool === 'none', wet: !!L.wet,
      fossils: has(L, 'fossils'), icicles: has(L, 'icicles'), worms: has(L, 'glowworms'),
      giant: has(L, 'giantShrooms'), hoard: has(L, 'hoard'), stars: has(L, 'stars'),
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
    var r = rng(seed), W = T.world, w = { seed: seed, foes: [], tunnels: [] }, y;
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
    if (Ld.kind === 'gold') {                                    // veins of raw gold
      var gv = Math.abs(noise(x / 30, y / 24, s + 61) - 0.5);
      if (gv < 0.0035) { setc(b < 0.4 ? GOLD_HI : GOLD, 1); EM = 0.5; return; }
      if (gv < 0.008) { mixc(BASE, GOLD, 0.25); return; }
    }
    if (Ld.fossils) {                                            // ammonites and ribcages in the rock
      cxl = Math.floor(x / 56); cyl = Math.floor(y / 44);
      if (hash(cxl, cyl, s + 44) < 0.45) {
        dx = x - (cxl * 56 + 18 + Math.floor(hash(cxl, cyl, s + 45) * 20));
        dy = y - (cyl * 44 + 13 + Math.floor(hash(cxl, cyl, s + 46) * 16));
        if (hash(cxl, cyl, s + 47) < 0.5) {
          var rr = Math.sqrt(dx * dx + dy * dy);
          if (rr <= 10.5) {
            var turn = mod(rr + Math.atan2(dy, dx) / 6.283 * 3, 3);
            if (turn < 1.1 || rr > 9.6) return setc(BONECOL, dy < 0 ? 1 : 0.8);
            return mixc(BASE, BONECOL, 0.3);
          }
        } else {
          var sk = dx - 20;
          if (sk * sk / 20 + dy * dy / 8 <= 1) return setc(BONECOL, (sk === 1 && dy === -1) ? 0.25 : sk < 0 ? 0.85 : 1);
          if (dy >= 0 && dy <= 1 && dx >= -18 && dx <= 15) return setc(BONECOL, dy ? 0.8 : 1);
          if (dy > 1 && dy <= 12 && dx >= -18 && dx <= 15 && mod(dx + 18 - Math.floor(dy * dy / 14), 4) === 0) return setc(BONECOL, 0.95 - dy * 0.04);
        }
      }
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
    if (!Ld.dry && d <= 2 && y > 14 && dn[k - 2] === d && dn[k + 2] === d && dn[k - 1] === d && dn[k + 1] === d) {
      if (noise(x / 38, y / 30, s + 70) > (Ld.lava ? 0.42 : Ld.wet ? 0.4 : 0.56)) {
        if (Ld.ice) return setc(ICE, d === 2 ? 1.08 : (hash(x, y, s + 72) < 0.15 ? 1 : 0.78));
        if (Ld.lava) { EM = 1.5; return setc(d === 2 ? (b < 0.6 ? LAVA_HI : LAVA) : (noise(x / 4, y / 3, s + 71) > 0.5 ? LAVA : LAVA_D), 1); }
        return setc(WATER, d === 2 ? 1.6 : (b < 0.5 ? 1 : 0.8));
      }
    }
    // Glowworms: silk threads hanging from the ceiling, each with a glowing tip.
    if (Ld.worms) {
      g = Math.floor(x / 3);
      if (hash(g, 9, s + 84) < 0.45) {
        L = 2 + Math.floor(hash(g, 10, s + 84) * 16);
        if (x === g * 3 + 1) {
          if (u < L) return setc(Ld.glow, 0.28);
          if (u <= L + 1) { EM = 0.7; return setc(u === L ? WHITE : Ld.glow, u === L ? 0.95 : 1.1); }
        }
      }
    }
    // Stalactites (or icicles) hanging from the ceiling.
    if (Ld.tites) {
      g = Math.floor(x / 6);
      if (hash(g, Ld.i, s + 80) < (Ld.icicles ? 0.7 : 0.5)) {
        c0 = g * 6 + 1 + Math.floor(hash(g, 1, s + 80) * 4); L = 3 + hash(g, 2, s + 80) * (Ld.icicles ? 14 : 9);
        wdt = L * (1 - Math.abs(x - c0) / 2.4);
        if (u < wdt) {
          if (Ld.icicles) { if (x === c0 && u + 1 >= Math.floor(wdt)) EM = 0.15; return setc(ICE, x < c0 ? 1 : x === c0 ? 0.9 : 0.7); }
          return setb(x <= c0 ? 0.95 : 0.7);
        }
      }
    }
    // Giant mushrooms: a pale stem and a glowing, spotted cap.
    if (Ld.giant) {
      g = Math.floor(x / 30);
      if (hash(g, 11, s + 85) < 0.6) {
        c0 = g * 30 + 15 + Math.floor((hash(g, 12, s + 85) - 0.5) * 8);
        var SH = 9 + Math.floor(hash(g, 13, s + 85) * 18), CW = 6 + Math.floor(hash(g, 14, s + 85) * 7), CH = 2 + Math.floor(CW / 2);
        var ax = Math.abs(x - c0);
        if (d + u >= SH + CH + 2) {
          if (ax <= 1 && d < SH) return setc(BONECOL, x < c0 ? 0.85 : x === c0 ? 0.7 : 0.55);
          var hy = d - SH;
          if (hy >= 0 && hy <= CH && ax <= CW * Math.sqrt(1 - (hy / (CH + 0.5)) * (hy / (CH + 0.5)))) {
            EM = 0.45;
            if (hy === 0) return setc(Ld.glow, 0.55);                                    // gills
            if (hash(x >> 1, y >> 1, s + 86) < 0.13) return setc(WHITE, 0.92);          // spots
            return setc(Ld.glow, x < c0 ? 1.05 : 0.8);
          }
        }
      }
    }
    // Hoards: heaps of gold coins (and the odd gem) on the floor.
    if (Ld.hoard && d < 9) {
      g = Math.floor(x / 30);
      if (hash(g, 15, s + 87) < 0.6) {
        c0 = g * 30 + 15; var hw = 6 + hash(g, 16, s + 87) * 9, hh = 2 + hash(g, 17, s + 87) * 6;
        var mh = hh * (1 - (x - c0) * (x - c0) / (hw * hw));
        if (d < mh) {
          var gr = hash(x, y, s + 88);
          EM = 0.25;
          if (gr < 0.035) return setc(GEMS[Math.floor(gr * 1000) % 3], 1.1);
          return setc(gr < 0.3 ? GOLD_HI : GOLD, d + 1 >= mh ? 1.08 : (b < 0.5 ? 0.92 : 0.78));
        }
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
    // The abyss: caves open onto a starfield with drifting nebula clouds.
    if (Ld.stars) {
      var st = hash(x, y, s + 89);
      if (st < 0.005) { EM = 0.3; return setc(WHITE, 0.95); }
      if (st < 0.011) return setc(Ld.glow, 0.85);
      var nb = noise(x / 34, y / 26, s + 93) * 0.7 + noise(x / 11, y / 9, s + 94) * 0.3;
      setb(0.16 * (near ? 0.6 : 1));
      if (nb > 0.52) { var nt = Math.min(0.5, (nb - 0.52) * 2.2) * (b < 0.5 ? 1 : 0.8); mixc(PC.slice(), Ld.glow, nt * 0.55); }
      return;
    }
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
  // How the bot answers: chances (out of 100) of a Coal ... Diamond answer,
  // how often it blanks, and how many seconds it takes.
  var BOT = {
    easy:   { odds: [45, 30, 15, 7, 3],   blank: 0.1,  min: 5, max: 11 },
    normal: { odds: [20, 30, 27, 15, 8],  blank: 0.06, min: 4, max: 9 },
    hard:   { odds: [8, 17, 30, 27, 18],  blank: 0.03, min: 3, max: 7 }
  };
  var match = null, ui = null;
  var camX = 0, camY = 0;

  function startMatch() {
    var parts = settings.match.split('-');
    var local = settings.opponent === 'local', daily = parts[0] === 'daily';
    world = makeWorld((Math.random() * 1e9) | 0);
    tiles.clear();
    match = {
      id: Math.random(), local: local,
      count: +parts[1] || 12, ri: 0, round: null, daily: daily,
      deck: daily ? dailyDeck(today()) : makeDeck(settings.category),
      state: 'countdown',
      startAt: 0, endAt: 0, shake: 0,
      players: [], fx: [], pops: [], shows: [], flash: 0, streaks: [], banner: null, t: 0
    };
    var n1 = $('#name1').value.trim() || 'Player 1';
    var n2 = local ? ($('#name2').value.trim() || 'Player 2') : ('Bot (' + settings.difficulty + ')');
    match.players.push(makePlayer(0, n1, false));
    match.players.push(makePlayer(1, n2, !local));
    for (var i = 0; i < match.count; i++) loadBank(match.deck(i));  // ready by the time the countdown ends
    // During the countdown the cages lower themselves below the grass, ready to dig.
    var t0 = performance.now() + 500;
    match.players.forEach(function (p) { p.from = 0; p.goal = T.transition.startDepth; p.dropAt = t0; p.dropDur = 2.2; });
    buildHud();
    $('#results').classList.add('hidden');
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
      fi: 0, swingUntil: 0, jamUntil: 0, pending: 0, from: 0, dropAt: 0, dropDur: 0, leverAt: -1e9,
      streak: 0, best: 0, answered: 0, correct: 0, qi: -1, q: null, qStart: 0,
      locked: true, done: false, botAt: 0,
      layerIdx: 0, maxY: 0, log: [],
      // You wear what you bought in the Trading Post; the bot dresses up at random.
      look: i === 0 ? Cos.myLook() : isBot ? Cos.randomLook() : Cos.defaultLook()
    };
  }

  function buildHud() {
    var top = $('#qtop'), bar = $('#qbar');
    top.innerHTML = '';
    var old = bar.querySelector('.qpanel'); if (old) bar.removeChild(old);
    match.players.forEach(function (p) {
      var card = $('#card' + p.i);
      card.classList.remove('flash-ok', 'flash-bad');
      card.querySelector('.pname').textContent = p.name;
      p.card = {
        root: card, score: card.querySelector('.pscore'), depth: card.querySelector('.pdepth'),
        layer: card.querySelector('.player-layer'), tag: card.querySelector('.ptag')
      };
    });
    // The prompt sits at the top, the answer box at the bottom, the miners in between.
    // In a game against a friend, you take turns at the answer box.
    var q = document.createElement('div');
    q.className = 'qcard p0';
    q.innerHTML = '<div class="qsteps"></div><div class="qprog"></div><div class="qtext">Get ready...</div><div class="qtimer"><div></div></div>';
    top.appendChild(q);
    var el = document.createElement('div');
    el.className = 'qpanel p0';
    el.innerHTML = '<div class="qresult"></div>' +
      '<form class="qform" autocomplete="off"><input class="field qinput" maxlength="40" spellcheck="false" placeholder="Your answer..." disabled>' +
      '<button class="small qgo" type="submit" disabled>Dig!</button><button class="small qcash hidden" type="button">Cash out</button></form>';
    bar.insertBefore(el, bar.firstChild);
    var steps = '';
    for (var k = 0; k < match.count; k++) steps += '<i></i>';
    q.querySelector('.qsteps').innerHTML = steps;
    ui = {
      root: el, card: q, steps: q.querySelectorAll('.qsteps i'), prog: q.querySelector('.qprog'), text: q.querySelector('.qtext'),
      input: el.querySelector('.qinput'), go: el.querySelector('.qgo'), cash: el.querySelector('.qcash'),
      timer: q.querySelector('.qtimer div'), result: el.querySelector('.qresult')
    };
    el.querySelector('.qform').addEventListener('submit', function (e) {
      e.preventDefault();
      var r = match && match.round;
      if (!r || r.reveal) return;
      var p = activePlayer();
      if (p.isBot) return;
      // An empty box: cash out if you've banked something; otherwise it's just a stray Enter.
      if (!norm(ui.input.value) && r.dig[p.i].banked && !classic()) { cashOut(p); return; }
      if (!norm(ui.input.value)) {
        ui.result.innerHTML = '<span class="wait">Type an answer first!</span>';
        ui.root.classList.remove('shake'); void ui.root.offsetWidth; ui.root.classList.add('shake');
        try { ui.input.focus(); } catch (e2) { /* ignore */ }
        return;
      }
      submit(p, ui.input.value);
    });
    ui.cash.addEventListener('click', function () {
      var r = match && match.round, p = r && activePlayer();
      if (p && !p.isBot) cashOut(p);
      try { ui.input.focus(); } catch (e) { /* ignore */ }
    });
  }

  function countdown() {
    var ov = $('#countdown'), num = $('#countdown-num'), id = match.id, n = 3;
    ov.classList.remove('hidden');
    (function step() {
      if (!match || match.id !== id) { ov.classList.add('hidden'); return; }
      num.textContent = n > 0 ? n : T.words.go;
      num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
      Chip.count(n === 0);
      if (n > 0) { n--; setTimeout(step, 800); }
      else {
        setTimeout(function () { ov.classList.add('hidden'); }, 500);
        match.state = 'playing';
        startRound();
      }
    })();
  }

  function audible(p) { return !p.isBot || match.local; }
  function activePlayer() { return match.local ? match.players[match.round.turn] : match.players[0]; }
  function lockInput() { if (ui) { ui.input.disabled = true; ui.go.disabled = true; } }
  function cageY(p) { return Math.round(p.s * PXM); }

  function flashCard(p, ok) {
    var r = p.card.root;
    r.classList.remove('flash-ok', 'flash-bad'); void r.offsetWidth;
    r.classList.add(ok ? 'flash-ok' : 'flash-bad');
  }

  function botAnswer(pr) {
    var d = BOT[settings.difficulty];
    if (Math.random() < d.blank) return '';
    var r = Math.random() * 100, t = 0;
    while (t < 4 && (r -= d.odds[t]) > 0) t++;
    while (t > 0 && !pr.tiers[t].length) t--;
    return pr.tiers[t].length ? pick(pr.tiers[t]).name : '';
  }

  // A new prompt for both players.
  function startRound() {
    if (!match || match.state !== 'playing') return;
    if (match.ri >= match.count) {
      match.state = 'ending'; lockInput();
      setTimeout(finish, 2000);
      return;
    }
    var pr = match.deck(match.ri), now = performance.now(), d = BOT[settings.difficulty];
    if (pr.bankOnly && !pr.bank) {  // its answers haven't arrived yet
      var file = window.BANK_FILES[pr.q];
      if (bankState[file] !== 'failed' && now - (match.waitSince || (match.waitSince = now)) < 8000) {
        var id = match.id;
        setTimeout(function () { if (match && match.id === id) startRound(); }, 250);
        return;
      }
      match.skip = (match.skip || 0) + 1;  // couldn't load: use the next prompt instead
      match.deck = (function (deck, n) { return function (i) { return deck(i + n); }; })(match.deck, 1);
      match.waitSince = 0;
      loadBank(match.deck(match.count - 1));
      return startRound();
    }
    match.waitSince = 0;
    match.ri++;
    match.round = { pr: pr, answers: [null, null], turn: 0, reveal: false, start: now, dig: [newDig(), newDig()] };
    match.players.forEach(function (p) {
      if (p.isBot) { p.botAt = now + rand(d.min, d.max) * 1000; p.botText = botAnswer(pr); }
    });
    openTurn();
  }
  function openTurn() {
    var r = match.round, p = activePlayer();
    r.turnStart = performance.now();
    r.endAt = r.turnStart + T.round.seconds * 1000;
    ui.root.className = 'qpanel p' + p.i;
    ui.card.className = 'qcard p' + p.i;
    void ui.card.offsetWidth; ui.card.classList.add('enter');
    for (var k = 0; k < ui.steps.length; k++) ui.steps[k].classList.toggle('now', k === match.ri - 1);
    ui.prog.textContent = (match.daily ? 'Daily ' : 'Prompt ') + match.ri + ' of ' + match.count + ' · ' + r.pr.cat + (match.local ? ' · ' + p.name + "'s turn" : '');
    ui.text.textContent = r.pr.q;
    ui.input.value = ''; ui.input.disabled = false; ui.go.disabled = false;
    ui.cash.classList.add('hidden');
    try { ui.input.focus(); } catch (e) { /* not focusable yet */ }
    // Out of the cages and up to the wall. Against the bot, you both dig at once.
    if (match.local) startDigging(p); else match.players.forEach(startDigging);
    ui.result.innerHTML = (match.local && r.turn === 1 ? esc(match.players[0].name) + ' has dug. No peeking! ' : '') +
      (classic() ? 'Go niche: rarer answers score more and drop you deeper.'
        : 'Dig into the wall. Each answer must be <b>rarer</b> than the last. Cash out before it caves in!');
  }

  function badge(res) {
    if (res.tier < 0) return '<span class="tier bad">' + (res.caved ? 'Cave-in' : res.empty ? 'No answer' : 'Not in the mine') + '</span>';
    var R = T.rarity[res.tier];
    return '<span class="tier" style="color:' + R.color + '">' + R.name + ' +' + R.points + '</span>';
  }
  // "rocky road" -> "Rocky Road" for showing on screen.
  function nice(name) { return String(name).replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function said(res) { return res.typed ? '<b>' + esc(res.name ? show2(res) : res.typed) + '</b> ' : ''; }
  // Bank answers come from Wikidata already written properly ("AC/DC", "deadmau5").
  function show2(a) { return a.gen ? a.name : nice(a.name); }

  /*
    Digging. Each prompt, your miner steps out of the cage and digs a tunnel
    into the shaft wall. Every good answer pushes the tunnel one stretch further
    and uncovers a vein of its rarity. Then: dig deeper (the next answer must be
    RARER than the one you've banked) or cash out. A dig that isn't rarer, isn't
    in the mine, or hits an answer your opponent already dug caves the tunnel in,
    and you lose what you banked. Only your deepest answer counts, so leading
    with a common answer on purpose gains you nothing.
    Classic rules: one answer per prompt, no pushing your luck.
  */
  // Each tunnel has a vein of every rarity waiting in the rock: Coal close by, Diamond
  // furthest in. An answer digs straight through to its own vein, so going deeper
  // literally means going further. STR is the gap between veins (fits the screen).
  var COLLAPSE = 1.3;             // seconds for a cave-in to run from the end back to the shaft
  function veinGap() { return clamp(Math.floor((PW / 2 - Math.abs(SHAFT_X[0]) - SHW - 16) / 5), 14, 34); }
  function veinU(tn, tier) { return (tier + 1) * tn.str; }
  function newDig() { return { tunnel: [], banked: null, done: false, busyUntil: 0, started: false, caved: null }; }
  function classic() { return settings.rules === 'classic'; }

  // The miner hops out of the cage and faces the wall, pickaxe ready.
  function startDigging(p) {
    var D = match.round.dig[p.i];
    if (D.started) return;
    D.started = true;
    var tn = { si: p.i, y: cageY(p), len: 0, goal: 0, speed: 0, str: veinGap(), banked: -1, taken: false, active: true,
      caved: false, caveAt: 0, digs: 0, chunks: [], seed: Math.floor(Math.random() * 1e6) };
    world.tunnels.push(tn);
    p.tn = tn; p.mOut = true; p.mx = 0; p.mBack = false; p.mFast = false; p.carry = -1;
  }
  function faceX(tn) { return SHAFT_X[tn.si] + (tn.si === 0 ? -1 : 1) * (SHW + tn.goal); }

  // An answer: from the box, or from the bot.
  function submit(p, text) {
    var r = match && match.round;
    if (!r || r.reveal || match.state !== 'playing') return;
    var D = r.dig[p.i];
    if (D.done || !D.started) return;
    if (!p.isBot && activePlayer() !== p) return;
    var now = performance.now(), id = match.id;
    if (now < D.busyUntil) {   // still swinging at the last one: dig this next
      setTimeout(function () { if (match && match.id === id && match.round === r) submit(p, text); }, D.busyUntil - now + 10);
      return;
    }
    var res = judge(r.pr, text), top = D.banked ? D.banked.tier : -1;
    if (res.empty) { if (p.isBot) timeUp(p); return; }
    if (res.tier < 0) {
      // Not in the mine. Before your first vein (or for a near-miss typo) you just try again.
      if (!p.isBot && (res.near || top < 0)) { retry(p, res); return; }
      return caveIn(p, res, 'notmine');
    }
    var mine = function (a) { return a.name === res.name; };
    if (r.dig[1 - p.i].tunnel.some(mine)) return caveIn(p, res, 'minedout');
    if (D.tunnel.some(mine)) return caveIn(p, res, 'again');
    if (res.tier <= top) return caveIn(p, res, 'notrarer');
    // A good dig: the tunnel pushes on and a new vein shows at the end.
    var tn = p.tn, R = T.rarity[res.tier], last = res.tier >= 4 || classic();
    var target = veinU(tn, res.tier), stretches = (target - tn.goal) / tn.str;
    var digSecs = clamp(0.3 + stretches * 0.28, 0.55, 1.7);   // further veins take longer to reach
    D.tunnel.push(res); D.banked = res; D.busyUntil = now + digSecs * 1000;
    tn.goal = target; tn.speed = (target - tn.len) / digSecs; tn.digs++; p.digUntil = now + digSecs * 1000;
    if (audible(p)) Sfx.dig(Math.ceil(stretches));
    setTimeout(function () {
      if (!match || match.id !== id) return;
      tn.banked = res.tier;
      burst(faceX(tn), tn.y - 9, R.color, 8 + res.tier * 7, 34);
      popAt(faceX(tn), tn.y - 24, R.name + '!', R.color);
      if (audible(p)) Sfx.vein(res.tier);
    }, digSecs * 1000);
    if (!p.isBot) {
      ui.input.value = '';
      ui.result.innerHTML = said(res) + '<span class="tier" style="color:' + R.color + '">' + R.name + ' vein</span>' +
        (last ? (res.tier >= 4 ? ' Nothing is rarer than Diamond. Cashing out!' : ' Cashing out!')
          : ' <span class="wait">Banked +' + R.points + '. Dig deeper (rarer than ' + R.name + ') or cash out.</span>');
      setCash(p);
    }
    if (last) setTimeout(function () { if (match && match.id === id && match.round === r) cashOut(p); }, digSecs * 1000 + 350);
    else if (p.isBot) botPlan(p);
  }

  // Not in the mine: no harm done, have another go (with a suggestion for a typo).
  function retry(p, res) {
    if (res.near) {
      // Put the suggestion in the box, selected: Enter digs it, typing replaces it.
      ui.result.innerHTML = '<b>' + esc(res.typed) + '</b> <span class="tier bad">isn\'t in the mine.</span> Did you mean <b>' +
        esc(show2(res.near)) + '</b>? <span class="wait">Enter to dig it, or type another.</span>';
      ui.input.value = show2(res.near);
    } else {
      ui.result.innerHTML = '<b>' + esc(res.typed) + '</b> <span class="tier bad">isn\'t in the mine</span> <span class="wait">Try another!</span>';
      ui.input.value = '';
    }
    ui.root.classList.remove('shake'); void ui.root.offsetWidth; ui.root.classList.add('shake');
    if (audible(p)) Chip.bad();
    try { ui.input.focus(); if (res.near) ui.input.select(); } catch (e) { /* ignore */ }
  }

  // Take what you've banked back to the cage.
  function cashOut(p) {
    var r = match && match.round;
    if (!r || r.reveal) return;
    var D = r.dig[p.i], now = performance.now(), id = match.id;
    if (D.done || !D.banked) return;
    if (now < D.busyUntil) { setTimeout(function () { if (match && match.id === id && match.round === r) cashOut(p); }, D.busyUntil - now + 20); return; }
    D.done = true;
    p.tn.taken = true;
    p.carry = D.banked.tier; p.mBack = true;
    if (audible(p)) Chip.coin();
    finishTurn(p, D.banked);
  }

  // The tunnel comes down. Whatever you banked is buried.
  function caveIn(p, res, why) {
    var r = match.round, D = r.dig[p.i], now = performance.now(), tn = p.tn;
    D.done = true; D.caved = why;
    tn.caved = true; tn.caveAt = now + 250; tn.len = Math.max(tn.len, 1);   // a creak, then it comes down
    p.jamUntil = now + 1500; p.mBack = true; p.mFast = true; p.carry = -1;
    if (p.i === 0 || match.local) match.shake = COLLAPSE + 0.4;
    if (audible(p)) Sfx.cave();
    finishTurn(p, { tier: -1, caved: why, typed: res.typed, name: res.name, gen: res.gen, was: res.tier, lost: D.banked });
  }

  // Out of time: cash out what you have, or come back empty-handed.
  function timeUp(p) {
    var D = match.round.dig[p.i];
    if (D.done) return;
    if (D.banked) { D.busyUntil = 0; return cashOut(p); }
    D.done = true; p.mBack = true;
    finishTurn(p, { tier: -1, empty: true });
  }

  // The cash-out button shows what you'd take home.
  function setCash(p) {
    var D = match.round.dig[p.i], b = ui.cash;
    if (!D.banked || D.done || p.isBot || classic()) { b.classList.add('hidden'); return; }
    var R = T.rarity[D.banked.tier];
    b.classList.remove('hidden');
    b.innerHTML = 'Cash out <span style="color:' + R.color + '">' + R.name + ' +' + R.points + '</span>';
  }

  // A player is done with this prompt (cashed out, caved in, or out of time).
  function finishTurn(p, res) {
    var r = match.round, now = performance.now(), id = match.id;
    r.answers[p.i] = res;
    p.answered++;
    var secs = (now - (match.local ? r.turnStart : r.start)) / 1000;
    if (res.tier >= 0) {
      var D = T.dig, R = T.rarity[res.tier];
      p.correct++; p.streak++; p.best = Math.max(p.best, p.streak);
      p.pending = R.meters + Math.min(p.streak - 1, D.streakCap) * D.streakBonus + (secs <= D.quickSeconds ? D.quickBonus : 0);
      p.log.push({ q: r.pr.q, a: res.name, gen: res.gen, tier: res.tier, digs: r.dig[p.i].tunnel.length });
    } else {
      p.streak = 0; p.pending = 0;
      p.log.push({ q: r.pr.q, tier: -1, caved: res.caved });
    }
    if (!p.isBot) {
      lockInput(); ui.cash.classList.add('hidden');
      var msg = res.caved ? caveText(res, match.players[1 - p.i]) : res.empty ? '<span class="tier bad">Time\'s up!</span>' : said(res) + badge(res) + ' Cashed out!';
      ui.result.innerHTML = match.local && p.i === 0 ? msg + ' <span class="wait">Pass to ' + esc(match.players[1].name) + '.</span>'
        : msg + (!match.local ? ' <span class="wait">Waiting for ' + esc(match.players[1].name) + '...</span>' : '');
      // Once you're done, the bot doesn't keep you waiting long.
      r.hurry = true;
      match.players.forEach(function (b) { if (b.isBot && !r.dig[b.i].done) b.botAt = Math.min(b.botAt, now + rand(700, 1500)); });
    }
    if (match.local && r.turn === 0) {
      r.turn = 1;
      setTimeout(function () { if (match && match.id === id && match.round === r) openTurn(); }, 1600);
      return;
    }
    // A cave-in gets time to finish coming down before the reveal.
    var cav = r.answers.some(function (a) { return a && a.caved; });
    if (r.answers[0] && r.answers[1]) setTimeout(function () { if (match && match.id === id && match.round === r) reveal(); }, cav ? 2000 : 900);
  }
  function caveText(res, opp) {
    var w = '<b>' + esc(res.name ? show2(res) : res.typed) + '</b>';
    var why = res.caved === 'notmine' ? w + ' isn\'t in the mine'
      : res.caved === 'minedout' ? w + ' was already dug by ' + esc(opp.name) + ': mined out'
      : res.caved === 'again' ? 'You already dug ' + w
      : w + ' is only ' + T.rarity[res.was].name + ', not rarer';
    return '<span class="tier bad">Cave-in!</span> ' + why + (res.lost ? '. Your ' + T.rarity[res.lost.tier].name + ' is buried.' : '.');
  }

  // ---- The bot: digs, then pushes its luck (more on Hard) or cashes out ----
  var PUSH = { easy: [0.3, 0.18, 0.08, 0.04], normal: [0.5, 0.36, 0.22, 0.1], hard: [0.66, 0.52, 0.38, 0.2] };
  var SKILL = { easy: 0.45, normal: 0.6, hard: 0.72 };
  function botPlan(p) {
    var r = match.round, D = r.dig[p.i], now = performance.now(), top = D.banked.tier;
    var go = !classic() && top < 4 && Math.random() < PUSH[settings.difficulty][top] && r.endAt - now > 6000;
    p.botAt = D.busyUntil + (r.hurry ? rand(0.6, 1.3) : rand(1.6, 3.6)) * 1000;
    p.botText = go ? botNext(r.pr, D) : null;   // null: cash out
  }
  function botNext(pr, D) {
    var top = D.banked.tier, used = {}, t, pool = [];
    D.tunnel.forEach(function (a) { used[a.name] = 1; });
    var fresh = function (list) { return list.filter(function (a) { return !used[a.name]; }); };
    if (Math.random() < SKILL[settings.difficulty]) {
      for (t = 4; t > top; t--) if (fresh(pr.tiers[t]).length && (!pool.length || Math.random() < 0.6)) pool = fresh(pr.tiers[t]);
    }
    if (!pool.length) for (t = 0; t <= top; t++) pool = pool.concat(fresh(pr.tiers[t]));   // misjudged: not rarer
    return pool.length ? pick(pool).name : '';
  }

  // Show both answers, and a few rare ones nobody thought of.
  function reveal() {
    var r = match.round, P = match.players, id = match.id;
    r.reveal = true; lockInput();
    P.forEach(function (p) { if (p.tn) p.tn.active = false; });   // the veins ahead fade back into the rock
    var mine = r.answers[0], st = ui.steps[match.ri - 1];
    if (st) { st.classList.remove('now'); st.style.background = mine.tier >= 0 ? T.rarity[mine.tier].color : '#5a2a2a'; }
    var best = Math.max(r.answers[0].tier, r.answers[1].tier), pool = [];
    for (var t = Math.max(best + 1, 3); t <= 4; t++) pool = pool.concat(r.pr.tiers[t]);
    var ex = shuffle(pool).slice(0, 3).map(function (a) { return esc(nice(a.name)); }).join(', ');
    ui.result.innerHTML = P.map(function (p) {
      var res = r.answers[p.i], D = r.dig[p.i], way = D.tunnel.slice(0, res.caved ? D.tunnel.length : -1);
      var path = way.map(function (a) { return '<span style="color:' + T.rarity[a.tier].color + '">' + esc(show2(a)) + '</span>'; }).join(' → ');
      var end = res.caved ? '<s>' + esc(res.name ? show2(res) : res.typed) + '</s> ' + badge(res) : said(res) + badge(res);
      return '<span class="who p' + p.i + '">' + esc(p.name) + ':</span> ' + (path ? path + ' → ' : '') + end;
    }).join('<br>') + (ex ? '<div class="rarer">Rare finds: ' + ex + '</div>' : '');
    ui.timer.style.width = '0%';
    var X = T.transition, live = function () { return match && match.id === id && match.state === 'playing' && match.round === r; };
    // 1. Each answer's rarity bursts out over its cage.
    P.forEach(function (p, k) {
      var res = r.answers[p.i];
      setTimeout(function () {
        if (!live()) return;
        if (res.tier >= 0) p.score += T.rarity[res.tier].points;
        flashCard(p, res.tier >= 0);
        showRarity(p, res);
      }, k * X.stagger * 1000);
    });
    // 2. The miners pull their levers...
    setTimeout(function () {
      if (!live()) return;
      var any = false;
      P.forEach(function (p) { if (p.pending > 0) { p.leverAt = performance.now(); any = true; } });
      if (any) Sfx.lever();
    }, X.leverAfter * 1000);
    // 3. ...and the cages ease down. The prompt slides away meanwhile.
    setTimeout(function () {
      if (!live()) return;
      var now = performance.now(), longest = 0;
      P.forEach(function (p) {
        if (p.pending <= 0) return;
        var dist = p.pending;
        p.from = p.s; p.goal += dist; p.pending = 0;
        p.dropAt = now; p.dropDur = clamp(X.dropBase + dist * X.dropPerMeter, X.dropMin, X.dropMax);
        longest = Math.max(longest, p.dropDur);
      });
      if (longest) Sfx.rumble(longest);
      ui.card.classList.add('leave');
      setTimeout(function () { if (live()) startRound(); }, (longest + X.settle) * 1000);
    }, X.dropAfter * 1000);
  }

  // The big rarity reveal over a cage (drawn smooth, on the overlay).
  function showRarity(p, res) {
    var tier = res.tier, R = tier >= 0 ? T.rarity[tier] : null, col = R ? R.color : '#ff8a8a';
    match.shows.push({ p: p, tier: tier, t: 0, name: R ? R.name + '!' : res.caved === 'minedout' ? 'Mined out!' : res.caved ? 'Cave-in!' : (res.empty ? 'Too slow' : 'Not in the mine'),
      pts: R ? '+' + R.points : '+0', word: R ? show2(res) : '', color: col });
    var n = R ? 10 + tier * 16 : 6;
    burst(SHAFT_X[p.i], cageY(p) - 9, col, n, 30 + Math.max(0, tier) * 14);
    if (tier >= 3) burst(SHAFT_X[p.i], cageY(p) - 9, '#ffffff', 8 + tier * 6, 70);
    if (tier === 4) match.flash = 1;
    if (tier < 0) rockfall(p);
    if (audible(p)) Sfx.rarity(tier);
  }

  document.addEventListener('keydown', function (e) {
    if ($('#menu').classList.contains('active') && e.key === 'Enter' && e.target.tagName !== 'BUTTON') { startMatch(); return; }
    // Start typing anywhere: the keys go into the answer box.
    if (match && ui && !ui.input.disabled && document.activeElement !== ui.input && e.key.length === 1) ui.input.focus();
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
    // The ride down: starts gently, builds up, then glides to a stop (smootherstep).
    if (p.dropDur > 0) {
      var k = clamp((now - p.dropAt) / (p.dropDur * 1000), 0, 1), dist = p.goal - p.from;
      p.s = p.from + dist * k * k * k * (k * (k * 6 - 15) + 10);
      p.vel = dist * 30 * k * k * (1 - k) * (1 - k) / p.dropDur;
      if (k >= 1) { p.s = p.goal; p.vel = 0; p.dropDur = 0; p.landAt = now; }
    } else p.vel = 0;
    if (p.tn && !p.tn.caved && p.tn.len < p.tn.goal) p.tn.len = Math.min(p.tn.goal, p.tn.len + p.tn.speed * dt);
    if (p.mOut && p.tn) {
      var tn = p.tn, side = p.i === 0 ? -1 : 1;
      var want = p.mBack ? 0 : Math.max(SHW - 3, SHW + tn.len - 4), sp = p.mFast ? 160 : p.mBack ? 110 : 140;
      var mv = clamp(want - p.mx, -sp * dt, sp * dt);
      p.mx += mv; p.mVel = mv / Math.max(dt, 0.001);
      if (p.mBack && p.mx < 0.5) { p.mOut = false; p.mx = 0; p.mFast = false; }
      if (now < p.digUntil) for (var ch = 0; ch < 2; ch++) if (Math.random() < dt * 22) {   // rock flying off the face
        var fxx = SHAFT_X[p.i] + side * (SHW + tn.len);
        match.fx.push({ x: fxx, y: tn.y - rand(3, 15), vx: -side * rand(20, 80), vy: rand(-60, -10), g: 240, life: 0.5, c: Math.random() < 0.5 ? '#8a7560' : '#5a4636', sz: Math.random() < 0.35 ? 2 : 1 });
      }
      // The further in, the more it complains: dust and pebbles from the roof, creaking props.
      var deep = tn.len / (tn.str * 5);
      if (!tn.caved && !p.mBack && tn.len > tn.str) {
        if (Math.random() < dt * (1 + deep * 9)) match.fx.push({ x: SHAFT_X[p.i] + side * (SHW + rand(2, tn.len)), y: tn.y - 17, vx: rand(-3, 3), vy: 8, g: 110, life: 0.8, c: Math.random() < 0.7 ? '#8a7560' : '#b8a68c', sz: 1 });
        if (deep > 0.5 && Math.random() < dt * deep * 2) match.fx.push({ x: SHAFT_X[p.i] + side * (SHW + rand(2, tn.len)), y: tn.y - 17, vx: 0, vy: 20, g: 260, life: 0.5, c: '#5a4636', sz: 2 });
        if (audible(p) && Math.random() < dt * (0.15 + deep * 0.6)) Sfx.creak();
      }
    }
    var y = p.s * PXM, sx = SHAFT_X[p.i];
    // The first explorer past a tunnel creature defeats it (just for show).
    while (p.fi < world.foes.length && world.foes[p.fi].y <= y) {
      var f = world.foes[p.fi++];
      if (f.claimed >= 0) continue;
      f.claimed = p.i; f.at = match.t;
      p.swingUntil = now + 500;
      burst(0, f.y - 5, f.type.color, 22, 60);
      popAt(0, f.y - 16, f.type.name + '!', '#ffd23f');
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
    match.shows.forEach(function (q) { q.t += dt; });
    match.shows = match.shows.filter(function (q) { return q.t < T.transition.showSeconds; });
    match.flash = Math.max(0, match.flash - dt * 2.2);
    match.pops = match.pops.filter(function (q) { return q.t < 1.4; });
    if (match.banner) { match.banner.t += dt; if (match.banner.t > 2.8) match.banner = null; }
  }

  /* ================= 8. Drawing each frame ================= */
  var cv = $('#world'), pc = cv.getContext('2d');
  var S = 4, PW = 300, PH = 200, visH = 150;
  var lightCv = document.createElement('canvas'), lg = lightCv.getContext('2d'), lightImg = null, LB = null;
  // Text over the world is drawn smooth, at full screen resolution, on its own canvas.
  var tcv = $('#fxtext'), ox = tcv.getContext('2d'), DPR = 1, VW = 1280, VH = 720;
  var UI_FONT = "'Fredoka', 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  var mouse = { x: -1, y: -1, seen: false };

  function resize() {
    var vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
    S = Math.max(2, Math.round(vh / T.pixel.targetHeight));
    while (S > 2 && vw / S < T.pixel.minWidth) S--;
    PW = Math.ceil(vw / S); PH = Math.ceil(vh / S);
    cv.width = PW; cv.height = PH;
    cv.style.width = PW * S + 'px'; cv.style.height = PH * S + 'px';
    lightCv.width = PW; lightCv.height = PH;
    DPR = window.devicePixelRatio || 1; VW = vw; VH = vh;
    tcv.width = Math.round(vw * DPR); tcv.height = Math.round(vh * DPR);
    tcv.style.width = vw + 'px'; tcv.style.height = vh + 'px';
    lightImg = lg.createImageData(PW, PH); LB = new Float32Array(PW * PH);
    for (var k = 0; k < PW * PH; k++) { lightImg.data[k * 4] = 7; lightImg.data[k * 4 + 1] = 4; lightImg.data[k * 4 + 2] = 12; }
  }
  window.addEventListener('resize', function () { if (match) resize(); });
  function trackMouse(e) { mouse.x = e.clientX / S; mouse.y = e.clientY / S; mouse.seen = true; }
  $('#play').addEventListener('pointermove', trackMouse);
  $('#play').addEventListener('pointerdown', trackMouse);

  function updateCamera(dt) {
    var P = match.players, fy = match.local ? (P[0].s + P[1].s) / 2 : P[0].s, sh = 0;
    var top = hudTop();
    visH = PH - Math.ceil(qbarHeight() / S);  // the bottom of the open area, above the answer box
    if (match.shake > 0) { match.shake -= dt; sh = Math.round((Math.random() - 0.5) * 5 * Math.min(1, match.shake * 3)); }
    camY = Math.round(fy * PXM) - top - Math.round((visH - top) * T.camera.focusY) + sh;
    camX = -Math.floor(PW / 2);
  }

  var frameNo = 0;
  var qbarCache = { t: -1, h: 0 }, qtopCache = { t: -1, h: 0 };
  function qtopBottom() {
    if (frameNo !== qtopCache.t) { qtopCache.t = frameNo; var h = $('.hud'); qtopCache.h = h ? h.offsetTop + h.offsetHeight : 0; }
    return qtopCache.h;
  }
  function qbarHeight() {
    if (frameNo !== qbarCache.t) { qbarCache.t = frameNo; qbarCache.h = $('#qbar').offsetHeight || 0; }
    return qbarCache.h;
  }

  var last = performance.now();
  function loop() {
    var now = performance.now();   // same clock as the countdown and answer timers
    var dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
    frameNo++;
    if ($('#menu').classList.contains('active') && window.Title) window.Title.draw(now / 1000);
    if (match && world && $('#play').classList.contains('active')) {
      match.t += dt;
      if (match.state === 'playing' && match.round && !match.round.reveal) {
        var r = match.round, ap = activePlayer(), left = Math.max(0, r.endAt - now);
        ui.timer.style.width = (left / (T.round.seconds * 1000) * 100).toFixed(1) + '%';
        ui.timer.parentNode.classList.toggle('low', left < 5000);
        if (!ap.isBot && r.dig[ap.i].started && !r.dig[ap.i].done && left <= 0) timeUp(ap);
        match.players.forEach(function (p) {
          var D = r.dig[p.i];
          if (!p.isBot || D.done || !D.started) return;
          if (left <= 0) timeUp(p);
          else if (now >= p.botAt) { if (p.botText === null) cashOut(p); else submit(p, p.botText); }
        });
      }
      match.players.forEach(function (p) { updatePlayer(p, dt, now); });
      updateCollapses(dt, now);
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
    ox.setTransform(DPR, 0, 0, DPR, 0, 0); ox.clearRect(0, 0, VW, VH);
    var vis = drawTiles(g);
    var P = match.players;
    P.forEach(function (p) { drawHeadgear(g, p); });
    drawSparkles(g, vis, t);
    drawRoamers(g, vis, t);
    drawFoes(g, t);
    drawTunnels(g, t, now);
    P.forEach(function (p) { drawCage(g, p, t, now); });
    P.forEach(function (p) { drawOutMiner(g, p, t, now); });
    drawFx(g);
    drawLighting(g, vis, t);
    drawSpeed(g, dt);
    P.forEach(function (p) { drawNameTag(g, p); });
    drawPops(g);
    P.forEach(function (p) { drawOffscreen(g, p); });
    drawGauge(g);
    drawBanner(g);
    drawShows(t);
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
    if (cy - 20 > top) px(g, sx, top, 1, cy - 20 - top, ROPE);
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
  var MINER = [
    '...yyy...',
    '..yyyyyL.',
    '.YYYYYYYY',
    '..hssss..',
    '..hsssk..',
    '..ssssss.',
    '...hhhh..',
    '..cCcccc.',
    '.ccCcccc.',
    '.s.BBB.s.',
    '..pp.pp..',
    '..kk.kk..'];
  function pline(g, x0, y0, x1, y1, c) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    g.fillStyle = c;
    for (var i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1);
  }
  function drawCage(g, p, t, now) {
    var fast = Math.abs(p.vel) > 45, jit = fast && Math.random() < 0.3 ? 1 : 0;
    var sx = SHAFT_X[p.i] - camX + jit, fy = cageY(p) - camY;
    if (fy < -26 || fy > PH + 20) return;
    var face = p.i === 0 ? 1 : -1;
    // The lever: up while waiting, pulled down for the ride, back up on landing.
    var lt = now - p.leverAt, L = 0, landed = p.landAt > p.leverAt && p.dropDur === 0;
    if (p.leverAt > 0) L = landed ? Math.max(0, 1 - (now - p.landAt) / 400) : clamp((lt - 260) / 280, 0, 1);
    var reaching = p.leverAt > 0 && !landed && lt < 1500;
    drawRig(g, sx, fy, {
      face: face, team: T.colors.players[p.i], look: p.look, t: t, now: now, L: L, reaching: reaching, lt: lt,
      stunned: now < p.jamUntil, swing: now < p.swingUntil, moving: Math.abs(p.vel) > 5, empty: p.mOut
    });
    // Sparks off the guide rails at full speed.
    if (fast && Math.random() < 0.6) {
      var side = Math.random() < 0.5 ? -1 : 1;
      match.fx.push({ x: SHAFT_X[p.i] + side * 8, y: cageY(p) - rand(0, 14), vx: side * rand(10, 40), vy: rand(-60, -10), g: 200, life: 0.25, c: Math.random() < 0.5 ? '#ffd23f' : '#ff8a3d', sz: 1 });
    }
    // Your trail, left behind in the shaft as you ride down.
    if (Math.abs(p.vel) > 8 && p.look.trail.id !== 'sparks') {
      for (var k = 0; k < 2; k++) match.fx.push(trailBit(p.look.trail, SHAFT_X[p.i] + rand(-9, 9), cageY(p) - 19 - rand(0, 4), t));
    }
  }
  // ---- Tunnels dug into the shaft walls (they stay, so you see your past rounds) ----
  var RUBBLE = ['#5a4636', '#6e5846', '#3e3026', '#7d6a58', '#4a3a2c'];
  function drawTunnels(g, t, now) {
    world.tunnels.forEach(function (tn) {
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW, yF = tn.y - 2 - camY, str = tn.str;
      if (yF < -30 || yF > PH + 30) return;
      var X = function (u) { return x0 + side * u - camX; };
      var len = Math.round(tn.len), yT = yF - 16, live = tn.active && !tn.caved;
      // Veins waiting further in: you can see them glinting in the rock. Rarer = further, bigger, shinier.
      if (live) for (var vt = 0; vt < 5; vt++) {
        var vu = veinU(tn, vt);
        if (vu > len + 2) drawVein(g, X(vu), yF - 8 + Math.round((hash(vt, tn.seed, 5) - 0.5) * 6), vt, t, 0.8, side);
      }
      if (len < 1) return;
      var front = tn.caved ? collapseFront(tn, now) : 1e9, ck = tn.caved ? (now - tn.caveAt) / (COLLAPSE * 1000) : 0;
      for (var u = 0; u < len; u++) {
        var x = X(u + 1);
        if (x < -1 || x > PW) continue;
        var e = len - u, nar = e < 2 ? 3 : e < 3 ? 1 : 0;              // a rounded end
        var jt = (hash(u, tn.seed, 7) < 0.35 ? 1 : 0) + nar, jb = (hash(u, tn.seed, 9) < 0.25 ? 1 : 0) + (nar > 2 ? 1 : 0);
        var top = yT + jt, bot = yF - jb;
        px(g, x, top - 1, 1, 1, '#070403');
        px(g, x, top, 1, bot - top, '#170e09');
        px(g, x, bot, 1, 1, '#3a2a1c'); px(g, x, bot + 1, 1, 1, '#070403');
        if (u % 3 === 0 && u > 2 && e > 3) px(g, x, bot - 1, 1, 1, css(WOOD_D, 0.9));   // sleepers
        if (u > 2 && e > 3) px(g, x, bot - 2, 1, 1, '#6b6f78');                        // the rail
        if (u > 2 && e > 2 && tn.digs >= 2) px(g, x, top, 1, 1, css(WOOD_D, 0.8));    // planks along the roof
        // Rubble piling up as the roof comes down.
        if (tn.caved && u >= front) {
          var lvl = clamp((ck * COLLAPSE * 1000 - (len - u) / len * COLLAPSE * 1000) / 320, 0, 1);
          var h = Math.round((bot - top) * lvl * (0.85 + hash(u, tn.seed, 11) * 0.15));
          for (var yy = bot - h; yy < bot; yy++) px(g, x, yy, 1, 1, RUBBLE[Math.floor(hash(u, yy + tn.y, 3) * RUBBLE.length)]);
        }
      }
      // Timber frames at every vein you pass, a lantern on every other one, cracks as it gets long.
      for (var k = 1; k * str <= len - 3; k++) {
        var fu = k * str - 3, fx = X(fu), broken = tn.caved && fu >= front;
        if (broken) { pline(g, fx - side * 3, yF - 3, fx + side * 2, yF - 9, css(WOOD_D, 1)); continue; }
        px(g, fx, yT + 1, 1, 15, css(WOOD_D, 1)); px(g, fx + side, yT + 1, 1, 15, css(WOOD, 0.9));
        px(g, fx - 3, yT + 1, 8, 1, css(WOOD, 1.1));
        pline(g, fx - side * 3, yT + 2, fx, yT + 5, css(WOOD_D, 1)); pline(g, fx + side * 4, yT + 2, fx + side, yT + 5, css(WOOD_D, 1));
        if (k % 2 === 1 && tn.active) {   // a hanging lantern
          var lx = fx + side * 4, fl = Math.sin(t * 9 + k) > -0.7;
          px(g, lx, yT + 2, 1, 2, '#3a3a3a'); px(g, lx - 1, yT + 4, 3, 3, '#3a2a1a'); px(g, lx, yT + 5, 1, 1, fl ? '#ffe08a' : '#ffb347');
        }
        if (tn.digs >= 2 && !tn.caved) for (var c = 0; c < 5; c++) px(g, fx + side * (c + 5), yT + 1 + ((c * 7 + k) % 3 === 0 ? 1 : 0), 1, 1, '#050302');
      }
      // A minecart parked at the mouth once it's a proper tunnel.
      if (len > str * 1.6 && !(tn.caved && front < 14)) {
        var cx = X(9);
        px(g, cx - 4, yF - 7, 9, 4, '#4a3a2c'); px(g, cx - 4, yF - 7, 9, 1, '#7d6a58'); px(g, cx - 3, yF - 6, 7, 1, '#2a1d14');
        px(g, cx - 3, yF - 3, 2, 2, '#1d1a22'); px(g, cx + 2, yF - 3, 2, 2, '#1d1a22');
      }
      // The veins you've broken into: the one you're standing at glows in the rock face.
      for (var gt = 0; gt < 5; gt++) {
        var gu = veinU(tn, gt);
        if (gu > len + 1 || (tn.caved && gu >= front)) continue;
        if (gt === tn.banked && !tn.taken && !tn.caved && gu >= len - 1) drawVein(g, X(gu + 1), yF - 9, gt, t, 1, side);
        else if (gt <= tn.banked || gu < len - 2) { var rc = css(rgb(T.rarity[gt].color), 0.55); px(g, X(gu), yT + 1, 2, 1, rc); px(g, X(gu) + side, yF - 1, 1, 1, rc); }
      }
      tn.chunks.forEach(function (c) { var cx2 = X(c.u); px(g, cx2, Math.round(c.y - camY), c.sz, c.sz, c.c); });
    });
  }
  // An ore vein set in the rock. a: how bright (veins further in are half hidden).
  function drawVein(g, x, y, tier, t, a, side) {
    var col = T.rarity[tier].color, c = rgb(col), lit = css(c, 0.35 + 0.65 * a), dark = css(c, 0.25 + 0.35 * a);
    var n = 3 + tier * 2, sp = 2 + tier;
    for (var i = 0; i < n; i++) {
      var dx = Math.round((hash(i, tier, 21) - 0.5) * sp * 2), dy = Math.round((hash(i, tier, 22) - 0.5) * sp * 1.4);
      px(g, x + dx, y + dy, 2, 1, i % 3 ? lit : dark); px(g, x + dx, y + dy + 1, 1, 1, dark);
    }
    px(g, x - 1, y, 3, 1, lit); px(g, x, y - 1, 1, 3, lit);
    // Glints: rarer veins sparkle more.
    for (var s = 0; s <= tier; s++) {
      var ph = t * (2 + tier) + s * 1.7 + tier;
      if (Math.sin(ph) > 0.75 - tier * 0.05) {
        var gx = x + Math.round((hash(s, tier, 31) - 0.5) * sp * 2), gy = y + Math.round((hash(s, tier, 32) - 0.5) * sp);
        px(g, gx, gy, 1, 1, '#ffffff');
        if (tier >= 3) { px(g, gx - 1, gy, 3, 1, 'rgba(255,255,255,0.7)'); px(g, gx, gy - 1, 1, 3, 'rgba(255,255,255,0.7)'); }
      }
    }
  }

  // A cave-in: the roof comes down from the far end back towards the shaft.
  function collapseFront(tn, now) { return tn.len * (1 - clamp((now - tn.caveAt) / (COLLAPSE * 1000), 0, 1)); }
  function updateCollapses(dt, now) {
    world.tunnels.forEach(function (tn) {
      if (!tn.caved || tn.done) return;
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW, yF = tn.y - 2, k = (now - tn.caveAt) / (COLLAPSE * 1000);
      if (k > 0 && k < 1) {
        var uf = collapseFront(tn, now);
        for (var n = 0; n < 4; n++) if (Math.random() < dt * 40) {   // chunks of roof
          var u = uf + rand(0, 10);
          tn.chunks.push({ u: u, y: yF - 16, vy: rand(0, 30), floor: yF - 1 - rand(0, 4), sz: Math.random() < 0.4 ? 3 : 2,
            c: RUBBLE[Math.floor(Math.random() * RUBBLE.length)] });
        }
        if (Math.random() < dt * 30) match.fx.push({ x: x0 + side * uf, y: yF - rand(2, 14), vx: -side * rand(10, 50), vy: rand(-30, 5), g: -10, life: 0.8, c: Math.random() < 0.5 ? '#a89880' : '#8a7a66', sz: 2 });
      }
      if (k >= 1 && !tn.puffed) {   // a cloud of dust blows out into the shaft
        tn.puffed = true;
        for (var d = 0; d < 40; d++) match.fx.push({ x: x0 + side * rand(0, 6), y: yF - rand(0, 16), vx: -side * rand(20, 90), vy: rand(-40, 10), g: -6, life: 0.8 + Math.random() * 0.8, c: Math.random() < 0.5 ? '#b8a68c' : '#8a7a66', sz: Math.random() < 0.5 ? 3 : 2 });
      }
      tn.chunks.forEach(function (c) { if (c.y < c.floor) { c.vy += 420 * dt; c.y = Math.min(c.floor, c.y + c.vy * dt); } });
      if (k > 1.6) { tn.chunks = []; tn.done = true; }
    });
  }

  // A miner out of his cage: walking to the wall, digging, or heading home.
  function drawOutMiner(g, p, t, now) {
    if (!p.mOut || !p.tn) return;
    var side = p.i === 0 ? -1 : 1, x = Math.round(SHAFT_X[p.i] + side * p.mx) - camX, fy = p.tn.y - camY;
    var moving = Math.abs(p.mVel || 0) > 5, step = moving && Math.floor(t * 10) % 2 === 0;
    drawMiner(g, x, fy, { face: p.mBack ? -side : side, look: p.look, team: T.colors.players[p.i], t: t, now: now,
      digging: now < p.digUntil, stunned: now < p.jamUntil, carry: p.carry, step: step, bob: step ? -1 : 0 });
  }

  function trailBit(tr, x, y, t) {
    var c = tr.rainbow ? 'hsl(' + Math.round((t * 160 + Math.random() * 60) % 360) + ',90%,62%)' : tr.colors[Math.floor(Math.random() * tr.colors.length)];
    if (tr.kind === 'bubble') return { x: x, y: y, vx: rand(-6, 6), vy: rand(-25, -8), g: -30, life: 0.9 + Math.random() * 0.6, c: c, sz: Math.random() < 0.4 ? 2 : 1 };
    if (tr.kind === 'star') return { x: x, y: y, vx: rand(-10, 10), vy: rand(-10, 10), g: 0, life: 0.7 + Math.random() * 0.8, c: c, sz: 1 };
    return { x: x, y: y, vx: rand(-8, 8), vy: rand(-40, -15), g: -20, life: 0.35 + Math.random() * 0.35, c: c, sz: Math.random() < 0.3 ? 2 : 1 };
  }
  function hslCol(h, s, l) { return 'hsl(' + Math.round(h % 360) + ',' + s + '%,' + l + '%)'; }
  function rowSprite(g, rows, pal, x, y, flip) {
    var w = rows[0].length;
    for (var r = 0; r < rows.length; r++) for (var c = 0; c < w; c++) {
      var ch = rows[r].charAt(flip ? w - 1 - c : c);
      if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x + c, y + r, 1, 1); }
    }
  }

  // A cage with its miner, dressed in a look (see js/cosmetics.js). (sx, fy) is the
  // bottom centre of the cage. Used in the mine and in the Trading Post preview.
  function minerColors(look, team, t) {
    var O = look.outfit, shirt = team, shade = css(rgb(team), 0.7);
    if (O.rainbow) { shirt = hslCol(t * 90, 85, 60); shade = hslCol(t * 90, 75, 42); }
    else if (O.color) { shirt = O.color; shade = css(rgb(O.color), 0.7); }
    return { s: T.colors.explorerSkin, k: '#1a1010', h: '#6b4226', c: shirt, C: shade, B: '#3a2a1a', p: '#3d4f7a' };
  }
  // The miner on his own. sx is his middle; he stands on the row at fy - 2 (like a cage floor).
  function drawMiner(g, sx, fy, o) {
    var face = o.face, look = o.look, t = o.t, now = o.now, lean = o.lean || 0;
    var pal = minerColors(look, o.team, t), fpal = look.face.pal || {};
    var mx = sx - 4 + face * lean, my = fy - 14 + (o.stunned ? 1 : 0) + lean + (o.bob || 0);
    for (var r = 3; r < MINER.length; r++) {             // the hat goes on last
      var row = look.face.rows[r] || MINER[r], ox = 0, oy = 0;
      if (lean && r >= 10) { ox = -face; oy = -1; }      // feet stay planted
      if (o.step && r >= 10) row = r === 10 ? '...pp....' : '...kk....';   // mid-stride
      for (var c = 0; c < 9; c++) {
        var ch = row.charAt(face > 0 ? c : 8 - c), colr = fpal[ch] || pal[ch];
        if (colr) { g.fillStyle = colr; g.fillRect(mx + c + ox, my + r + oy, 1, 1); }
      }
    }
    rowSprite(g, look.hat.rows, look.hat.pal, mx, my - 1, face < 0);
    // Pickaxe: on his back shoulder, swinging after a fight, or hacking at the rock in front.
    var bf = o.digging ? face : -face, hx = sx + bf * 3, hy = my + 6;
    var ang = o.swing || o.digging ? (Math.sin(now / (o.digging ? 55 : 45)) > 0 ? -0.2 : 1.2) : 0.6;
    g.fillStyle = '#8b5a2b';
    for (var q = 0; q < 6; q++) g.fillRect(hx + Math.round(Math.cos(ang) * q * bf), hy - Math.round(Math.sin(ang) * q), 1, 1);
    var tx = hx + Math.round(Math.cos(ang) * 6 * bf), ty = hy - Math.round(Math.sin(ang) * 6);
    px(g, tx - 1, ty - 1, 3, 1, '#c9ced6'); px(g, tx - 1 - bf, ty, 1, 1, '#c9ced6'); px(g, tx + 1, ty, 1, 1, '#9aa1aa');
    if (o.stunned) {
      for (var st = 0; st < 3; st++) {
        var a = now / 180 + st * 2.1;
        px(g, sx + Math.round(Math.cos(a) * 5), my - 4 + Math.round(Math.sin(a) * 1.5), 1, 1, '#ffd23f');
      }
    }
    if (o.carry >= 0) {   // the gem he's bringing home
      var gc = T.rarity[o.carry].color;
      px(g, sx - 1, my - 6, 3, 3, gc); px(g, sx - 1, my - 6, 1, 1, '#ffffff');
      if (Math.sin(t * 9) > 0.3) px(g, sx + 2, my - 7, 1, 1, '#ffffff');
    }
    return { my: my, pal: pal };
  }

  // A cage with its miner, dressed in a look (see js/cosmetics.js). (sx, fy) is the
  // bottom centre of the cage. Used in the mine and in the Trading Post preview.
  function drawRig(g, sx, fy, o) {
    var face = o.face, look = o.look, t = o.t, F = look.cage.frame;
    var lean = o.reaching && o.lt > 200 && o.lt < 700 ? 1 : 0;
    px(g, sx - 8, fy - 16, 17, 15, F ? F.back : '#24160c');            // back of the cage
    var lbx = sx + face * 6, lby = fy - 5, la = lerp(0.55, -1.15, o.L || 0);
    var lhx = Math.round(lbx + face * Math.sin(la) * 6), lhy = Math.round(lby - Math.cos(la) * 6);
    var m = o.empty ? null : drawMiner(g, sx, fy, { face: face, look: look, team: o.team, t: t, now: o.now, lean: lean, stunned: o.stunned, swing: o.swing });
    // The frame: roof, posts, floor, a gate with bars.
    var wd = F ? F.d : css(WOOD_D, 1), wl = F ? F.l : css(WOOD, 1.1), bars = F ? F.bars : '#9aa1aa';
    px(g, sx - 9, fy - 18, 19, 2, wd); px(g, sx - 9, fy - 18, 19, 1, wl);
    px(g, sx - 9, fy - 18, 2, 18, wd); px(g, sx + 8, fy - 18, 2, 18, wd);
    px(g, sx - 9, fy - 2, 19, 2, wd); px(g, sx - 9, fy - 2, 19, 1, wl);
    px(g, sx - 7, fy - 5, 15, 1, wl);
    for (var bx = -6; bx <= 6; bx += 3) px(g, sx + bx, fy - 4, 1, 2, bars);
    if (look.cage.glow && Math.sin(t * 3) > 0) { px(g, sx - 9, fy - 18, 1, 1, '#ffffff'); px(g, sx + 9, fy - 1, 1, 1, '#ffffff'); }
    // The lever on the front rail, and the arm that pulls it.
    px(g, lbx - 1, lby - 1, 3, 2, '#3a3a3a');
    pline(g, lbx, lby - 1, lhx, lhy, '#c9ced6');
    px(g, lhx - 1, lhy - 1, 2, 2, '#ff4d4d'); px(g, lhx - 1, lhy - 1, 1, 1, '#ffb0b0');
    if (o.reaching && m) {
      var ax = sx + face * 2 + face * lean, ay = m.my + 8, rk = clamp(o.lt / 260, 0, 1);
      var ex = Math.round(lerp(ax, lhx, rk)), ey = Math.round(lerp(ay, lhy, rk));
      pline(g, ax, ay, ex, ey, m.pal.c);
      px(g, ex, ey, 1, 1, m.pal.s);
    }
    // Hook and chain on the roof.
    px(g, sx, fy - 19, 1, 1, '#c9ced6');
    px(g, sx - 4, fy - 20, 1, 1, '#9aa1aa'); px(g, sx + 4, fy - 20, 1, 1, '#9aa1aa');
    px(g, sx - 2, fy - 19, 1, 1, '#9aa1aa'); px(g, sx + 2, fy - 19, 1, 1, '#9aa1aa');
    // The flag, at the front.
    var fx = sx + face * 8, fl = look.flag, wave = (Math.floor(t * 5) & 1) && o.moving;
    px(g, fx, fy - 25, 1, 7, '#c9ced6');
    var fx0 = face > 0 ? fx + 1 : fx - 4;
    if (fl.rows) rowSprite(g, fl.rows, fl.pal, fx0, fy - 25, false);
    else px(g, fx0, fy - 25, 4, 3, o.team);
    if (wave) px(g, face > 0 ? fx0 + 4 : fx0 - 1, fy - 24, 1, 1, fl.rows ? fl.pal[fl.rows[1].charAt(face > 0 ? 3 : 0)] : o.team);
    // The pet, riding on the back of the roof.
    var pet = look.pet;
    if (pet.frames) {
      var fr = pet.frames[Math.floor(t * (pet.fly ? 8 : 3)) % 2], pw = fr[0].length, ph = fr.length;
      var pxx = sx - face * 4 - Math.floor(pw / 2), pyy = fy - 18 - ph;
      if (pet.fly) pyy -= 4 + Math.round(Math.sin(t * 3) * 1.5);
      else if (pet.hop && Math.floor(t * 2.5) % 3 === 0) pyy -= 1;
      if (pet.id === 'wisp') for (var w = 0; w < 3; w++) px(g, pxx + 1 - face * (w + 2), pyy + 1 + Math.round(Math.sin(t * 6 + w) * 1), 1, 1, w ? '#7a5ab0' : '#c9a6ff');
      rowSprite(g, fr, pet.pal, pxx, pyy, face < 0);
    }
  }
  window.MinedRig = { draw: drawRig, trailBit: trailBit };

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
    match.players.forEach(function (p) {
      if (p.mOut && p.tn) src.push([SHAFT_X[p.i] + (p.i ? 1 : -1) * p.mx - camX, p.tn.y - camY - 11, 46, 1.05]);
      else src.push([SHAFT_X[p.i] - camX + (p.i ? -2 : 2), cageY(p) - camY - 11, 44, 1.0]);
      var glow = p.look.pet.glow || p.look.cage.glow;    // a wisp or a crystal cage lights up the dark
      if (glow) src.push([SHAFT_X[p.i] - camX + (p.i ? 4 : -4), cageY(p) - camY - 20, 26, 0.7]);
    });
    world.foes.forEach(function (f) { if (f.type.glow && f.claimed < 0) src.push([-camX, f.y - camY - 4, 20, 0.6]); });
    world.tunnels.forEach(function (tn) {
      if (!tn.active || tn.caved) return;
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW - camX, yy = tn.y - camY;
      if (yy < -30 || yy > PH + 30) return;
      for (var k = 1; k * tn.str <= tn.len - 3; k += 2) src.push([x0 + side * (k * tn.str + 1), yy - 12, 24, 0.55 + Math.sin(t * 9 + k) * 0.05]);
      for (var vt = 2; vt < 5; vt++) if (veinU(tn, vt) > tn.len + 2) src.push([x0 + side * veinU(tn, vt), yy - 10, 8 + vt * 2, 0.35]);
    });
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
    if (v < 12) return;
    var len = Math.min(46, v * 0.4);
    g.fillStyle = 'rgba(255,240,210,' + Math.min(0.3, (v - 12) / 160).toFixed(3) + ')';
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
  // In-world text (name tags, pop-ups, layer banners): x, y are world pixels.
  function ptext(g, str, x, y, color, sc, align) {
    sc = sc || 1;
    var size = Math.max(13, Math.round(6.5 * sc * S));
    ox.font = '600 ' + size + 'px ' + UI_FONT;
    ox.textAlign = align === 'c' ? 'center' : align === 'r' ? 'right' : 'left';
    ox.textBaseline = 'top'; ox.lineJoin = 'round';
    ox.lineWidth = Math.max(3, size * 0.24); ox.strokeStyle = 'rgba(10,6,4,0.9)';
    ox.strokeText(String(str), x * S, y * S);
    ox.fillStyle = color; ox.fillText(String(str), x * S, y * S);
  }
  function ptextPixel(g, str, x, y, color, sc, align) {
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
  // The top of the open area, just under the prompt.
  function hudTop() { return Math.ceil(qtopBottom() / S) + 2; }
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
  function easeOutBack(k) { var c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  // The rarity burst: the tier name pops out over the cage, rarer = bigger and shinier.
  function drawShows(t) {
    var D = T.transition.showSeconds, U = Math.max(0.8, Math.min(1.6, VH / 900));
    if (match.flash > 0) { ox.fillStyle = 'rgba(220,250,255,' + (match.flash * 0.4).toFixed(3) + ')'; ox.fillRect(0, 0, VW, VH); }
    match.shows.forEach(function (q) {
      var p = q.p, tier = q.tier, k = q.t;
      var size0 = (26 + Math.max(0, tier) * 9) * U, mid = (SHAFT_X[0] + SHAFT_X[1]) / 2 * S - camX * S;
      ox.font = '700 ' + Math.round(size0) + 'px ' + UI_FONT;
      var half = ox.measureText(q.name).width / 2 + 8;
      var cx = (SHAFT_X[p.i] - camX) * S;
      cx = p.i === 0 ? Math.min(cx, mid - half) : Math.max(cx, mid + half);
      var cy = (cageY(p) - camY - 34) * S - Math.min(1, k / D) * 30 * U;
      var pop = k < 0.45 ? Math.max(0, easeOutBack(k / 0.45)) : 1;
      var a = k > D - 0.6 ? Math.max(0, (D - k) / 0.6) : 1;
      var size = size0;
      ox.save();
      ox.globalAlpha = a;
      ox.translate(cx + (tier < 0 && k < 0.4 ? Math.sin(k * 60) * 6 * (0.4 - k) * 2.5 : 0), cy);
      if (tier >= 2) {   // a soft glow behind
        var gr = ox.createRadialGradient(0, 0, 0, 0, 0, size * (2 + tier * 0.4) * pop);
        gr.addColorStop(0, hexA(q.color, 0.45)); gr.addColorStop(1, hexA(q.color, 0));
        ox.fillStyle = gr; ox.beginPath(); ox.arc(0, 0, size * (2 + tier * 0.4) * pop, 0, Math.PI * 2); ox.fill();
      }
      if (tier >= 3) {   // turning rays
        ox.save(); ox.rotate(t * 0.9);
        var n = tier === 4 ? 16 : 12, R = size * (tier === 4 ? 3.4 : 2.6) * pop;
        ox.fillStyle = hexA(q.color, 0.22);
        for (var i = 0; i < n; i++) {
          var an = i / n * Math.PI * 2;
          ox.beginPath(); ox.moveTo(0, 0);
          ox.lineTo(Math.cos(an - 0.07) * R, Math.sin(an - 0.07) * R); ox.lineTo(Math.cos(an + 0.07) * R, Math.sin(an + 0.07) * R);
          ox.closePath(); ox.fill();
        }
        ox.restore();
      }
      if (tier === 4) {  // twinkling stars around a Diamond
        for (var s = 0; s < 7; s++) {
          var sa = s / 7 * Math.PI * 2 + t * 0.7, sr = size * 1.9, tw = 0.5 + 0.5 * Math.sin(t * 9 + s * 2);
          star(Math.cos(sa) * sr * 1.3, Math.sin(sa) * sr * 0.7, (4 + tw * 6) * U * pop, '#ffffff');
        }
      }
      ox.scale(pop, pop);
      ox.textAlign = 'center'; ox.textBaseline = 'middle'; ox.lineJoin = 'round';
      if (q.word) {
        ox.font = '600 ' + Math.round(15 * U) + 'px ' + UI_FONT;
        ox.lineWidth = 4 * U; ox.strokeStyle = 'rgba(10,6,4,0.9)'; ox.strokeText(q.word, 0, -size * 0.95);
        ox.fillStyle = '#f4ead8'; ox.fillText(q.word, 0, -size * 0.95);
      }
      ox.font = '700 ' + Math.round(size) + 'px ' + UI_FONT;
      ox.lineWidth = Math.max(4, size * 0.2); ox.strokeStyle = 'rgba(10,6,4,0.95)';
      ox.strokeText(q.name, 0, 0);
      if (tier >= 2) { ox.shadowColor = q.color; ox.shadowBlur = 10 + tier * 8; }
      ox.fillStyle = q.color; ox.fillText(q.name, 0, 0);
      ox.shadowBlur = 0;
      if (tier >= 3) {   // a shine sweeping across the word
        var sw = ((k * 0.9) % 1.4 - 0.2) * size * 4;
        ox.globalCompositeOperation = 'source-atop';
        var sg = ox.createLinearGradient(sw - size, 0, sw + size, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.8)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
        ox.fillStyle = sg; ox.fillText(q.name, 0, 0);
        ox.globalCompositeOperation = 'source-over';
      }
      ox.font = '700 ' + Math.round(size * 0.6) + 'px ' + UI_FONT;
      ox.lineWidth = Math.max(3, size * 0.14);
      ox.strokeText(q.pts, 0, size * 0.85);
      ox.fillStyle = '#ffffff'; ox.fillText(q.pts, 0, size * 0.85);
      ox.restore();
    });
  }
  function star(x, y, r, c) {
    ox.fillStyle = c; ox.beginPath();
    for (var i = 0; i < 8; i++) { var an = i / 8 * Math.PI * 2, rr = i % 2 ? r * 0.28 : r; ox.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); }
    ox.closePath(); ox.fill();
  }
  function hexA(hex, a) { var c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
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
    var D = match.round && match.round.dig && match.state === 'playing' && !match.round.reveal ? match.round.dig[p.i] : null;
    if (D && D.started) {
      if (D.caved) bits.push('Caved in!');
      else if (D.done && D.banked) bits.push('Cashed out ' + T.rarity[D.banked.tier].name);
      else if (D.banked) bits.push('⛏ ' + D.tunnel.length + ' deep · ' + T.rarity[D.banked.tier].name);
      else if (!D.done) bits.push('⛏ Digging...');
    }
    if (p.streak >= 2) bits.push(p.streak + ' in a row!');
    if (lead >= 3) bits.push('Deeper by ' + lead + ' ' + T.words.unit);
    var tag = bits.join(' · ');
    if (cd.tag.textContent !== tag) cd.tag.textContent = tag;
  }

  /* ================= 9. Results ================= */
  // A little ore chip: a gem in the ore's colour and a number.
  function oreChip(t, n) {
    var R = T.rarity[t];
    return '<span class="ore" title="' + R.name + '"><i style="background:' + R.color + '"></i>' + n + ' ' + R.name + '</span>';
  }
  window.MinedOreChip = oreChip;
  function finish() {
    if (!match || match.state === 'results') return;
    match.state = 'results';
    Sfx.end();
    var ps = match.players, a = ps[0], b = ps[1];
    var win = a.score === b.score ? (a.goal === b.goal ? null : (a.goal > b.goal ? a : b)) : (a.score > b.score ? a : b);
    var most = match.count * T.rarity[T.rarity.length - 1].points;
    $('#winner').textContent = win ? win.name + ' wins!' : "It's a tie!";
    $('#result-cols').innerHTML = ps.map(function (p) {
      var items = p.log.map(function (l) {
        var R = l.tier >= 0 ? T.rarity[l.tier] : null;
        return '<li><span class="gem" style="background:' + (R ? R.color : '#5a2a2a') + '"></span>' +
          (R ? esc(l.gen ? l.a : nice(l.a)) : '<span style="opacity:.6">' + (l.caved ? 'Cave-in' : 'No answer') + '</span>') +
          ' <span style="margin-left:auto;opacity:.8">' + (R ? R.points : 0) + '</span></li>';
      }).join('');
      return '<div class="rcol"><h3 style="color:' + T.colors.players[p.i] + '">' + esc(p.name) + (p === win ? ' 🏆' : '') + '</h3>' +
        '<div class="big-num">' + p.score + ' <span class="of">/ ' + most + '</span></div>' +
        '<div>' + T.words.depthName + ': ' + Math.round(p.maxY) + ' ' + T.words.unit + ' (' + esc(layerAt(p.maxY).name) + ')</div>' +
        '<ul>' + items + '</ul></div>';
    }).join('');
    if (match.daily) {
      var me = ps[0], best = 0;
      try { best = +localStorage.getItem(dailyKey()) || 0; if (me.score > best) localStorage.setItem(dailyKey(), me.score); } catch (e) { /* private mode */ }
      $('#winner').textContent += me.score > best ? '  New best today!' : '  Your best today: ' + best;
    }
    // Your haul: one ore per answer, plus a few bonuses. Spend them in the Trading Post.
    var haul = [0, 0, 0, 0, 0], extras = [];
    a.log.forEach(function (l) { if (l.tier >= 0) haul[l.tier]++; });
    if (!match.local && win === a) {
      var bt = settings.difficulty === 'hard' ? 3 : settings.difficulty === 'normal' ? 2 : 1;
      haul[bt]++; extras.push('+1 ' + T.rarity[bt].name + ' for beating the bot');
    }
    if (match.daily && Cos.profile.daily !== dailyKey()) {
      Cos.profile.daily = dailyKey();
      haul[3]++; extras.push('+1 Gold for today\'s Daily 7');
    }
    haul.forEach(function (n, t) { if (n) Cos.earn(t, n); });
    Cos.save();
    $('#haul').innerHTML = '<div class="haul-title">' + esc(a.name) + '\'s haul</div>' +
      '<div class="wallet">' + haul.map(function (n, t) { return n ? oreChip(t, '+' + n) : ''; }).join('') + '</div>' +
      (extras.length ? '<div class="haul-extra">' + extras.join(' · ') + '</div>' : '');
    $('#results').classList.remove('hidden');
  }
})();
