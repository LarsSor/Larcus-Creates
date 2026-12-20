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
    heart: function () { Chip.tone(62, 0.11, 'sine', 0.16, 0, 40); Chip.tone(58, 0.1, 'sine', 0.11, 0.17, 38); },
    // Scurrying back with the loot: a cheeky run-off tune, pattering feet, a ka-ching at the cage.
    scurry: function () { Chip.play([12, 16, 19, 24, 19, 24, 28, 31], 0.045, 'square', 0.028); Chip.play([0, null, 7, null, 12, null, 7, null], 0.045, 'triangle', 0.05); },
    step: function (k) { Chip.tone(k ? 520 : 440, 0.03, 'square', 0.012); Chip.noise(0.03, 0.03, 0, k ? 3000 : 2200, 'highpass'); },
    kaching: function () { Chip.play([24, 31, 36], 0.05, 'square', 0.032); Chip.noise(0.2, 0.025, 0.1, 7000, 'highpass'); Chip.tone(1568, 0.4, 'triangle', 0.03, 0.15); },
    jolt: function () { Chip.thud(); Chip.noise(0.7, 0.05, 0.05, 300); Chip.tone(95, 0.5, 'sawtooth', 0.016, 0, 45); },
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
  // The weather above the mine right now (js/weather.js), as a button in the top bar: new each visit, and after each match.
  // Press it for another weather, at random (every kind comes round once before any repeats); the sky changes over
  // smoothly (setWeather, 8e).
  var WX_GO = '<svg class="wx-go" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M10 4.5A4.2 4.2 0 0 0 2.4 3.6M2 7.5a4.2 4.2 0 0 0 7.6.9"/><path d="M10 1.5v3H7M2 10.5v-3h3"/></svg>';
  function weatherLine() {
    var el = $('#weather-chip'), w = window.MinedDay && MinedDay.weather();
    if (!el || !w) return;
    el.innerHTML = '<span class="wx-ic" aria-hidden="true">' + (w.icon || '') + '\uFE0E</span><span class="wx-name">' + w.name + '</span>' + WX_GO;
    el.title = 'Above the mine: ' + w.name + '. Press for different weather';
    el.setAttribute('aria-label', 'Weather: ' + w.name + '. Change the weather');
  }
  weatherLine();
  $('#weather-chip').addEventListener('click', function () {
    if (!window.MinedDay || !MinedDay.shuffle) return;
    if (window.Chip) Chip.blip();
    setWeather(MinedDay.shuffle());
  });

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
    $('#name2').classList.toggle('hidden', !local);
    $('#opt-topic').classList.toggle('hidden', settings.match.indexOf('daily') === 0);
    $('#controls-hint').textContent = local
      ? 'Take turns typing one answer per prompt (no peeking!). Your mouse is a lantern.'
      : 'Play a rival at your level. Type answers and press Enter; your mouse is a lantern.';
  }
  refreshMenu();
  $('#start').addEventListener('click', startMatch);
  // The results screen's main button: play again, ask your friend for a rematch, or (after
  // your one Daily Mineshaft run of the day) see the leaderboard.
  var lastAgain = { kind: 'again' };
  $('#again').addEventListener('click', function () {
    var a = lastAgain, b = $('#again');
    if (a.kind === 'board') return document.dispatchEvent(new CustomEvent('mined:daily'));
    if (a.kind === 'cup') return document.dispatchEvent(new CustomEvent('mined:cup', { detail: a.friend }));
    if (a.kind === 'party') { toMenu(); return document.dispatchEvent(new CustomEvent('mined:party')); }
    if (match) stat('play_again', statMatch(match));
    if (a.kind !== 'rematch' || !window.MinedFriends) return startMatch({ ranked: lastRanked });
    b.disabled = true; b.textContent = 'Asking ' + a.friend.name + '...';
    MinedFriends.rematch(a.friend.name, a.friend.mode).then(function (r) {
      b.disabled = false; b.textContent = 'Rematch';
      if (r.friend) startMatch({ friend: r.friend });
      else $('#winner').textContent = r.error;
    });
  });
  function againButton(kind, extra) {
    lastAgain = { kind: kind, friend: extra };
    $('#again').disabled = false;
    $('#again').textContent = kind === 'rematch' ? 'Rematch' : kind === 'board' ? 'Leaderboard' : kind === 'cup' ? 'Standings' : kind === 'party' ? 'Bracket' : 'Play again';
  }
  $('#ranked').addEventListener('click', function () { startMatch({ ranked: true }); });
  $('#to-menu').addEventListener('click', toMenu);
  $('#quit').addEventListener('click', toMenu);

  // Home and the match share one world, so going between them only moves the UI:
  // the old screen plays its way out ("exiting") while the new one plays its way in ("entering").
  var FLOW = { menu: 1, play: 1 };
  function show(id) {
    var prev = document.querySelector('.screen.active'), el = $('#' + id);
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    el.classList.remove('exiting');
    el.classList.add('active');
    if (prev && prev !== el && FLOW[prev.id] && FLOW[id]) {
      prev.classList.add('exiting'); el.classList.add('entering');
      setTimeout(function () { prev.classList.remove('exiting'); }, 520);
      setTimeout(function () { el.classList.remove('entering'); }, 1500);
    }
    if (id === 'menu') focusHome();
    document.dispatchEvent(new CustomEvent('mined:screen', { detail: id }));
  }
  function focusHome() { if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  // ---- Play statistics (js/stats.js): what gets played, never who or what they typed ----
  function stat(event, props) { if (window.MinedStats) MinedStats.track(event, props); }
  function statMatch(m) {
    var L = m.live, Cloud = window.MinedCloud;
    return {
      mode: m.ranked ? 'ranked' : m.friend ? (m.friend.party ? 'party' : 'friend') : m.cup ? 'cup' : m.daily ? 'daily' : m.local ? 'local' : 'casual',
      rival: m.local ? 'local' : !L ? 'bot' : L.kind === 'daily' || L.kind === 'cup' ? (L.ghost ? 'ghost' : 'nobody') : 'player',
      topic: m.topic, rules: L && L.team ? '2v2 ' + L.team : m.classic ? 'classic' : 'dig',
      count: m.count, signed: !!(Cloud && Cloud.user())
    };
  }
  function statSecs(since) { return Math.round((performance.now() - since) / 1000); }
  function statStart(resumed) {
    var e = statMatch(match);
    e.secs = statSecs(match.askedAt);   // how long the search and the countdown took
    match.playedAt = performance.now();
    stat(resumed ? 'match_resume' : 'match_start', e);
  }
  // Leaving before the end: during the search or the countdown, or part-way through.
  function statLeave(how) {
    var m = match; if (!m || m.statOver || m.state === 'results') return;
    m.statOver = true;
    var e = statMatch(m), r = m.round;
    e.result = how;
    if (m.state === 'countdown') { e.secs = statSecs(m.askedAt); return stat('match_cancel', e); }
    e.secs = statSecs(m.playedAt);
    e.done = Math.max(0, m.ri - (r && !r.reveal ? 1 : 0));
    if (r && !r.reveal) { e.prompt = r.pr.q; e.cat = r.pr.cat; }
    stat('match_quit', e);
  }
  // A prompt is over: how it went for the person (or both people) playing here.
  function statPrompt() {
    var r = match.round, e0 = statMatch(match);
    match.players.forEach(function (p) {
      if (p.isBot) return;
      var res = r.answers[p.i], e = { mode: e0.mode, rules: e0.rules, signed: e0.signed };
      e.prompt = r.pr.q; e.cat = r.pr.cat; e.done = match.ri;
      e.tier = res.tier; e.digs = r.dig[p.i].tunnel.length; e.misses = (r.misses || [])[p.i] || 0;
      e.result = res.tier >= 0 ? 'banked' : res.caved ? 'cave-in' : 'blank';
      e.secs = r.took && r.took[p.i];
      stat('prompt', e);
    });
  }
  window.addEventListener('pagehide', function () {
    statLeave('closed'); if (window.MinedStats) MinedStats.flush();
  });

  function toMenu(e) {
    statLeave(e && e.type === 'click' ? 'menu' : match && match.why || 'failed');
    liveLeave();
    // Walking out of a ranked match counts as a loss.
    if (match && match.ranked && !match.ranked.done) {
      match.ranked.done = true; window.Ranked.record('forfeit', 0, match.ranked.opp);
      if (window.MinedCloud) MinedCloud.finishMatch(match.ticket, { result: 'forfeit', margin: 0, answers: [0, 0, 0, 0, 0] });
    }
    var old = match;
    match = null;
    if (old && world) resurface(old); else if (!home || !world || !world.fresh) makeHome(true, true);
    show('menu');
  }
  // Your rank on the menu.
  function renderRank() {
    var R = window.Ranked, meta = $('#rank-meta'), chip = $('#top-rank'); if (!R || !meta) return;
    var st = R.state(), left = R.PLACEMENT - st.games;
    if (st.games < R.PLACEMENT) {
      meta.textContent = left + ' placement game' + (left === 1 ? '' : 's') + ' left';
      if (chip) chip.textContent = 'Unranked';
    } else {
      meta.innerHTML = R.badge(st.rating) + ' · ' + st.rating;
      if (chip) { chip.innerHTML = R.badge(st.rating) + ' · ' + st.rating; chip.title = st.wins + 'W ' + st.losses + 'L' + (st.ties ? ' ' + st.ties + 'T' : ''); }
    }
  }
  document.addEventListener('mined:screen', function (e) { if (e.detail === 'menu') renderRank(); });
  document.addEventListener('mined:profile', renderRank);   // signed in or out (js/cloud.js)
  renderRank();
  // The Trading Post (js/shop.js) opens from the menu and the results.
  window.MinedGame = { show: show, leave: function () { statLeave('menu'); match = null; makeHome(true, true); },
    // The menu lights up the part of the world a button leads to (js/home.js).
    highlight: function (k) { glowKey = k || null; },
    // Have you dug today's Daily 7 on this device yet?
    dailyDone: function () { return Cos.profile.daily === dailyKey(); },
    // Where the grass line and the hilltops are on screen, for laying out the menu over the sky.
    skyline: function () { return { grass: -homeCam() * S, hills: HILLS * S }; },
    // A friendly live match (js/friends.js): { name, mode, id } you sent, or { name, mode, incoming } you accepted.
    startFriend: function (f) { startMatch({ friend: f }); },
    // Today's Daily Mineshaft run (js/daily.js).
    startDaily: function () {
      var b = document.querySelector('.group[data-group="match"] [data-value="daily-7"]');
      if (b) b.click();
      settings.match = 'daily-7'; startMatch();
    },
    // Your run in a hosted tournament (js/cups.js): { id, mode, host, mine }.
    startCup: function (c) { startMatch({ cup: c }); },
    busy: function () { return !!match && match.state !== 'results'; } };

  /* ================= 4. Prompts and answers ================= */
  /*
    Prompts live in js/prompts/*.js. Each one lists its answers in five rarity
    tiers, from Coal (everyone says it) to Diamond (almost nobody thinks of it).
    "=" joins other ways of writing the same answer. Typed answers are matched
    loosely: case, accents, "the", plurals and small typos don't matter.
  */
  // The answer checker lives in js/judge.js, shared with the server's referee.
  var J = window.MinedJudge, norm = J.norm, judge = J.judge;
  var PROMPTS = (window.PROMPTS || []).map(J.parse);
  // Both players get the SAME prompts in the same order, so it's fair.
  function makeDeck(topic) {
    var pool = PROMPTS.filter(function (p) { return topic === 'mixed' || p.cat === topic; });
    var list = shuffle(pool.length ? pool : PROMPTS);
    return function (i) { return list[i % list.length]; };
  }

  /*
    Daily 7: everyone in the world gets the same 7 prompts on the same day.
    The day turns over at midnight Eastern time (js/weather.js). The date picks them. Days walk through a fixed shuffled order of all
    prompts, so you see every prompt once before any comes back.
  */
  function today() {
    if (window.MinedDay) return MinedDay.today();
    var d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  }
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
    PROMPTS.push(J.bankOnly(v[0], v[1]));
  });
  window.MINED_BANK = function (q, tiers) {
    J.addBank(PROMPTS.filter(function (p) { return p.q === q; })[0], tiers);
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
  var CLOUD = [255, 255, 255], CLOUDS = 0.68, WX = { key: 'sunny' }, CAP = SNOW;
  // This visit's weather (js/weather.js) recolours the sky, clouds and land before a match paints its tiles.
  // Sets the colours (sky, clouds, land) for a weather.
  function paint(W) {
    var k = W.land, tt = W.tint, tc = tt ? rgb(tt[0]) : null;
    function dim(c) {
      var v = rgb(c);
      if (tc) v = [lerp(v[0], tc[0], tt[1]), lerp(v[1], tc[1], tt[1]), lerp(v[2], tc[2], tt[1])];
      return [v[0] * k, v[1] * k, v[2] * k];
    }
    SKY0 = rgb(W.sky[0]); SKY1 = rgb(W.sky[1]); CLOUD = rgb(W.cloud); CLOUDS = W.clouds;
    MOUNT = dim(C.mountain); HILL = W.snowy ? rgb('#d3dde9') : dim(C.hill); PINE = dim(C.pine); CAP = dim('#eef4ff');
    GRASS = W.snowy ? rgb('#eef4ff') : W.icy ? rgb('#d2ebf8') : dim(C.grass);
    GRASS_D = W.snowy ? rgb('#c3d0e2') : W.icy ? rgb('#9cc3dc') : dim(C.grassDark);
  }
  function applyWeather() {
    WX = window.MinedDay ? MinedDay.weather() : { key: 'clear', sky: C.sky, clouds: 0.68, cloud: '#ffffff', land: 1 };
    paint(WX);
    // The clear column behind the home screen's logo (css: #logo is min(380px, 50vw) wide).
    CALM = Math.ceil(Math.min(190, (window.innerWidth || 1280) * 0.25) / S) + 16;
    BD = null;   // the sky's layers are made again for this weather (8c)
  }
  var WATER = rgb(C.water), LAVA = rgb(C.lava), LAVA_HI = rgb('#ffd23f'), LAVA_D = rgb('#b3261a');
  var BONECOL = rgb('#e8dcc0'), ROOT = rgb('#3b2414'), FLAME = rgb('#ffcf5a'), METAL = rgb('#3a3d44');
  var WHITE = [255, 255, 255], CART = rgb('#7a4a2a'), SNOW = rgb('#eef4ff'), ROOF = rgb('#8e3b2a');
  var STEEL = rgb('#7d8794'), ROPE_C = rgb(C.rope);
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
  var PC = [0, 0, 0], BASE = [0, 0, 0], EM = 0, SEE = 0;   // SEE: this pixel is open sky, left see-through for the backdrop (8c)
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
        k = j * TW + i; o = open[k]; EM = 0; SEE = 0;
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
        D[q] = PC[0]; D[q + 1] = PC[1]; D[q + 2] = PC[2]; D[q + 3] = SEE ? 0 : 255;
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

  function mountH(x) { return 20 + noise(x / 60, 0.3, 5) * 36 + (noise(x / 17, 0.7, 5) - 0.5) * 8; }
  function skyPix(x, y, b) {
    var si, sx, ry;
    // The wooden headframe over the first shaft.
    sx = SHAFT_X[0]; ry = -y;
    if (ry > 0 && ry <= 47 && Math.abs(x - sx) <= 16) {
      var lx = sx - 15 + ry * 10 / 44, rx = sx + 15 - ry * 10 / 44;
      if (ry <= 44 && (Math.abs(x - lx) < 1 || Math.abs(x - rx) < 1)) return setc(WOOD_D, 1);
      if (ry <= 44 && ry % 11 === 5 && x > lx && x < rx) return setc(WOOD, 1.05);
      if (ry <= 40 && ry % 11 > 5 && Math.abs((x - lx) - (ry % 11 - 5) * 2.6) < 0.8 && x < rx) return setc(WOOD_D, 0.8);
      if (ry >= 44 && Math.abs(x - sx) <= 8) return setc(WOOD, ry === 47 ? 1.2 : 0.85);
    }
    // A smaller steel cart lift over the second shaft, with its winch house beside it.
    sx = SHAFT_X[1];
    if (ry > 0 && ry <= 32 && Math.abs(x - sx) <= 10) {
      var lpx = x - sx;
      if (ry >= 30) return setc(STEEL, ry === 32 ? 1.25 : 0.9);                              // top beam
      if (Math.abs(lpx) === 8 || Math.abs(lpx) === 7) return setc(STEEL, lpx < 0 ? 1.1 : 0.85);   // two posts
      if (Math.abs(lpx) < 7 && ry % 10 === 0) return setc(STEEL, 1);                          // rungs
      var seg = ry % 10;
      if (Math.abs(lpx) < 7 && (Math.abs(lpx - (seg * 1.4 - 7)) < 0.7 || Math.abs(-lpx - (seg * 1.4 - 7)) < 0.7)) return setc(STEEL, 0.7);   // X-bracing
    }
    if (ry > 0 && ry <= 8 && x >= sx + 11 && x <= sx + 19) {
      if (ry >= 7) return setc(METAL, ry === 8 ? 1.3 : 1.1);                                  // roof
      var wdx = x - (sx + 15), wdy = ry - 3.5;
      if (wdx * wdx + wdy * wdy <= 5) return setc(ROPE_C, (wdx + wdy) & 1 ? 0.8 : 1);         // the winch drum
      return setc(STEEL, ((x >> 1) & 1) ? 0.75 : 0.65);
    }
    // Little mine sheds beside the towers, each with a chimney (its smoke is drawn in 8d).
    var ax = Math.abs(x);
    if (ax >= 75 && ax <= 76 && y >= -19 && y <= -13) return setc(ROOF, y === -19 ? 0.75 : ax === 75 ? 0.6 : 0.5);
    if (ax >= 56 && ax <= 82 && y >= -16) {
      var cxs = 69, dxs = Math.abs(ax - cxs);
      if (y < -10) { if (-y - 10 <= 6 - dxs * 6 / 14) return setc(ROOF, (y + 16) % 2 ? 0.85 : 1); }
      else if (ax >= 58 && ax <= 80) {
        if (dxs <= 2 && y >= -6) return setc(METAL, 0.8);                                // door
        if (ax >= 74 && ax <= 76 && y >= -8 && y <= -6) return setc(FLAME, 0.9);         // window
        return setc(WOOD, ((ax >> 1) & 1) ? 0.9 : 0.75);
      }
    }
    // (The pine trees, away from the mine, are drawn each frame so they can sway: drawTrees.)
    // Everything else above ground is sky: the backdrop's layers show through (section 8c).
    SEE = 1;
  }
  // The column kept clear behind the home screen's logo (set with the weather, used by the cloud layers).
  var CALM = 90;
  function oval(dx, dy, rx, ry) { return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry); }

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
  var MARGIN = { easy: [-1.2, 1.4], normal: [-0.5, 1.6], hard: [0.7, 1.6] };
  // How a bot plays: from the menu's level, or (in ranked) from its rating.
  function botProfile() {
    if (match && match.bot) return match.bot;
    var d = settings.difficulty, b = BOT[d];
    return { odds: b.odds, blank: b.blank, min: b.min, max: b.max, push: PUSH[d], skill: SKILL[d], margin: MARGIN[d], beat: d === 'hard' ? 3 : d === 'normal' ? 2 : 1 };
  }
  // A ranked bot plays like a player of its rating: blended between the levels, and past Hard at the top.
  function ratedBot(r) {
    var A = [
      { r: 700, b: BOT.easy, push: PUSH.easy, skill: SKILL.easy, margin: MARGIN.easy },
      { r: 1100, b: BOT.normal, push: PUSH.normal, skill: SKILL.normal, margin: MARGIN.normal },
      { r: 1500, b: BOT.hard, push: PUSH.hard, skill: SKILL.hard, margin: MARGIN.hard },
      { r: 2000, b: { odds: [3, 10, 25, 32, 30], blank: 0.01, min: 2.5, max: 5.5 }, push: [0.75, 0.62, 0.48, 0.3], skill: 0.82, margin: [0.8, 1.4] }
    ];
    var i = 0; while (i < A.length - 2 && r > A[i + 1].r) i++;
    var lo = A[i], hi = A[i + 1], k = clamp((r - lo.r) / (hi.r - lo.r), 0, 1);
    var mix = function (a, b) { return a + (b - a) * k; }, mixA = function (a, b) { return a.map(function (v, j) { return mix(v, b[j]); }); };
    return { odds: mixA(lo.b.odds, hi.b.odds), blank: mix(lo.b.blank, hi.b.blank), min: mix(lo.b.min, hi.b.min), max: mix(lo.b.max, hi.b.max),
      push: mixA(lo.push, hi.push), skill: mix(lo.skill, hi.skill), margin: mixA(lo.margin, hi.margin), beat: r >= 1500 ? 3 : r >= 1100 ? 2 : 1 };
  }
  var match = null, ui = null, lastRanked = false;
  var camX = 0, camY = 0;

  function startMatch(opts) {
    var ranked = !!(opts && opts.ranked === true), friend = opts && opts.friend || null, cup = opts && opts.cup || null;
    lastRanked = ranked;
    statLeave('new match');
    var parts = ranked ? ['count', '7'] : settings.match.split('-'), fm = null;
    if (friend || cup) { fm = (friend || cup).mode.split(':'); parts = ['count', fm[1]]; }   // 'normal:8:mixed:dig'
    var local = !ranked && !fm && settings.opponent === 'local', daily = !ranked && !fm && parts[0] === 'daily';
    if (home && home.rise) { home.rise = null; makeHome(true); }   // started on the way back up: skip to the surface
    var fromHome = !!home && !!world && world.fresh && $('#menu').classList.contains('active'), homeCamY = camY;
    if (world && world.fresh) world.fresh = false;   // the world behind the menu becomes this match's world
    else { world = makeWorld((Math.random() * 1e9) | 0); applyWeather(); tiles.clear(); }
    match = {
      id: Math.random(), local: local,
      count: +parts[1] || 12, ri: 0, round: null, daily: daily,
      deck: daily ? dailyDeck(today()) : makeDeck(ranked ? 'mixed' : fm ? fm[2] : settings.category),
      friend: friend, cup: cup, rules: fm ? fm[3] : null,
      topic: ranked || daily ? 'mixed' : fm ? fm[2] : settings.category, askedAt: performance.now(),
      state: 'countdown',
      startAt: 0, endAt: 0, shake: 0,
      players: [], fx: [], pops: [], shows: [], flash: 0, streaks: [], banner: null, t: 0
    };
    var n1 = $('#name1').value.trim() || 'Player 1';
    var n2 = local ? ($('#name2').value.trim() || 'Player 2') : '';
    if (!local) {   // a rival near your rating (an AI miner when nobody else is around)
      var opp = window.Ranked.findOpponent();
      match.opp = opp;
      match.bot = ratedBot(opp.rating);
      n2 = opp.name;
      if (ranked) match.ranked = { opp: opp, done: false };
      if (friend) { opp.name = n2 = friend.name; }
    }
    // Signed in? The server starts the match (js/cloud.js): it hands out the ticket that pays
    // your ores at the end, and picks your rival's rating. It answers well before the rival shows up.
    var Cloud = window.MinedCloud;
    match.ticket = Cloud && Cloud.user() ? Cloud.startMatch(ranked ? 'ranked' : daily ? 'daily' : 'normal', match.count, local) : null;
    if (match.ticket) (function (m) {
      m.ticket.then(function (t) {
        if (!t || !t.opp_rating || match !== m || !m.opp || m.state !== 'countdown') return;
        m.opp.rating = t.opp_rating; m.opp.rank = window.Ranked.rankOf(t.opp_rating);
        m.bot = ratedBot(t.opp_rating);
      });
    })(match);
    match.classic = classic();   // for the statistics
    match.players.push(makePlayer(0, n1, false));
    match.players.push(makePlayer(1, n2, !local));
    // Coming from the menu: same miners in the same cages, and the camera glides from where it was.
    if (fromHome) {
      if (!local) match.players[1].look = home.m.players[1].look;
      match.blend = { from: homeCamY, at: performance.now(), dur: 900, home: true };
    }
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
      card.querySelector('.ptitle').textContent = p.look.title && p.look.title.text || '';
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
      // An empty box is just a stray Enter: it never ends your dig.
      if (!norm(ui.input.value)) {
        ui.result.innerHTML = r.dig[p.i].banked && !classic() ? '<span class="wait">Type something rarer, or hit Cash out.</span>' : '<span class="wait">Type an answer first!</span>';
        ui.root.classList.remove('shake'); void ui.root.offsetWidth; ui.root.classList.add('shake');
        try { ui.input.focus(); } catch (e2) { /* ignore */ }
        return;
      }
      submit(p, ui.input.value);
    });
    ui.cash.addEventListener('click', function () {
      var r = match && match.round, p = r && activePlayer();
      if (p && !p.isBot && match.live && match.live.team === 'relay') return relayVote();
      if (p && !p.isBot) cashOut(p);
      try { ui.input.focus(); } catch (e) { /* ignore */ }
    });
  }

  function countdown() {
    var ov = $('#countdown'), num = $('#countdown-num'), mm = $('#matchmaking'), id = match.id, n = 3;
    ov.classList.remove('hidden');
    if (!match.local && match.opp && mm) {
      // Matchmaking: look for a rival, then show who you got.
      var o = match.opp, R = window.Ranked;
      num.style.display = 'none'; mm.classList.remove('hidden');
      var nm = match.players[1].card && match.players[1].card.root.querySelector('.pname');
      if (nm) nm.textContent = 'Searching...';
      mm.innerHTML = '<div class="mm-title">Finding a rival<span class="dots"><i>.</i><i>.</i><i>.</i></span></div><div class="mm-sub">' +
        (match.ranked ? 'Ranked · ' + (R.placing() ? 'placement' : R.rankOf(R.state().rating).name) : 'Online 1v1') + '</div>';
      var found = function () {
        if (!match || match.id !== id) return;
        if (nm) nm.textContent = o.name;
        mm.innerHTML = '<div class="mm-title">Rival found!</div><div class="mm-vs">' + esc(o.name) + ' ' + R.badge(o.rating) + '</div>';
        Chip.good();
        setTimeout(function () {
          if (!match || match.id !== id) return;
          mm.classList.add('hidden'); num.style.display = '';
          step();
        }, 1300);
      };
      var Cloud = window.MinedCloud;
      // A real player is on: the referee sets the match up, and the countdown ends as the first
      // prompt appears. If the referee can't be reached, fallback() decides what happens instead.
      var goLive = function (live, fallback) {
        liveBegin(live).then(function (resp) {
          if (!match || match.id !== id) return;
          var v = resp && resp.match;
          if (!v) {
            var u = match.live.undo, p1 = match.players[1];
            liveLeave(); match.live = null;
            match.deck = u.deck; match.opp = u.opp; if (match.ranked) match.ranked.opp = u.opp;
            p1.remote = false; p1.name = u.name; p1.look = u.look;
            return fallback();
          }
          var o2 = match.opp;
          // Back after a reload (or a closed tab): the referee kept your run where it stood.
          if ((match.daily || match.cup) && (v.history.length || (v.seats[0] && v.seats[0].dig.length)) && v.phase !== 'over') {
            match.count = v.count;
            liveSkip(v);
            mm.innerHTML = '<div class="mm-title">Welcome back!</div><div class="mm-sub">Your run carries on from prompt ' +
              Math.min(v.count, v.history.length + 1) + ' of ' + v.count + ' · ' + v.scores[0] + ' pts so far. The clock kept running.</div>';
            Chip.good();
            return setTimeout(function () {
              if (!match || match.id !== id) return;
              ov.classList.add('hidden'); mm.classList.add('hidden');
              match.state = 'playing'; statStart(true);
              liveResume();
            }, 1800);
          }
          if (match.daily || match.cup) mm.innerHTML = live.ghostless
            ? '<div class="mm-title">First down the shaft!</div><div class="mm-sub">Nobody has finished ' + (match.cup ? 'this tournament' : 'today\'s run') + ' yet. Set the pace!</div>'
            : '<div class="mm-title">Race the leader</div><div class="mm-vs">' + esc(o2.name) + '</div><div class="mm-sub">' + (match.cup ? 'The best run so far' : 'Today\'s best run') + ' digs beside yours</div>';
          else mm.innerHTML = '<div class="mm-title">' + (match.friend ? 'Let\'s go!' : 'Rival found!') + '</div><div class="mm-vs">' + esc(o2.name) + ' ' + R.badge(o2.rating) + '</div>' +
            '<div class="mm-sub">' + (match.friend ? (match.friend.party ? 'Bracket match' : 'Friendly match') : 'A real player') + ' · live match</div>';
          Chip.good();
          match.count = v.count;
          var go = livePerf(v.startAt) - performance.now() - 3 * 800;
          if (go > 1200) setTimeout(function () { if (match && match.id === id) liveFetch(); }, go - 1000);   // the first prompt, ready in time
          setTimeout(function () {
            if (!match || match.id !== id) return;
            mm.classList.add('hidden'); num.style.display = '';
            step();
          }, Math.max(1200, go));
        });
      };
      if (match.cup) {
        // A hosted tournament: the referee runs your one run, with the leader so far digging beside you.
        var C = match.cup, cupMsg = function (t, s) {
          mm.innerHTML = '<div class="mm-title">' + t + '</div><div class="mm-sub">' + s + '</div>';
          Chip.bad();
          setTimeout(function () {
            if (!match || match.id !== id) return;
            ov.classList.add('hidden'); toMenu(); document.dispatchEvent(new CustomEvent('mined:cup', { detail: C.id }));
          }, 2200);
        };
        mm.innerHTML = '<div class="mm-title">Entering the tournament<span class="dots"><i>.</i><i>.</i><i>.</i></span></div>' +
          '<div class="mm-sub">' + (C.mine ? 'Your tournament' : esc(C.host) + '\'s tournament') + ' · one run each, best score wins</div>';
        (Cloud && Cloud.liveOn() ? Cloud.referee({ action: 'cup', cup: C.id, op: 'start' }) : Promise.resolve(null)).then(function (r) {
          if (!match || match.id !== id) return;
          if (r && (r.error === 'played' || r.error === 'closed')) match.why = r.error;
          if (r && r.error === 'played') return cupMsg('You\'ve had your run', 'One run each. Here are the standings');
          if (r && r.error === 'closed') return cupMsg('This tournament is over', 'Here are the final standings');
          if (!r || !r.match) return cupMsg('Couldn\'t reach the referee', 'Try again in a moment');
          var g = r.match.ghost;
          goLive({ kind: 'cup', match: C.id, seat: 0, ghostless: !g, rival: { name: g ? g.name : 'Nobody yet', rating: R.state().rating } },
            function () { cupMsg('Couldn\'t reach the referee', 'Try again in a moment'); });
        });
      } else if (match.friend) {
        // A friendly match: wait for your friend (you challenged them), or join them (you accepted).
        var F = match.friend, fname = esc(F.name);
        var giveUp = function (why) {
          if (!match || match.id !== id) return;
          match.why = ended || 'failed';
          mm.innerHTML = '<div class="mm-title">' + why + '</div><div class="mm-sub">Back to the menu...</div>';
          Chip.bad();
          setTimeout(function () { if (match && match.id === id) { ov.classList.add('hidden'); toMenu(); } }, 2200);
        };
        var why = { declined: fname + ' said no this time', expired: fname + ' didn\'t answer' };
        var ended = null, wait;
        if (F.incoming) {
          mm.innerHTML = F.party
            ? '<div class="mm-title">Bracket match: you vs ' + fname + '</div><div class="mm-sub">Waiting for ' + fname + ' to join<span class="dots"><i>.</i><i>.</i><i>.</i></span></div>'
            : '<div class="mm-title">Joining ' + fname + '<span class="dots"><i>.</i><i>.</i><i>.</i></span></div><div class="mm-sub">Friendly match</div>';
          wait = Cloud.joinChallenge(F.incoming);
        } else {
          mm.innerHTML = '<div class="mm-title">Waiting for ' + fname + '<span class="dots"><i>.</i><i>.</i><i>.</i></span></div>' +
            '<div class="mm-sub">Friendly match · they have a minute to accept ' +
            '<button class="small link mm-skip" type="button">Cancel</button></div>';
          var w = Cloud.awaitChallenge(F.id, function (st) {
            if (st === 'tick') return !!(match && match.id === id);
            ended = st;
          });
          mm.onclick = function (e) { if (e.target.closest('.mm-skip')) { Chip.blip(); w.cancel(); ended = 'cancelled'; } };
          wait = w.result;
        }
        wait.then(function (live) {
          mm.onclick = null;
          if (!match || match.id !== id) { if (live) Cloud.leaveLive(live); return; }
          if (!live && F.party) { giveUp(fname + ' didn\'t turn up yet'); return setTimeout(function () { document.dispatchEvent(new CustomEvent('mined:party')); }, 2300); }
          if (!live) return ended === 'cancelled' ? giveUp('Challenge cancelled') : giveUp(why[ended] || 'Couldn\'t start the match');
          goLive(live, function () { giveUp('Couldn\'t reach the referee'); });
        });
      } else if (match.daily && Cloud && Cloud.user()) {
        // The Daily Mineshaft: the referee runs your one run of the day, with today's
        // leader digging beside you (their run, played back as a ghost).
        mm.innerHTML = '<div class="mm-title">Entering today\'s mineshaft<span class="dots"><i>.</i><i>.</i><i>.</i></span></div>' +
          '<div class="mm-sub">Daily Mineshaft · everyone digs the same 7 prompts · one run a day</div>';
        Cloud.referee({ action: 'daily', op: 'start' }).then(function (r) {
          if (!match || match.id !== id) return;
          if (r && r.error === 'played') {
            match.why = 'played';
            mm.innerHTML = '<div class="mm-title">You\'ve dug today\'s mineshaft</div><div class="mm-sub">A new one opens at midnight Eastern time</div>';
            Chip.bad();
            return setTimeout(function () {
              if (!match || match.id !== id) return;
              ov.classList.add('hidden'); toMenu(); document.dispatchEvent(new CustomEvent('mined:daily'));
            }, 2000);
          }
          // No referee, no run: the Daily Mineshaft is one checked run a day, never an offline stand-in.
          var noRef = function () {
            if (!match || match.id !== id) return;
            var why = Cloud.refErr ? Cloud.refErr() : '';
            mm.innerHTML = '<div class="mm-title">Couldn\'t reach the referee</div><div class="mm-sub">Your daily run hasn\'t started. Try again in a moment.' +
              (why ? '<br><small>(' + esc(why) + ')</small>' : '') + '</div>';
            Chip.bad();
            setTimeout(function () { if (match && match.id === id) { ov.classList.add('hidden'); toMenu(); } }, 3500);
          };
          if (!r || !r.match) return noRef();
          var g = r.match.ghost;
          goLive({ kind: 'daily', seat: 0, ghostless: !g, rival: { name: g ? g.name : 'Nobody yet', rating: R.state().rating } }, noRef);
        });
      } else if (Cloud && Cloud.liveOn() && !match.daily) {
        // Live 1v1 (js/cloud.js): look for a real player for up to 15 seconds, then an AI miner.
        var key = match.ranked ? 'ranked' : ['normal', match.count, settings.category, settings.rules].join(':');
        var sub = mm.querySelector('.mm-sub');
        var search = Cloud.findRival(key, 15, function (left) {
          if (!match || match.id !== id) return false;   // left the match: stop looking
          if (sub) sub.innerHTML = (match.ranked ? 'Ranked · ' : 'Online 1v1 · ') + 'looking for a real player · ' + left + 's ' +
            '<button class="small link mm-skip" type="button">Play an AI miner now</button>';
        });
        mm.onclick = function (e) { if (e.target.closest('.mm-skip')) { Chip.blip(); search.cancel(); } };
        search.result.then(function (live) {
          mm.onclick = null;
          if (!match || match.id !== id) { if (live) Cloud.leaveLive(live); return; }
          if (!live) return found();
          goLive(live, found);   // couldn't reach the referee: an AI miner after all
        });
      } else setTimeout(found, 900 + Math.random() * 1700);
    } else { if (mm) mm.classList.add('hidden'); num.style.display = ''; setTimeout(step, 0); }
    function step() {
      if (!match || match.id !== id) { ov.classList.add('hidden'); return; }
      num.textContent = n > 0 ? n : T.words.go;
      num.style.animation = 'none'; void num.offsetWidth; num.style.animation = '';
      Chip.count(n === 0);
      if (n > 0) { n--; setTimeout(step, 800); }
      else {
        setTimeout(function () { ov.classList.add('hidden'); }, 500);
        match.state = 'playing'; statStart();
        startRound();
      }
    }
  }

  function audible(p) { return !p.isBot || match.local; }
  function activePlayer() { return match.local && match.round ? match.players[match.round.turn] : match.players[0]; }   // no round yet during the countdown
  function lockInput() { if (ui) { ui.input.disabled = true; ui.go.disabled = true; } }
  function cageY(p) { return Math.round(p.s * PXM); }

  function flashCard(p, ok) {
    var r = p.card.root;
    r.classList.remove('flash-ok', 'flash-bad'); void r.offsetWidth;
    r.classList.add(ok ? 'flash-ok' : 'flash-bad');
  }

  function botAnswer(pr) {
    var d = botProfile();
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
    var pr = match.deck(match.ri), now = performance.now(), d = botProfile();
    if (match.live && !pr) {   // the referee hasn't told us this prompt yet
      var lid = match.id; liveFetch();
      setTimeout(function () { if (match && match.id === lid) startRound(); }, 200);
      return;
    }
    if (pr.bankOnly && !pr.bank && !match.live) {  // its answers haven't arrived yet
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
      if (p.isBot && !p.remote) { p.botAt = now + rand(d.min, d.max) * 1000; p.botText = botAnswer(pr); }
    });
    openTurn();
  }
  function progLine() {
    var r = match.round, p = activePlayer(), L = match.live, tv = L && L.team === 'combined' && L.view && L.view.teams;
    ui.prog.textContent = (match.ranked ? 'Ranked · Prompt ' : match.daily ? 'Daily ' : match.cup ? 'Tournament · Prompt ' : 'Prompt ') + match.ri + ' of ' + match.count + ' · ' + r.pr.cat +
      (match.local ? ' · ' + p.name + "'s turn" : '') + (tv ? ' · Your team ' + tv[0] + ' v ' + tv[1] + ' ' + L.rivalTeam : '');
  }
  function openTurn() {
    var r = match.round, p = activePlayer();
    r.turnStart = performance.now();
    r.endAt = r.turnStart + T.round.seconds * 1000;
    if (match.live && match.live.view && match.live.view.round === match.ri - 1) r.endAt = livePerf(match.live.view.endAt);
    ui.root.className = 'qpanel p' + p.i;
    ui.card.className = 'qcard p' + p.i;
    void ui.card.offsetWidth; ui.card.classList.add('enter');
    for (var k = 0; k < ui.steps.length; k++) ui.steps[k].classList.toggle('now', k === match.ri - 1);
    progLine();
    ui.text.textContent = r.pr.q;
    ui.input.value = ''; ui.input.disabled = false; ui.go.disabled = false;
    ui.cash.classList.add('hidden');
    if (match.live && match.live.team === 'relay') { r.myTurn = false; lockInput(); }   // until the referee says whose turn it is
    try { ui.input.focus(); } catch (e) { /* not focusable yet */ }
    // Out of the cages and up to the wall. Against the bot, you both dig at once.
    if (match.local) startDigging(p); else match.players.forEach(startDigging);
    ui.result.innerHTML = (match.local && r.turn === 1 ? esc(match.players[0].name) + ' has dug. No peeking! ' : '') +
      (match.live && match.live.team === 'relay' ? 'Relay: you and ' + esc(match.live.mate) + ' take turns, each answer <b>rarer</b> than the last. Both press Cash out to bank it.'
        : match.live && match.live.team === 'combined' ? 'Combined: you and ' + esc(match.live.mate) + ' dig a tunnel each and your points add up. You can\'t both use the same answer!'
        : classic() ? 'Go niche: rarer answers score more and drop you deeper.'
        : 'Dig into the wall. Each answer must be <b>rarer</b> than the last, and every vein adds up. Cash out before it caves in!');
    if (match.live && match.live.view) liveSync(match.live.view);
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
    and you lose what you banked. Every vein in your tunnel scores when you get
    it home (Copper, then Gold, then Diamond = 30 + 75 + 100), so starting
    common and working rarer pays, as long as you don't push it too far.
    Classic rules: one answer per prompt, no pushing your luck.
  */
  // Each tunnel has a vein of every rarity waiting in the rock: Coal close by, Diamond
  // furthest in. An answer digs straight through to its own vein, so going deeper
  // literally means going further. STR is the gap between veins (fits the screen).
  var COLLAPSE = 1.3;             // seconds for a cave-in to run from the end back to the shaft
  var SWEEP = 1.5;                // the end-of-round collapse travels this much faster than you can haul ore
  function cdur(tn) { return (tn.sweep || COLLAPSE) * 1000; }
  function veinGap() { return clamp(Math.floor((PW / 2 - Math.abs(SHAFT_X[0]) - SHW - 16) / 5), 14, 34); }
  function veinU(tn, tier) { return (tier + 1) * tn.str; }
  // The tunnel slopes DOWN as it goes: a flat stretch at each vein, a ramp between,
  // and a little wander so no two tunnels look alike. fl[u] = how far below the
  // mouth the floor is, u pixels in. Rarer veins are further in AND deeper.
  function shapeTunnel(tn) {
    var str = tn.str, n = str * 5 + 24, fl = new Array(n), base = 0, ramps = [];
    for (var k = 0; k < 5; k++) {
      var d = Math.round((str * 0.42 + 4) * (0.75 + hash(k, tn.seed, 41) * 0.5) * (k === 0 ? 0.5 : 1));
      var a = k * str + str * (0.1 + hash(k, tn.seed, 42) * 0.1); if (k === 0) a = Math.max(a, 9);
      ramps.push({ a: a, b: Math.min(k * str + str * 0.88, a + str * (0.68 + hash(k, tn.seed, 43) * 0.1)), d: d, from: base });
      base += d;
    }
    for (var u = 0; u < n; u++) {
      var y = 0;
      ramps.forEach(function (r) { var q = clamp((u - r.a) / (r.b - r.a), 0, 1); y += r.d * q * q * (3 - 2 * q); });
      if (u > 6) y += Math.sin(u * 0.23 + tn.seed % 11) * 1.3 + Math.sin(u * 0.61 + tn.seed % 5) * 0.6;
      fl[u] = Math.round(y);
    }
    tn.fl = fl; tn.ramps = ramps; tn.deep = base + 30; tn.cavs = [];
  }
  function footY(tn, u) { return tn.y + tn.fl[clamp(Math.round(u), 0, tn.fl.length - 1)]; }
  // What a tunnel is worth if you get it home: every vein in it adds up.
  function haul(D) { return D.tunnel.reduce(function (s, a) { return s + (a.tier >= 0 ? T.rarity[a.tier].points : 0); }, 0); }
  function newDig() { return { tunnel: [], banked: null, done: false, leaving: false, busyUntil: 0, started: false, caved: null }; }
  // Seconds it would take to get back to the cage from where you are (or are digging to).
  function escSecs(p, D, now) {
    var tn = p.tn; if (!tn) return 0;
    var dist = (D.leaving ? p.mx : Math.max(p.mx, SHW + tn.goal - 4)) - SHW + 3;
    return Math.max(0, dist) / (tn.str * T.dig.carryPace) + Math.max(0, D.busyUntil - now) / 1000;
  }
  // Ranked is always Dig deeper; a friendly match uses the challenger's rules.
  function classic() { return (match && match.rules || settings.rules) === 'classic' && !(match && match.ranked); }

  // The miner hops out of the cage and faces the wall, pickaxe ready.
  function startDigging(p) {
    var D = match.round.dig[p.i];
    if (D.started) return;
    D.started = true;
    var tn = { si: p.i, y: cageY(p), len: 0, goal: 0, speed: 0, str: veinGap(), banked: -1, taken: false, active: true,
      caved: false, caveAt: 0, digs: 0, chunks: [], seed: Math.floor(Math.random() * 1e6) };
    shapeTunnel(tn);
    world.tunnels.push(tn);
    p.tn = tn; p.mOut = true; p.mx = 0; p.mBack = false; p.mFast = false; p.carry = -1; p.hitDone = false; p.fling = null; p.flingY = 0;
    // How much spare time the bot likes when it heads out. Easy and Normal sometimes cut it too fine.
    var bm = botProfile().margin; p.botMargin = rand(bm[0], bm[1]);
  }
  function faceX(tn) { return SHAFT_X[tn.si] + (tn.si === 0 ? -1 : 1) * (SHW + tn.goal); }

  // An answer: from the box, or from the bot.
  function submit(p, text) {
    var r = match && match.round;
    if (!r || r.reveal || match.state !== 'playing') return;
    var D = r.dig[p.i];
    if (D.done || D.leaving || !D.started || (p.tn && p.tn.caved)) return;
    if (!p.isBot && activePlayer() !== p) return;
    var TM = match.live && match.live.team;
    if (TM === 'relay' && !p.isBot && !r.myTurn) return;   // your teammate's turn
    var now = performance.now(), id = match.id;
    if (now < D.busyUntil) {   // still swinging at the last one: dig this next
      setTimeout(function () { if (match && match.id === id && match.round === r) submit(p, text); }, D.busyUntil - now + 10);
      return;
    }
    var res = judge(r.pr, text), top = D.banked ? D.banked.tier : -1;
    if (res.empty) { if (p.isBot) timeUp(p); return; }
    if (res.tier < 0) {
      // Not in the mine: never a cave-in, just keep guessing.
      if (!p.isBot) { retry(p, res); return; }
      if (D.banked) botPlan(p); else timeUp(p);
      return;
    }
    var mine = function (a) { return a.name === res.name; };
    if (TM === 'combined' && !p.isBot && r.dig[1].tunnel.some(mine)) {   // your teammate dug it: no cave-in, pick another
      ui.result.innerHTML = said(res) + '<span class="tier bad">' + esc(match.live.mate) + ' already dug that.</span> <span class="wait">Teammates can\'t share answers. Try another!</span>';
      ui.input.value = ''; ui.root.classList.remove('shake'); void ui.root.offsetWidth; ui.root.classList.add('shake');
      if (audible(p)) Chip.bad();
      return;
    }
    // Against the AI, an answer your rival already dug caves you in. Live, you may both say it.
    if (!match.live && r.dig[1 - p.i].tunnel.some(mine)) return caveIn(p, res, 'minedout');
    if (res.tier === top) return stay(p, res);   // same rarity as your vein: nothing gained, nothing lost (but the clock runs)
    if (match.live && !p.isBot) liveSend('dig', text);   // live: the referee records it too
    if (TM === 'relay' && !p.isBot && res.tier > top && !D.tunnel.some(mine)) {   // a good dig: over to your teammate
      r.myTurn = false; r.votes = {}; lockInput();
      var tnote = ui.root.querySelector('.qteam');
      if (tnote) { r.relayNote = esc(match.live.mate) + '\'s turn to dig...'; tnote.innerHTML = r.relayNote; }
    }
    if (D.tunnel.some(mine)) return caveIn(p, res, 'again');
    if (res.tier <= top) return caveIn(p, res, 'notrarer');
    digIn(p, res);
  }

  // A good dig: the tunnel pushes on and a new vein shows at the end.
  function digIn(p, res) {
    var r = match.round, D = r.dig[p.i], now = performance.now(), id = match.id;
    var tn = p.tn, R = T.rarity[res.tier], last = res.tier >= 4 || classic();
    var target = veinU(tn, res.tier), stretches = (target - tn.goal) / tn.str;
    var digSecs = clamp(0.3 + stretches * 0.28, 0.55, 1.7);   // further veins take longer to reach
    D.tunnel.push(res); D.banked = res; D.busyUntil = now + digSecs * 1000;
    tn.goal = target; tn.speed = (target - tn.len) / digSecs; tn.digs++; p.digUntil = now + digSecs * 1000;
    if (audible(p)) Sfx.dig(Math.ceil(stretches));
    setTimeout(function () {
      if (!match || match.id !== id) return;
      tn.banked = res.tier;
      var vy = footY(tn, target);
      if (res.tier >= 3) {   // the pick breaks through into an open cavern
        tn.cavs.push({ tier: res.tier, u: target, at: performance.now() });
        burst(faceX(tn), vy - 12, '#8a7560', 30, 70);
        if (p.i === 0 || match.local) match.shake = Math.max(match.shake || 0, 0.35);
        if (audible(p)) { Chip.thud(); Sfx.rumble(0.8); }
      }
      burst(faceX(tn), vy - 9, R.color, 8 + res.tier * 7, 34);
      popAt(faceX(tn), vy - 24, R.name + '!', R.color);
      if (audible(p)) Sfx.vein(res.tier);
    }, digSecs * 1000);
    if (!p.isBot) {
      if (!res.remote) ui.input.value = '';
      ui.result.innerHTML = (res.remote ? esc(match.live.mate) + ': ' : '') + said(res) + '<span class="tier" style="color:' + R.color + '">' + R.name + ' vein</span>' +
        (last ? (res.tier >= 4 ? ' Nothing is rarer than Diamond. Cashing out!' : ' Cashing out!')
          : ' <span class="wait">+' + R.points + ', haul ' + haul(D) + '. Dig deeper (rarer than ' + R.name + ') to add more, or cash out.</span>');
      setCash(p);
    }
    if (last) setTimeout(function () { if (match && match.id === id && match.round === r) cashOut(p); }, digSecs * 1000 + 350);
    else if (p.isBot && !p.remote) botPlan(p);
  }

  // The same rarity as the vein you're at: you stay where you are.
  function stay(p, res) {
    if (p.isBot) { botPlan(p); return; }
    var R = T.rarity[res.tier];
    ui.input.value = '';
    ui.result.innerHTML = said(res) + '<span class="tier" style="color:' + R.color + '">' + R.name + '</span> <span class="wait">Same as your vein, so you stay put. Something rarer, or cash out!</span>';
    ui.root.classList.remove('shake'); void ui.root.offsetWidth; ui.root.classList.add('shake');
    if (audible(p)) Chip.tone(300, 0.12, 'square', 0.025, 0, 260);
    try { ui.input.focus(); } catch (e) { /* ignore */ }
  }

  // Not in the mine: no harm done, have another go (with a suggestion for a typo).
  function retry(p, res) {
    var ms = match.round.misses = match.round.misses || [0, 0]; ms[p.i]++;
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
    if (D.done || D.leaving || !D.banked) return;
    if (now < D.busyUntil) { setTimeout(function () { if (match && match.id === id && match.round === r) cashOut(p); }, D.busyUntil - now + 20); return; }
    D.leaving = true;
    p.tn.taken = true;
    p.carry = D.banked.tier; p.mBack = true;
    // Left in time? Then you're safe, so no need to watch a slow haul: zip back.
    // (Live, the referee's clock decides: cashing out in time is always safe.)
    D.safe = match.live ? true : (r.endAt - now) / 1000 > escSecs(p, D, now) + 0.15;
    if (match.live && !p.isBot && match.live.team !== 'relay') liveSend('cash');   // (relay: both voted on the referee already)
    if (audible(p)) { if (D.safe) Sfx.scurry(); else Chip.coin(); }
    if (!p.isBot) {
      lockInput(); ui.cash.classList.add('hidden');
      var e = escSecs(p, D, now), left = (r.endAt - now) / 1000;
      ui.result.innerHTML = said(D.banked) + badge(D.banked) + ' <span class="wait">' + (left < e ? 'Run! It\'s coming down!' : 'Hauling it back to the cage...') + '</span>';
    }
  }
  // Back in the cage with the ore: now it counts.
  function secure(p) {
    var r = match && match.round;
    if (!r || r.reveal) return;
    var D = r.dig[p.i];
    if (!D.leaving || D.done) return;
    D.done = true;
    if (audible(p)) Sfx.kaching();
    finishTurn(p, D.banked);
  }

  // The tunnel comes down. Whatever you banked is buried.
  function caveIn(p, res, why) {
    var r = match.round, D = r.dig[p.i], now = performance.now(), tn = p.tn;
    D.done = true; D.caved = why;
    tn.caved = true; tn.caveAt = now + 250; tn.len = Math.max(tn.len, 1);   // a creak, then it comes down
    tn.stub = { u: Math.round(tn.len), at: now, up: hash(tn.digs, tn.seed, 51) < 0.6 };    // the wrong turn you dug
    if (why === 'caught') {
      // Out of time: he grabs the bag and runs for it, slowed by the weight. The roof chases him.
      p.mBack = true; p.mFast = false; p.carry = D.banked ? D.banked.tier : -1;
    } else { p.jamUntil = now + 1500; p.mBack = true; p.mFast = true; p.carry = -1; }
    if (p.i === 0 || match.local) match.shake = COLLAPSE + 0.4;
    if (audible(p)) Sfx.cave();
    finishTurn(p, { tier: -1, caved: why, typed: res.typed, name: res.name, gen: res.gen, was: res.tier, lost: D.banked });
  }

  // Out of time: cash out what you have, or come back empty-handed.
  function timeUp(p) {
    var D = match.round.dig[p.i];
    if (D.done) return;
    // The collapse reaches the mouth right as the clock hits zero, so anyone still in the
    // tunnel has been hit by now. Someone in the shaft just steps into the cage.
    if (D.leaving || (p.tn && p.tn.caved && !p.hitDone && D.banked)) return;
    if (D.banked) {   // (a safety net: never reached by the sweep)
      var b = D.banked;
      return caveIn(p, { typed: b.typed, name: b.name, gen: b.gen, tier: -1 }, 'caught');
    }
    D.done = true; p.mBack = true;
    finishTurn(p, { tier: -1, empty: true });
  }

  // The cash-out button shows what you'd take home.
  function setCash(p) {
    var D = match.round.dig[p.i], b = ui.cash;
    if (!D.banked || D.done || p.isBot || classic()) { b.classList.add('hidden'); return; }
    var R = T.rarity[D.banked.tier];
    b.classList.remove('hidden', 'warn', 'danger'); b.style.setProperty('--st', '1');
    b.innerHTML = 'Cash out <span style="color:' + R.color + '">+' + haul(D) + '</span>';
  }

  // A player is done with this prompt (cashed out, caved in, or out of time).
  function finishTurn(p, res) {
    var r = match.round, now = performance.now(), id = match.id;
    r.answers[p.i] = res;
    p.answered++;
    var secs = (now - (match.local ? r.turnStart : r.start)) / 1000;
    (r.took = r.took || [])[p.i] = Math.round(secs);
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
    if (match.live) return;   // live: the referee says when the round is over (liveSync)
    // A cave-in gets time to finish coming down before the reveal.
    var cav = r.answers.some(function (a) { return a && a.caved; });
    if (r.answers[0] && r.answers[1]) setTimeout(function () { if (match && match.id === id && match.round === r) reveal(); }, cav ? (r.answers.some(function (a) { return a && a.caved === 'caught'; }) ? 2900 : 2000) : 900);
  }
  function caveText(res, opp) {
    var w = '<b>' + esc(res.name ? show2(res) : res.typed) + '</b>';
    var why = res.caved === 'notmine' ? w + ' isn\'t in the mine'
      : res.caved === 'minedout' ? w + ' was already dug by ' + esc(opp.name) + ': mined out'
      : res.caved === 'again' ? 'You already dug ' + w
      : res.caved === 'caught' ? 'The mine came down before you got out'
      : w + ' is only ' + T.rarity[res.was].name + ', not rarer';
    if (res.caved === 'caught') return '<span class="tier bad">Caught!</span> ' + why + (res.lost ? ' with your ' + T.rarity[res.lost.tier].name + '. It\'s buried.' : '.');
    return '<span class="tier bad">Cave-in!</span> ' + why + (res.lost ? '. Your ' + T.rarity[res.lost.tier].name + ' is buried.' : '.');
  }

  // ---- The bot: digs, then pushes its luck (more on Hard) or cashes out ----
  var PUSH = { easy: [0.3, 0.18, 0.08, 0.04], normal: [0.5, 0.36, 0.22, 0.1], hard: [0.66, 0.52, 0.38, 0.2] };
  var SKILL = { easy: 0.45, normal: 0.6, hard: 0.72 };
  function botPlan(p) {
    var r = match.round, D = r.dig[p.i], now = performance.now(), top = D.banked.tier;
    var go = !classic() && top < 4 && Math.random() < botProfile().push[top] && r.endAt - now > 6000;
    p.botAt = Math.max(now, D.busyUntil) + (r.hurry ? rand(0.6, 1.3) : rand(1.6, 3.6)) * 1000;
    p.botText = go ? botNext(r.pr, D) : null;   // null: cash out
  }
  function botNext(pr, D) {
    var top = D.banked.tier, used = {}, t, pool = [];
    D.tunnel.forEach(function (a) { used[a.name] = 1; });
    var fresh = function (list) { return list.filter(function (a) { return !used[a.name]; }); };
    if (Math.random() < botProfile().skill) {
      for (t = 4; t > top; t--) if (fresh(pr.tiers[t]).length && (!pool.length || Math.random() < 0.6)) pool = fresh(pr.tiers[t]);
    }
    if (!pool.length) for (t = 0; t <= top; t++) pool = pool.concat(fresh(pr.tiers[t]));   // misjudged: not rarer
    return pool.length ? pick(pool).name : '';
  }

  // 2v2 Combined: the other team's two tunnels, at the reveal.
  function rivalLines() {
    var L = match.live, h = L && L.team === 'combined' && L.view && L.view.history[match.ri - 1];
    if (!h || !h.rivals) return '';
    var names = L.rivalNames || [];
    return h.rivals.results.map(function (res, k) {
      var dg = h.rivals.digs[k] || [], path = dg.map(function (a) { return '<span style="color:' + T.rarity[a.tier].color + '">' + esc(a.name) + '</span>'; }).join(' → ');
      var end = res.tier >= 0 ? badge(res) : res.caved ? '<s>' + esc(res.name || res.typed || '') + '</s> ' + badge(res) : badge(res);
      return '<br><span class="who p1" style="opacity:.75">' + esc(names[k] || 'Rival') + ':</span> ' + (path ? path + (res.tier >= 0 ? ' ' : ' → ') : '') + end;
    }).join('');
  }
  // Show both answers, and a few rare ones nobody thought of.
  function reveal() {
    var r = match.round, P = match.players, id = match.id;
    r.reveal = true; lockInput();
    statPrompt();
    if (window.Music) { Music.tension(0); Music.duck(true); }
    P.forEach(function (p) { if (p.tn) p.tn.active = false; });   // the veins ahead fade back into the rock
    var mine = r.answers[0], st = ui.steps[match.ri - 1];
    if (st) { st.classList.remove('now'); st.style.background = mine.tier >= 0 ? T.rarity[mine.tier].color : '#5a2a2a'; }
    var best = Math.max(r.answers[0].tier, r.answers[1].tier), pool = [];
    for (var t = Math.max(best + 1, 3); t <= 4; t++) pool = pool.concat(r.pr.tiers[t]);
    var ex = shuffle(pool).slice(0, 3).map(function (a) { return esc(nice(a.name)); }).join(', ');
    ui.result.innerHTML = P.map(function (p) {
      var res = r.answers[p.i], D = r.dig[p.i], way = D.tunnel.slice(0, res.caved && res.caved !== 'caught' ? D.tunnel.length : -1);
      var path = way.map(function (a) { return '<span style="color:' + T.rarity[a.tier].color + '">' + esc(show2(a)) + '</span>'; }).join(' → ');
      var end = res.caved ? '<s>' + esc(res.name ? show2(res) : res.typed) + '</s> ' + badge(res) : said(res) + badge(res) + (res.tier >= 0 ? ' <b>+' + (haul(D) || T.rarity[res.tier].points) + '</b>' : '');
      return '<span class="who p' + p.i + '">' + esc(p.name) + ':</span> ' + (path ? path + ' → ' : '') + end;
    }).join('<br>') + rivalLines() + (ex ? '<div class="rarer">Rare finds: ' + ex + '</div>' : '');
    ui.timer.style.width = '0%';
    var X = T.transition, live = function () { return match && match.id === id && match.state === 'playing' && match.round === r; };
    // 1. Each answer's rarity bursts out over its cage.
    P.forEach(function (p, k) {
      var res = r.answers[p.i];
      setTimeout(function () {
        if (!live()) return;
        if (res.tier >= 0) {   // every vein in the tunnel counts
          var pts = haul(r.dig[p.i]) || T.rarity[res.tier].points, lg = p.log[p.log.length - 1];
          p.score += pts; res.pts = pts; if (lg && lg.q === r.pr.q) lg.pts = pts;
        }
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
      setTimeout(function () { if (live()) { if (match.live) liveNextRound(); else startRound(); } }, (longest + X.settle) * 1000);
    }, X.dropAfter * 1000);
  }

  /* ---- Live 1v1: the referee runs the match (supabase/functions/referee) ----
    Both players get the same prompts at the same moments, and a round ends when
    both are done (or the clock runs out). Your moves show at once on your screen
    and go to the referee; your rival's miner moves when the referee says so.
    The live channel only carries "something changed" pings: the game then asks
    the referee for the real state, so nobody can fake a move. */
  function livePerf(serverMs) {   // a time on the referee's clock, on ours
    return performance.now() + (serverMs - (Date.now() + match.live.offset));
  }
  function liveCall(op, text, round) {
    var L = match && match.live, Cloud = window.MinedCloud; if (!L || !Cloud) return Promise.resolve(null);
    var m = match;
    var body = L.kind === 'daily' ? { action: 'daily', op: op, text: text, round: round }
      : L.kind === 'cup' ? { action: 'cup', cup: L.id, op: op, text: text, round: round }
      : { action: 'live', match: L.id, op: op, text: text, round: round };
    return Cloud.referee(body).then(function (r) {
      if (r && r.match && match === m) liveSync(r.match);
      return r;
    });
  }
  // Your move: in order, one at a time, then a ping so your rival looks.
  function liveSend(op, text, round) {
    var L = match.live, m = match;
    L.q = L.q.then(function () { return liveCall(op, text, round); }).then(function (r) {
      if (r && r.ok && match === m && L.ch) L.ch.send({ type: 'broadcast', event: 'ping', payload: {} });
    }, function () {});
  }
  function liveFetch() {
    var L = match && match.live; if (!L || L.fetching) return;
    L.fetching = true;
    liveCall('state').then(function () { L.fetching = false; }, function () { L.fetching = false; });
  }
  function liveLeave() {
    var L = match && match.live; if (!L || L.left) return;
    L.left = true; clearInterval(L.poll);
    if (window.MinedCloud) MinedCloud.leaveLive({ channel: L.ch });
  }
  // The referee's word on the match: keep the clock, the prompts and the rival's miner in step.
  function liveSync(v) {
    var L = match.live; if (!L || !v) return;
    L.offset = v.now - Date.now();
    L.view = v;
    if (v.prompt) L.prompts[v.round] = v.prompt;
    if (v.prompt) { var pr = livePrompt(v.round); if (pr) loadBank(pr); }
    if (v.next) { L.prompts[v.round + 1] = v.next; var nx = livePrompt(v.round + 1); if (nx) loadBank(nx); }
    var r = match.round, ri = match.ri - 1;
    if (match.state !== 'playing' || !r || r.reveal || r.liveDone) return;
    if (L.team === 'combined') progLine();
    if (v.round === ri && v.phase === 'round') {
      r.endAt = livePerf(v.endAt);
      if (L.team === 'relay') liveMine(v.seats[0]);
      liveRival(v.seats[1 - L.seat], null);
    } else if (v.history[ri]) liveReveal(v.history[ri]);
  }
  function livePrompt(i) {
    var q = match.live.prompts[i];
    return q ? PROMPTS.filter(function (p) { return p.q === q; })[0] : null;
  }
  // Move the rival's miner to match the referee: new veins, then how their turn ended.
  // (Mid-round the referee only says how rare each vein is; the words come at the reveal.)
  function liveRival(seat, names) {
    var p = match.players[1], r = match.round, D = r.dig[1];
    if (!D.started) return;
    var have = r.liveRivalDigs || 0;
    if (D.busyUntil > performance.now()) {   // still swinging: catch up in a moment
      var id = match.id; clearTimeout(r.liveRetry);
      r.liveRetry = setTimeout(function () { if (match && match.id === id && match.round === r && !r.reveal) liveRival(seat, names); }, D.busyUntil - performance.now() + 20);
      return;
    }
    if (seat.dig.length > have && !D.done && !D.leaving) {
      var a = seat.dig[have];
      r.liveRivalDigs = have + 1;
      digIn(p, { tier: a.tier, name: a.name || '?' + have, gen: true, typed: a.name || '' });
      if (seat.dig.length > have + 1 || seat.done) return liveRival(seat, names);
      return;
    }
    if (!seat.done || D.done || D.leaving) return;
    var res = seat.result || {};
    if (res.tier >= 0) cashOut(p);
    else if (res.caved === 'caught') { if (D.banked) caveIn(p, { typed: '', name: D.banked.name, gen: true, tier: -1 }, 'caught'); else { D.done = true; p.mBack = true; finishTurn(p, { tier: -1, empty: true }); } }
    else if (res.caved) caveIn(p, { typed: res.name || '', name: res.name || '', gen: true, tier: res.was }, res.caved);
    else { D.done = true; p.mBack = true; finishTurn(p, { tier: -1, empty: true }); }
  }
  // ---- 2v2 Relay: you and your teammate share the tunnel on the left ----
  // Your teammate's veins and how your team's turn ended come from the referee;
  // so does whose turn it is, and the cash-out votes.
  function liveMine(seat) {
    var p = match.players[0], r = match.round, D = r.dig[0], L = match.live;
    if (!D.started || D.done || D.leaving) return;
    if (D.busyUntil > performance.now()) {
      var id = match.id; clearTimeout(r.liveMineRetry);
      r.liveMineRetry = setTimeout(function () { if (match && match.id === id && match.round === r && !r.reveal) liveMine(seat); }, D.busyUntil - performance.now() + 20);
      return;
    }
    if (seat.dig.length > D.tunnel.length) {   // your teammate dug a vein
      var a = seat.dig[D.tunnel.length];
      digIn(p, { tier: a.tier, name: a.name, gen: true, typed: a.name, remote: true });
      if (seat.dig.length > D.tunnel.length || seat.done) return liveMine(seat);
    } else if (seat.done) {
      var res = seat.result || {};
      if (res.tier >= 0) return cashOut(p);
      if (res.caved === 'caught') { if (D.banked) caveIn(p, { typed: '', name: D.banked.name, gen: true, tier: -1 }, 'caught'); else { D.done = true; p.mBack = true; finishTurn(p, { tier: -1, empty: true }); } return; }
      if (res.caved) return caveIn(p, { typed: res.typed || res.name || '', name: res.name || '', gen: true, tier: res.was }, res.caved);
      D.done = true; p.mBack = true; finishTurn(p, { tier: -1, empty: true });
      return;
    }
    var was = r.myTurn;
    r.myTurn = !!seat.mine; r.votes = seat.votes || {};
    if (r.myTurn) { ui.input.disabled = false; ui.go.disabled = false; if (!was) try { ui.input.focus(); } catch (e) { /* ignore */ } }
    else lockInput();
    var m = esc(L.mate), note = r.votes.mate && !r.votes.me ? m + ' wants to cash out: press <b>Cash out</b> to agree, or dig on.'
      : r.votes.me && !r.votes.mate ? 'Waiting for ' + m + ' to agree to cash out...'
      : r.myTurn ? (D.banked ? 'Your turn: dig something rarer, or cash out.' : 'Your turn to dig!') : m + '\'s turn to dig...';
    if (note !== r.relayNote) {
      r.relayNote = note;
      var el = ui.root.querySelector('.qteam');
      if (!el) { el = document.createElement('div'); el.className = 'qteam'; ui.root.insertBefore(el, ui.root.firstChild); }
      el.innerHTML = note;
    }
  }
  function relayVote() {
    var r = match.round, D = r.dig[0];
    if (!D.banked || D.done || D.leaving) return;
    liveSend('cash');
    r.votes = r.votes || {}; r.votes.me = true;
    if (window.Chip) Chip.blip();
  }

  // The round is over on the referee: settle both turns its way, then the reveal.
  function liveReveal(h) {
    var L = match.live, r = match.round, me = L.seat, id = match.id;
    if (r.liveDone) return;
    r.liveDone = true;
    match.players.forEach(function (p) {
      var res = h.results[p.i === 0 ? me : 1 - me], D = r.dig[p.i];
      if (D.done) return;
      D.done = true; p.mBack = true;
      if (res.tier >= 0) { p.carry = -1; finishTurn(p, D.banked && D.banked.tier === res.tier ? D.banked : { tier: res.tier, name: res.name, gen: true, typed: res.name }); }
      else finishTurn(p, res.caved ? { tier: -1, caved: res.caved, typed: res.typed || '', name: res.name, gen: true, lost: D.banked } : { tier: -1, empty: true });
    });
    // Now everyone may see the rival's words.
    var rs = h.results[1 - me], rd = h.digs[1 - me];
    r.dig[1].tunnel = rd.map(function (a) { return { tier: a.tier, name: a.name, gen: true, typed: a.name }; });
    if (rs.tier >= 0) r.answers[1] = { tier: rs.tier, name: rs.name, gen: true, typed: rs.name };
    else if (rs.caved) r.answers[1] = { tier: -1, caved: rs.caved, name: rs.name, typed: rs.typed || rs.name || '', gen: true, lost: rd.length ? rd[rd.length - 1] : null };
    var lg = match.players[1].log[match.players[1].log.length - 1];
    if (lg && rs.tier >= 0) { lg.a = rs.name; lg.gen = true; }
    var mine = h.results[me];   // your own result, as the referee scored it
    if ((r.answers[0] && r.answers[0].tier) !== mine.tier) r.answers[0] = mine.tier >= 0 ? { tier: mine.tier, name: mine.name, gen: true, typed: mine.name } : { tier: -1, caved: mine.caved, empty: mine.empty, name: mine.name, typed: mine.typed || '' };
    var cav = r.answers.some(function (a) { return a && a.caved; });
    setTimeout(function () { if (match && match.id === id && match.round === r) reveal(); }, cav ? 2200 : 900);
  }
  // After the ride down: tell the referee you're ready. The next prompt starts at its
  // time, for both of you: as soon as your rival's ride is over too.
  function liveNextRound() {
    var L = match.live, id = match.id, ri = match.ri - 1, t0 = performance.now();
    liveSend('ready', null, ri);
    (function wait() {
      if (!match || match.id !== id) return;
      var v = L.view, now = performance.now();
      var go = !v || v.phase === 'over' || v.round > ri || now - t0 > 12000 ||
        (v.phase === 'break' && v.nextAt && now >= livePerf(v.nextAt));
      if (go) return startRound();
      setTimeout(wait, 50);
    })();
  }
  // A Daily or tournament run picked up part-way: score the prompts already over (the
  // referee's results, as reveal() would have), and move the cages down to match.
  function liveSkip(v) {
    var X = T.dig;
    v.history.forEach(function (h, i) {
      match.players.forEach(function (p) {
        var res = h.results[p.i] || { tier: -1, empty: true }, digs = h.digs[p.i] || [];
        p.answered++;
        if (res.tier >= 0) {
          var pts = digs.reduce(function (s, a) { return s + T.rarity[a.tier].points; }, 0) || T.rarity[res.tier].points;
          p.correct++; p.streak++; p.best = Math.max(p.best, p.streak);
          p.score += pts;
          p.goal += T.rarity[res.tier].meters + Math.min(p.streak - 1, X.streakCap) * X.streakBonus + ((res.at || 1e9) / 1000 <= X.quickSeconds ? X.quickBonus : 0);
          p.log.push({ q: h.prompt, a: res.name, gen: true, tier: res.tier, digs: digs.length, pts: pts });
        } else {
          p.streak = 0;
          p.log.push({ q: h.prompt, tier: -1, caved: res.caved });
        }
      });
      var st = ui.steps[i], mine = h.results[0];
      if (st) st.style.background = mine && mine.tier >= 0 ? T.rarity[mine.tier].color : '#5a2a2a';
    });
    match.ri = v.history.length;
  }
  // ...then carry on: the prompt that's on (with the veins you'd already dug), or the next one.
  function liveResume() {
    var v = match.live && match.live.view, id = match.id;
    if (!v || v.phase === 'break') return liveNextRound();
    startRound();
    var mine = (v.seats[0] && v.seats[0].dig || []).slice(), r = match.round;
    (function next() {
      if (!match || match.id !== id || match.round !== r || r.reveal || !mine.length) return;
      var D = r.dig[0], now = performance.now();
      if (D.busyUntil > now) return setTimeout(next, D.busyUntil - now + 20);
      var a = mine.shift();
      digIn(match.players[0], { tier: a.tier, name: a.name, gen: true, typed: a.name });
      next();
    })();
  }
  // A real rival was found (js/cloud.js): set the match up for live play.
  function liveBegin(found) {
    var p1 = match.players[1], R = window.Ranked;
    match.live = { kind: found.kind || 'live', id: found.match, seat: found.seat, ch: found.channel, offset: 0, prompts: [], q: Promise.resolve(), view: null,
      ghost: (found.kind === 'daily' || found.kind === 'cup') && !found.ghostless ? found.rival.name : null,
      undo: { deck: match.deck, name: p1.name, look: p1.look, opp: match.opp } };
    p1.name = found.rival.name; p1.remote = true; p1.isBot = true; p1.look = Cos.defaultLook(); p1.ghostless = !!found.ghostless;
    // 2v2 (a party bracket): the referee shows the match from your side (you in seat 0).
    //   Relay: the left tunnel is your team's (shared), the right one the other team's.
    //   Combined: the left tunnel is yours, the right one your teammate's; the other team is on the prompt line.
    if (found.team) {
      var L0 = match.live, p0 = match.players[0];
      L0.team = found.team; L0.seat = 0; L0.mate = found.mate; L0.rivalTeam = found.rival.name; L0.rivalNames = found.rival.name.split(' & ');
      if (found.team === 'relay') { p0.name = found.mine; if (p0.card) p0.card.root.querySelector('.pname').textContent = p0.name; }
      else { p1.name = found.mate; p1.isBot = true; }
    }
    if (p1.card) { p1.card.root.querySelector('.pname').textContent = p1.name; p1.card.root.querySelector('.ptitle').textContent = found.team === 'combined' ? 'Teammate' : ''; }
    match.opp = { kind: 'live', name: found.rival.name, rating: found.rival.rating, rank: R.rankOf(found.rival.rating) };
    if (match.ranked) match.ranked.opp = match.opp;
    var id = match.id, L = match.live;
    match.deck = function (i) { return livePrompt(i); };
    if (L.ch) L.ch.on('broadcast', { event: 'ping' }, function () { if (match && match.id === id) liveFetch(); });
    // A safety net in case a ping goes missing: look every few seconds. (A daily run has no
    // channel: the ghost's veins come with each look, so look more often.)
    L.poll = setInterval(function () { if (!match || match.id !== id) return clearInterval(L.poll); liveFetch(); }, L.ch ? 2500 : 1000);
    return liveCall('state');
  }

  // The big rarity reveal over a cage (drawn smooth, on the overlay).
  function showRarity(p, res) {
    if (p.ghostless) return;   // the Daily Mineshaft before anyone has finished: nobody digs beside you
    var tier = res.tier, R = tier >= 0 ? T.rarity[tier] : null, col = R ? R.color : '#ff8a8a';
    match.shows.push({ p: p, tier: tier, t: 0, name: R ? R.name + '!' : res.caved === 'minedout' ? 'Mined out!' : res.caved ? 'Cave-in!' : (res.empty ? 'Too slow' : 'Not in the mine'),
      pts: R ? '+' + (res.pts || R.points) : '+0', word: R ? show2(res) : '', color: col });
    var n = R ? 10 + tier * 16 : 6;
    burst(SHAFT_X[p.i], cageY(p) - 9, col, n, 30 + Math.max(0, tier) * 14);
    if (tier >= 3) burst(SHAFT_X[p.i], cageY(p) - 9, '#ffffff', 8 + tier * 6, 70);
    if (tier === 4) match.flash = 1;
    if (tier < 0) rockfall(p);
    if (audible(p)) Sfx.rarity(tier);
  }

  document.addEventListener('keydown', function (e) {
    if ($('#menu').classList.contains('active') && e.key === 'Enter' && e.target.closest && e.target.closest('#step-options') && e.target.tagName === 'INPUT') { startMatch(); return; }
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
      var want = p.mBack ? 0 : Math.max(SHW - 3, SHW + tn.len - 4);
      var Dg = match.round && match.round.dig ? match.round.dig[p.i] : null, safe = Dg && Dg.leaving && Dg.safe;
      var sp = p.mFast ? 160 : p.mBack ? (p.carry >= 0 ? (safe ? Math.max(150, tn.str * T.dig.carryPace * 3) : tn.str * T.dig.carryPace) : 110) : 140;   // hauling ore is slow going (unless you're safe)
      if (p.mBack && p.carry >= 0 && !p.fling && p.mx > 1 && audible(p) && now >= (p.nextStep || 0)) {   // pattering feet
        p.nextStep = now + (safe ? 85 : 170); p.stepK = !p.stepK; Sfx.step(p.stepK);
      }
      // The falling roof catches up with you: knocked flat, and the bag bursts.
      if (tn.caved && !p.hitDone && now > tn.caveAt && p.mx - SHW > 0 && collapseFront(tn, now) <= p.mx - SHW + 2 &&
          !(match.live && safe)) { p.hitDone = true; buried(p, tn, now); }
      var mv = clamp(want - p.mx, -sp * dt, sp * dt);
      if (p.fling) {   // thrown back down the tunnel into the cage
        var fk = clamp((now - p.fling.at) / p.fling.dur, 0, 1);
        mv = p.fling.from * (1 - (1 - Math.pow(1 - fk, 2))) - p.mx;
        p.flingY = -Math.round(Math.sin(fk * Math.PI) * (8 + p.fling.from * 0.06));
        if (fk >= 1) { p.fling = null; p.flingY = 0; mv = -p.mx; }
      }
      p.mx += mv; p.mVel = mv / Math.max(dt, 0.001);
      if (p.mBack && p.mx < 0.5) { p.mOut = false; p.mx = 0; p.mFast = false; secure(p); }
      if (now < p.digUntil) for (var ch = 0; ch < 2; ch++) if (Math.random() < dt * 22) {   // rock flying off the face
        var fxx = SHAFT_X[p.i] + side * (SHW + tn.len);
        match.fx.push({ x: fxx, y: footY(tn, tn.len) - rand(3, 15), vx: -side * rand(20, 80), vy: rand(-60, -10), g: 240, life: 0.5, c: Math.random() < 0.5 ? '#8a7560' : '#5a4636', sz: Math.random() < 0.35 ? 2 : 1 });
      }
      // The further in, the more it complains: dust and pebbles from the roof, creaking props.
      var deep = tn.len / (tn.str * 5), dg = p.danger || 0;
      if (!tn.caved && !p.mBack && dg > 0.4 && Math.random() < dt * dg * 5) {   // rocks crashing down near the miner
        var ru = clamp(p.mx - SHW + rand(-14, 6), 1, Math.max(1, tn.len));
        match.fx.push({ x: SHAFT_X[p.i] + side * (SHW + ru), y: footY(tn, ru) - 17, vx: rand(-5, 5), vy: rand(10, 40), g: 380, life: 0.45, c: RUBBLE[Math.floor(Math.random() * RUBBLE.length)], sz: Math.random() < 0.5 ? 3 : 2 });
      }
      if (!tn.caved && !p.mBack && (tn.len > tn.str || dg > 0)) {
        deep = Math.max(deep, dg) * (1 + dg * 2);
        var du = rand(2, tn.len), du2 = rand(2, tn.len);
        if (Math.random() < dt * (1 + deep * 9)) match.fx.push({ x: SHAFT_X[p.i] + side * (SHW + du), y: footY(tn, du) - 17, vx: rand(-3, 3), vy: 8, g: 110, life: 0.8, c: Math.random() < 0.7 ? '#8a7560' : '#b8a68c', sz: 1 });
        if (deep > 0.5 && Math.random() < dt * deep * 2) match.fx.push({ x: SHAFT_X[p.i] + side * (SHW + du2), y: footY(tn, du2) - 17, vx: 0, vy: 20, g: 260, life: 0.5, c: '#5a4636', sz: 2 });
        if (audible(p) && Math.random() < dt * (0.15 + deep * 0.6 + dg * 1.5)) Sfx.creak();
      }
    }
    // The camera follows the miner down the sloping tunnel (most of the way).
    var vd = p.mOut && p.tn ? (footY(p.tn, p.mx - SHW) - p.tn.y) * 0.7 : 0;
    p.vdrop = (p.vdrop || 0) + (vd - (p.vdrop || 0)) * Math.min(1, dt * 2.5);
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

  // A tunnel holds for a while at each vein, then gives way. As it nears the end it
  // shakes, drops rock, the lanterns gutter and you can hear your heart.
  function viewer() { return match.local ? activePlayer() : match.players[0]; }
  // The end-of-round collapse starts at the far end just in time to reach the shaft at zero.
  function sweep(p, D, now, left) {
    var tn = p.tn;
    if (!tn || tn.caved || !D.started || D.done || tn.len < 4) return;
    var secs = tn.len / (tn.str * T.dig.carryPace * SWEEP);
    if (left / 1000 > secs) return;
    tn.caved = true; tn.sweep = Math.max(0.2, left / 1000); tn.caveAt = now;
    if (p === viewer()) match.shake = Math.max(match.shake || 0, tn.sweep + 0.3);
    if (audible(p)) Sfx.cave();
  }
  function stability(p, D, now, left) {
    sweep(p, D, now, left);
    var on = D.started && !D.done && !!D.banked;
    // Danger = how close you are to the point where you can't make it out in time.
    p.danger = on ? clamp(1 - (left / 1000 - escSecs(p, D, now)) / 7, 0, 1) : 0;
    if (p.tn) p.tn.danger = p.danger;
    if (!on) return;
    var me = p === viewer();
    if (!p.isBot && me) {
      ui.cash.style.setProperty('--st', (1 - p.danger).toFixed(3));
      ui.cash.classList.toggle('warn', p.danger > 0.45 && p.danger <= 0.72);
      ui.cash.classList.toggle('danger', p.danger > 0.72);
    }
    var steps = [0.5, 0.75, 0.9];
    while ((D.jolts || 0) < steps.length && p.danger >= steps[D.jolts]) { D.jolts = (D.jolts || 0) + 1; jolt(p, D.jolts); }
    if (me && p.danger > 0.6 && now >= (p.nextBeat || 0)) {
      p.nextBeat = now + (0.85 - p.danger * 0.45) * 1000;
      if (audible(p)) Sfx.heart();
    }
  }
  // A tremor: the ground lurches, dust pours from the roof, the props groan.
  function jolt(p, n) {
    var tn = p.tn; if (!tn) return;
    var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW;
    if (p === viewer()) match.shake = Math.max(match.shake || 0, 0.25 + n * 0.12);
    for (var i = 0; i < 18 + n * 12; i++) {
      var u = rand(2, Math.max(3, tn.len));
      match.fx.push({ x: x0 + side * u, y: footY(tn, u) - 17, vx: rand(-4, 4), vy: rand(5, 30), g: 200, life: 0.6 + Math.random() * 0.6,
        c: Math.random() < 0.6 ? '#8a7560' : '#b8a68c', sz: Math.random() < 0.25 + n * 0.1 ? 2 : 1 });
    }
    if (audible(p)) { Sfx.jolt(); Sfx.creak(); }
  }

  // Hit by the collapse: the blast throws you back into your cage and the bag bursts.
  function buried(p, tn, now) {
    var side = tn.si === 0 ? -1 : 1, x = SHAFT_X[p.i] + side * p.mx, y = footY(tn, p.mx - SHW) - 8;
    var r = match.round, D = r && r.dig[p.i];
    p.fling = { at: now, from: p.mx, dur: 750 + p.mx * 3 }; p.jamUntil = now + p.fling.dur + 1600;
    if (p.carry >= 0) {
      var col = T.rarity[p.carry].color;
      for (var i = 0; i < 60; i++) match.fx.push({ x: x, y: y, vx: rand(-90, 90) - side * (i % 3 ? 0 : 40), vy: rand(-140, -20), g: 330, life: 0.8 + Math.random() * 0.9,
        c: i % 5 === 0 ? '#ffffff' : i % 4 ? col : '#5a3a1c', sz: i % 3 ? 2 : 1 });
      // A few stay glinting in the rubble: your lost loot, for everyone to see.
      tn.lost = (tn.lost || []).concat(Array.from({ length: 6 + p.carry * 2 }, function (_, k) {
        return { u: clamp(p.mx - SHW + rand(-10, 10), 1, tn.len), dy: -rand(1, 9), tier: p.carry, ph: k * 1.7 };
      }));
      popAt(x, y - 16, 'Lost!', '#ff5a4a');
      if (audible(p)) { Chip.play([28, 24, 19, 16, 12, 7], 0.05, 'square', 0.03); Chip.noise(0.25, 0.08, 0, 700); }
    }
    p.carry = -1; p.mBack = true;
    for (var k = 0; k < 22; k++) match.fx.push({ x: x + rand(-6, 6), y: y - rand(4, 12), vx: -side * rand(10, 60), vy: rand(-30, 10), g: 300, life: 0.7, c: RUBBLE[k % RUBBLE.length], sz: 2 + (k % 2) });
    if (p === viewer()) match.shake = Math.max(match.shake || 0, 0.6);
    if (audible(p)) { Chip.thud(); Chip.noise(0.35, 0.1, 0, 400); }
    // The round is over for you.
    if (D && !D.done && r && !r.reveal) {
      D.done = true;
      var bk = D.banked;
      if (bk) { D.caved = 'caught'; finishTurn(p, { tier: -1, caved: 'caught', typed: bk.typed, name: bk.name, gen: bk.gen, lost: bk }); }
      else finishTurn(p, { tier: -1, empty: true });
    }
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
  window.addEventListener('resize', resize);
  function trackMouse(e) { mouse.x = e.clientX / S; mouse.y = e.clientY / S; mouse.seen = true; }
  $('#play').addEventListener('pointermove', trackMouse);
  $('#play').addEventListener('pointerdown', trackMouse);
  resize();

  function updateCamera(dt) {
    var P = match.players, fy = match.local ? (P[0].s + P[1].s) / 2 : P[0].s, sh = 0;
    var vd = match.local ? ((P[0].vdrop || 0) + (P[1].vdrop || 0)) / 2 : (P[0].vdrop || 0);
    var top = hudTop();
    visH = PH - Math.ceil(qbarHeight() / S);  // the bottom of the open area, above the answer box
    if (match.shake > 0) { match.shake -= dt; sh = Math.round((Math.random() - 0.5) * 5 * Math.min(1, match.shake * 3)); }
    // A constant tremor that grows the deeper you are and the closer the tunnel is to going.
    var v = viewer(), r = match.round, q = 0;
    if (r && !r.reveal && v.mOut && r.dig[v.i].started && !r.dig[v.i].done) {
      var bk = r.dig[v.i].banked;
      q = (bk ? bk.tier / 4 : 0) * 0.55 + Math.pow(v.danger || 0, 2) * 1.7;
    }
    match.quake = (match.quake || 0) + (q - (match.quake || 0)) * Math.min(1, dt * 3);
    if (frameNo % 3 === 0) { match.qx = Math.round((Math.random() - 0.5) * 2 * match.quake * 0.7); match.qy = Math.round((Math.random() - 0.5) * 2 * match.quake); }
    if (match.quake > 0.05) sh += match.qy || 0;
    camY = Math.round(fy * PXM + vd) - top - Math.round((visH - top) * T.camera.focusY) + sh;
    camX = -Math.floor(PW / 2) + (match.quake > 0.05 ? match.qx || 0 : 0);
    if (match.blend) {
      var bk = clamp((performance.now() - match.blend.at) / match.blend.dur, 0, 1), be = bk * bk * (3 - 2 * bk);
      camY = Math.round(lerp(match.blend.from, camY, be));
      if (bk >= 1) match.blend = null;
    }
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
    if (match && world && $('#play').classList.contains('active')) {
      match.t += dt;
      if (match.state === 'playing' && match.round && !match.round.reveal) {
        var r = match.round, ap = activePlayer(), left = Math.max(0, r.endAt - now);
        ui.timer.style.width = (left / (T.round.seconds * 1000) * 100).toFixed(1) + '%';
        ui.timer.parentNode.classList.toggle('low', left < 5000);
        if (window.Music) {   // the dig track builds up as the clock runs down and the tunnel gets richer
          var md = r.dig[ap.i], lvl = md.started ? 1 : 0;
          if ((md.banked && md.banked.tier >= 2) || left < 12000) lvl = 2;
          if (left < 6000 || (ap.danger || 0) > 0.5) lvl = 3;
          Music.tension(lvl); Music.duck(false);
        }
        if (!ap.isBot && r.dig[ap.i].started && !r.dig[ap.i].done && left <= 0) timeUp(ap);
        // Live: once the clock (and the referee's grace) is up, ask the referee to end the round.
        if (match.live && now > r.endAt + 1700 && now > (match.live.lateAt || 0)) { match.live.lateAt = now + 1000; liveFetch(); }
        match.players.forEach(function (p) { stability(p, r.dig[p.i], now, left); });
        // The "leave by" notch on the clock.
        var vD = r.dig[ap.i], showL = !ap.isBot && !!vD.banked && !vD.done && !classic();
        if (!ui.leave && ui.timer.parentNode && document.createElement) {
          ui.leave = document.createElement('div'); ui.leave.className = 'qleave'; ui.timer.parentNode.appendChild(ui.leave);
        }
        if (ui.leave) {
          ui.leave.style.display = showL ? 'block' : 'none';
          var esc = showL ? escSecs(ap, vD, now) : 0;
          if (showL) ui.leave.style.left = clamp(esc / T.round.seconds * 100, 0, 100).toFixed(1) + '%';
          ui.timer.parentNode.classList.toggle('late', showL && left / 1000 < esc);
        }
        match.players.forEach(function (p) {
          var D = r.dig[p.i];
          if (!p.isBot || p.remote || D.done || !D.started) return;
          if (left <= 0) timeUp(p);
          else if (D.leaving) return;
          else if (D.banked && left / 1000 < escSecs(p, D, now) + p.botMargin) cashOut(p);   // time to go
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
    } else if (home && world) drawHome(now, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function draw(t, now, dt, atHome) {
    var g = pc;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#07040c'; g.fillRect(0, 0, PW, PH);
    ox.setTransform(DPR, 0, 0, DPR, 0, 0); ox.clearRect(0, 0, VW, VH);
    if (!atHome) PAR = null;   // parallax is for the home screen only
    AT = REDUCED ? 0 : now / 1000;   // the scenery's own clock: clouds, stars, trees, fog
    wxStep(now);                      // how far a change of weather has got (8e)
    drawBackdrop(g, t, AT);
    var vis = drawTiles(g);
    drawGrass(g);
    drawGrassChange(g);
    drawTrees(g);
    var P = match.players;
    P.forEach(function (p) { drawHeadgear(g, p); });
    drawSparkles(g, vis, t);
    drawRoamers(g, vis, t);
    drawFoes(g, t);
    drawTunnels(g, t, now);
    P.forEach(function (p) { drawCage(g, p, t, now); });
    P.forEach(function (p) { drawOutMiner(g, p, t, now); });
    drawFx(g);
    drawWeather(g, t);
    drawLighting(g, vis, t);
    drawSpeed(g, dt);
    if (atHome) return vis;
    if (match.blend && match.blend.home) {   // the home screen's touches fade as the camera glides down
      var hk = 1 - clamp((now - match.blend.at) / match.blend.dur, 0, 1);
      drawAmbient(g, hk); drawHomeDeco(g, hk, vis);
    }
    P.forEach(function (p) { drawNameTag(g, p); });
    drawPops(g);
    P.forEach(function (p) { drawOffscreen(g, p); });
    drawGauge(g);
    drawBanner(g);
    drawShows(t);
    drawDanger(t);
    drawLantern(g, t);
  }

  /* ================= 8b. Home: the world at the surface, behind the menu ================= */
  /*
    The menu sits over the same world a match is played in: this visit's weather, the
    headframes, both cages waiting at the top. Picking a mode hands that world to the match,
    so nothing cuts. Coming back, the cages ride up to the surface, and the weather changes
    (the old world fades into a fresh one).
  */
  var home = null, fade = null, glowKey = null, glowA = { daily: 0, ranked: 0, quick: 0, friends: 0 };
  var HILLS = 64;   // world pixels above the grass the mountains reach: the tagline stays above them
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function homeCam() { return -Math.round(PH * 0.52); }
  // A stand-in "match" with no round, just two miners waiting in their cages.
  function makeHome(newWeather, crossfade) {
    if (crossfade && world) snapshot();
    if (newWeather && window.MinedDay && MinedDay.reroll) MinedDay.reroll();
    world = makeWorld((Math.random() * 1e9) | 0); world.fresh = true;
    WXT = null; if (newWeather) RAINBOW = null;
    applyWeather(); tiles.clear(); weatherLine();
    var m = { id: -1, home: true, local: false, round: null, state: 'home', t: 0, fx: [], pops: [], shows: [], streaks: [], flash: 0, shake: 0, banner: null };
    m.players = [makePlayer(0, '', false), makePlayer(1, '', true)];
    home = { m: m, rise: null };
  }
  // After a match: keep drawing it while the cages come back up, then change the weather.
  function resurface(old) {
    old.state = 'home'; old.round = null; old.banner = null; old.shows = []; old.pops = []; old.flash = 0; old.shake = 0; old.quake = 0;
    old.players.forEach(function (p) { p.mOut = false; p.dropDur = 0; p.vdrop = 0; p.vel = 0; p.rise0 = p.s; p.jamUntil = 0; });
    home = { m: old, rise: { at: performance.now(), dur: REDUCED ? 1 : 1700 + Math.min(1300, old.players[0].s * 2), from: camY } };
  }
  function snapshot(quick) {   // quick: a short blend (pressing for new weather while it's still changing)
    var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    c.getContext('2d').drawImage(cv, 0, 0);
    fade = { img: c, at: performance.now(), dur: REDUCED || quick ? 300 : 1400 };
  }
  function drawHome(now, dt) {
    var saved = match, seen = mouse.seen, m = home.m;
    match = m; mouse.seen = false;   // the lantern cursor is for underground; the menu has a normal pointer
    try {
      m.t += dt;
      camX = -Math.floor(PW / 2);
      var R = home.rise;
      if (R) {
        var k = clamp((now - R.at) / R.dur, 0, 1), e = k * k * k * (k * (k * 6 - 15) + 10);
        camY = Math.round(lerp(R.from, homeCam(), e));
        m.players.forEach(function (p) { p.s = lerp(p.rise0, 0, e); p.vel = 0; });
        if (k >= 1) { makeHome(true, true); match = home.m; m = home.m; camY = homeCam(); }
      } else camY = homeCam();
      if (PARALLAX) { parallax(dt); camX -= PAR[5][0]; camY -= PAR[5][1]; } else PAR = null;
      updateAmbient(dt, m);
      updateEffects(dt);
      var vis = draw(m.t, now, dt, true), ad = R ? clamp((now - R.at) / R.dur, 0, 1) : 1;
      drawAmbient(pc, ad);
      drawHomeDeco(pc, ad, vis);
      drawGlow(dt);
      if (fade) {
        var fk = clamp((now - fade.at) / fade.dur, 0, 1);
        pc.globalAlpha = 1 - fk; pc.drawImage(fade.img, 0, 0); pc.globalAlpha = 1;
        if (fk >= 1) fade = null;
      }
    } finally { match = saved; mouse.seen = seen; }
  }
  // The menu's hover light: Daily your headframe, Ranked your rival's, Quick Match both cages,
  // With Friends the miners. Soft, on the smooth overlay canvas.
  var GLOW = { daily: '255,210,63', ranked: '190,150,255', quick: '140,196,255', friends: '154,216,122' };
  function drawGlow(dt) {
    for (var k in glowA) { var goal = glowKey === k ? 1 : 0; glowA[k] = REDUCED ? goal : glowA[k] + (goal - glowA[k]) * Math.min(1, dt * 5); }
    for (var key in glowA) {
      var a = glowA[key]; if (a < 0.01) continue;
      var spots = key === 'daily' ? [[SHAFT_X[0], -40, 46]] : key === 'ranked' ? [[SHAFT_X[1], -26, 34]] :
        key === 'quick' ? [[SHAFT_X[0], -12, 30], [SHAFT_X[1], -12, 30]] : [[SHAFT_X[0], -14, 22], [SHAFT_X[1], -14, 22]];
      spots.forEach(function (sp) {
        var x = (sp[0] - camX) * S, y = (sp[1] - camY) * S, r = sp[2] * S;
        var gr = ox.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(' + GLOW[key] + ',' + (0.32 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + GLOW[key] + ',0)');
        ox.fillStyle = gr; ox.fillRect(x - r, y - r, r * 2, r * 2);
      });
    }
  }
  makeHome(false);

  /* ================= 8c. Depth: the sky in layers, parallax, and the home screen's underground ================= */
  /*
    The sky is drawn behind the tiles in layers, far to near: the sky itself with
    its sun (or moon), small hazy clouds by the horizon, pale far mountains,
    bigger crisper clouds up high, then darker near hills. The tiles keep only
    what's nearest (trees, sheds, headframes, the ground) and leave the sky
    see-through. A match shows the same sky.
    At home the layers shift with the mouse, near ones most (parallax), and the
    underground gets three depth bands, a few cave pockets, daylight down the
    shafts and a glow on the deeper ores. Those home-only touches fade out as
    the camera glides into a match.
    It's all scenery: nothing here touches the game.
  */
  var BD = null, HD = null, PAR = null, par = { x: 0, y: 0, tx: 0, ty: 0 };
  var PARALLAX = !REDUCED && !(window.matchMedia && matchMedia('(hover: none), (pointer: coarse)').matches);
  // How far each layer may move either way, in screen pixels: sky, far clouds, mountains, near clouds, hills, the world.
  var PAR_PX = [3, 5, 8, 13, 18, 26], PAR_M = 40;   // PAR_M: spare world pixels at the backdrop layers' edges
  if (PARALLAX) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      par.tx = clamp(e.clientX / (VW || 1) * 2 - 1, -1, 1); par.ty = clamp(e.clientY / (VH || 1) * 2 - 1, -1, 1);
    });
    document.addEventListener('mouseleave', function () { par.tx = 0; par.ty = 0; });
  }
  function parallax(dt) {
    var k = 1 - Math.exp(-dt * 3.5);   // eases in and settles softly
    par.x += (par.tx - par.x) * k; par.y += (par.ty - par.y) * k;
    PAR = PAR_PX.map(function (px) { return [-Math.round(par.x * px / S), -Math.round(par.y * px * 0.45 / S)]; });
  }
  // A layer's offset from the world (layer 5), which the camera already carries.
  function lo(i) { return PAR ? [PAR[i][0] - PAR[5][0], PAR[i][1] - PAR[5][1]] : [0, 0]; }
  function mix3(a, b2, t) { return [lerp(a[0], b2[0], t), lerp(a[1], b2[1], t), lerp(a[2], b2[2], t)]; }
  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---- The sky's layers, made once per weather and screen size ----
  function buildBackdrop() {
    var WP = WX, night = !!WX.stars;
    var W = PW + PAR_M * 2, H = PH + 24, XL = -Math.ceil(PW / 2) - PAR_M, YT = -PH - 8;   // column 0 is world x XL, row 0 is world y YT
    var warm = WP.warm == null ? 0.3 : WP.warm, sunK = WP.sun == null ? 1 : WP.sun, starP = 0.006 * (WP.starK == null ? 1 : WP.starK);
    var WARM = night ? [70, 86, 140] : [255, 222, 176];
    function skyAt(y) {   // the sky's colour at world height y: a soft gradient, warmer by the horizon
      var c = mix3(SKY0, SKY1, Math.pow(clamp((y + 210) / 210, 0, 1), 0.85)), u = clamp((y + 150) / 150, 0, 1);
      return mix3(c, WARM, Math.pow(u, 1.6) * warm);
    }
    var HOR = skyAt(0);
    function put(d, x, y, c, a) {
      var i = x - XL, j = y - YT; if (i < 0 || i >= W || j < 0 || j >= H) return;
      var q = (j * W + i) * 4; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = a;
    }
    function layer(paint) { var c = canvasOf(W, H), g2 = c.getContext('2d'), im = g2.createImageData(W, H); paint(im.data); g2.putImageData(im, 0, 0); return c; }

    // 0. The sky, with stars at night (about a third of them twinkle, so those are drawn each frame instead).
    var stars = [];
    var sky = layer(function (d) {
      for (var y = YT; y < YT + H; y++) {
        var c = skyAt(Math.min(y, 0));
        for (var x = XL; x < XL + W; x++) {
          var st = night && y < -60 && hash(x, y, 404) < starP ? 0.55 + hash(x, y, 405) * 0.45 : 0;
          if (st && hash(x, y, 406) < 0.35 && stars.length < 160) { stars.push([x, y, st, hash(x, y, 407) * 6.3, 0.6 + hash(x, y, 408) * 1.6]); st = 0; }
          put(d, x, y, st ? mix3(c, WHITE, st) : c, 255);
        }
      }
    });
    // The sun (the moon at night) is drawn each frame as it drifts across the sky (drawSuns); this is how bright it is.
    var side = hash(world.seed, 3, 17) < 0.5 ? -1 : 1;
    var sun = { R: night ? 5 : 7, night: night, k: sunK > 0.02 ? sunK : 0, side: side };

    // 1 and 3. Clouds: each a heap of round puffs (bigger in the middle, a few more on top of the big ones),
    // flat underneath, lit from the sun's side: a bright rim, soft creases where one puff sits in front of
    // another, and a cool shaded belly (heavy and dark in wet weather). Four or five tones, dithered.
    // Each is its own little sprite so it can drift (drawClouds); they fade out before the logo (CALM).
    var heavy = clamp((0.6 - CLOUDS) * 7, 0, 1), LX = side * 0.45, LY = -0.89;
    function clouds(bands, P, wr, hr, haze, crisp, speed) {
      var col = mix3(CLOUD, HOR, haze), L0 = XL - 140, span = W + 280, out = [];
      var hi = mix3(col, mix3(WHITE, HOR, haze), crisp ? 0.55 : 0.3);
      var mid = mix3(col, mix3(SKY0, SKY1, 0.5), 0.22 + heavy * 0.1);
      var low = mix3(mix3(col, SKY0, 0.5 + heavy * 0.15), [24, 26, 40], 0.12 + heavy * 0.3);
      var deep = mix3(low, [16, 18, 30], 0.2 + heavy * 0.25);
      var PAL = [deep, low, mid, col, hi];
      bands.forEach(function (bd) {
        var cy0 = bd[0], off = bd[1], cw = bd[2], salt = bd[3];
        for (var n = Math.floor((L0 + off) / cw); n <= Math.floor((L0 + span + off) / cw); n++) {
          if (hash(n, salt, 91) >= P) continue;
          var w = wr[0] + Math.floor(hash(n, salt, 92) * wr[1]), h = hr[0] + Math.floor(hash(n, salt, 93) * hr[1]);
          var cx = n * cw - off + Math.floor(cw * 0.2 + hash(n, salt, 94) * cw * 0.6), cy = cy0 + Math.floor((hash(n, salt, 95) - 0.5) * 8);
          var hw = w * 2, np = crisp ? 4 + Math.floor(w / 6) : 3 + Math.floor(w / 3), spread = hw * (crisp ? 0.7 : 0.75), puffs = [], i, u, r;
          for (i = 0; i < np; i++) {   // a row of puffs, biggest in the middle, overlapping
            u = i / (np - 1);
            r = h * (crisp ? 0.8 + 1.0 * Math.sin(Math.PI * (0.1 + 0.8 * u)) : 1 + 0.8 * Math.sin(Math.PI * u)) * (0.85 + hash(n, salt * 13 + i, 96) * 0.35);
            puffs.push({ x: (u - 0.5) * 2 * spread + (hash(n, salt * 13 + i, 97) - 0.5) * hw * 0.1, y: -r * (crisp ? 0.5 : 0.35) + (hash(n, salt * 13 + i, 98) - 0.5) * 2, r: r });
          }
          if (crisp) for (i = 0; i <= Math.floor(np / 2); i++) {   // a second row piled on top: the cauliflower head
            r = h * (0.8 + hash(n, salt * 17 + i, 99) * 0.5);
            puffs.push({ x: (hash(n, salt * 17 + i, 100) - 0.5) * hw * 0.8, y: -h * 1.1 - hash(n, salt * 17 + i, 101) * h * 0.4, r: r });
          }
          var base = Math.round(h * 0.4), x0 = 1e9, x1 = -1e9, y0 = 1e9;
          puffs.forEach(function (p) { x0 = Math.min(x0, p.x - p.r); x1 = Math.max(x1, p.x + p.r); y0 = Math.min(y0, p.y - p.r); });
          x0 = Math.floor(x0) - 1; x1 = Math.ceil(x1) + 1; y0 = Math.floor(y0) - 1;
          var cwid = x1 - x0 + 1, chei = base - y0 + 2;
          var c = canvasOf(cwid, chei), g2 = c.getContext('2d'), im = g2.createImageData(cwid, chei), d = im.data;
          for (var yy = y0; yy <= base; yy++) for (var xx = x0; xx <= x1; xx++) {
            var best = -1e9, dom = null, j, p, dep;
            for (j = 0; j < puffs.length; j++) { p = puffs[j]; dep = p.r - Math.hypot(xx - p.x, yy - p.y); if (dep > best) { best = dep; dom = p; } }
            if (best <= 0) continue;
            var nx = (xx - dom.x) / dom.r, ny = (yy - dom.y) / dom.r, lit = nx * LX + ny * LY, v = (yy - y0) / (base - y0);
            var tone = 0.58 + 0.36 * lit - (0.5 + heavy * 0.35) * v * v + Math.min(0.12, best / dom.r * 0.2);
            for (j = 0; j < puffs.length; j++) {   // a crease just below a puff that sits in front
              p = puffs[j]; if (p === dom || p.y >= dom.y) continue;
              dep = p.r - Math.hypot(xx - p.x, yy - p.y);
              if (dep > -1.4 && dep <= 0) { tone -= 0.16; break; }
            }
            if (best < 1.3 && lit > 0.15) tone += 0.3;   // the bright rim facing the sun
            if (yy >= base) tone -= 0.12;                 // the flat underside
            var lv = clamp(Math.round(tone * 4 + (bay(xx, yy) - 0.5) * 0.9), crisp ? 0 : 1, 4), cc = PAL[lv];
            var q = ((yy - y0) * cwid + (xx - x0)) * 4;
            d[q] = cc[0]; d[q + 1] = cc[1]; d[q + 2] = cc[2];
            d[q + 3] = 255 * (crisp ? (yy >= base && ((xx + yy) & 1) ? 0.8 : 0.97) : 0.42 + lv * 0.07);
          }
          g2.putImageData(im, 0, 0);
          out.push({ c: c, x: cx, y: cy + y0, w: w, ox: -x0 });
        }
      });
      return { clouds: out, L0: L0, span: span, speed: speed };
    }
    var farClouds = clouds([[-76, 0, 44, 1], [-98, 19, 52, 2]], clamp((0.9 - CLOUDS) * 1.6, 0.15, 0.55), [5, 7], [2, 2], 0.45, false, 0.6);
    var nearClouds = clouds([[-142, 23, 112, 3], [-190, 47, 124, 4]], clamp((0.86 - CLOUDS) * 1.4, 0.12, 0.45), [20, 18], [6, 4], 0, true, 1.6);

    // 2. Far mountains: pale blue-grey, fading into the haze toward their feet.
    var FAR = mix3(MOUNT, [138, 152, 176], 0.55), CAPC = mix3(CAP, [190, 202, 222], 0.3);
    var mountains = layer(function (d) {
      for (var x = XL; x < XL + W; x++) {
        var mh = mountH(x), lit = mountH(x + 1) > mh ? 1.06 : 0.94;
        for (var y = Math.ceil(-mh); y < YT + H; y++) {
          var up = clamp(-y / mh, 0, 1), base = y < -mh + 3 && mh > 44 ? CAPC : FAR;
          put(d, x, y, mix3([base[0] * lit, base[1] * lit, base[2] * lit], skyAt(Math.min(y, 0)), 0.38 + (1 - up) * 0.32), 255);
        }
      }
    });

    // 4. Near hills: darker and richer, with a few small pines along the top.
    var hc = HILL, m = (hc[0] + hc[1] + hc[2]) / 3, NEAR = mix3([m + (hc[0] - m) * 1.25, m + (hc[1] - m) * 1.25, m + (hc[2] - m) * 1.25], HOR, 0.1);
    NEAR = [NEAR[0] * 0.86, NEAR[1] * 0.86, NEAR[2] * 0.86];
    function nh(x) { return 9 + noise(x / 34, 4.1, 6) * 22 + (noise(x / 11, 1.3, 6) - 0.5) * 4; }
    var hills = layer(function (d) {
      var x, y;
      for (x = XL; x < XL + W; x++) {
        var h = nh(x);
        for (y = Math.ceil(-h); y < YT + H; y++) {
          var k = y < -h + 1.5 ? 1.18 : (hash(x, y, 7) < 0.5 ? 1 : 0.93) * (1 - Math.min(0.15, (y + h) / 80));
          put(d, x, y, [Math.min(255, NEAR[0] * k), Math.min(255, NEAR[1] * k), Math.min(255, NEAR[2] * k)], 255);
        }
      }
      var TREE = mix3([PINE[0] * 0.75, PINE[1] * 0.75, PINE[2] * 0.75], HOR, 0.15);
      for (var tg = Math.floor(XL / 7); tg <= Math.ceil((XL + W) / 7); tg++) {
        if (hash(tg, 9, 33) > 0.35) continue;
        var tcx = tg * 7 + 3, th = 3 + Math.floor(hash(tg, 10, 33) * 4), base = Math.round(-nh(tcx)) + 1;
        for (var ty = 0; ty < th; ty++) { var half = Math.floor(ty * 0.45); for (x = tcx - half; x <= tcx + half; x++) put(d, x, base - th + ty, TREE, 255); }
      }
    });
    return { pw: PW, ph: PH, xl: XL, yt: YT, w: W, h: H, top: 'rgb(' + SKY0.map(Math.round).join(',') + ')', stars: stars, sun: sun, wx: WX,
      grass: [GRASS, GRASS_D], pine: PINE, layers: [sky, farClouds, mountains, nearClouds, hills] };
  }
  // Drawn first, behind the tiles, whenever any sky is on screen. T: the clock for drifting and twinkling (still with reduced motion).
  // While the weather is changing (8e) the old sky is drawn first and the new one comes in over it, layer by layer.
  function drawBackdrop(g, t, T) {
    if (camY > 16) return;
    if (!BD || BD.pw !== PW || BD.ph !== PH) BD = buildBackdrop();
    var X = WXT, k = WK, O = X ? X.bd : null, mv = !!O && !X.still, dir = wdir(WX);   // (the old layers still fit well enough if the window was resized meanwhile)
    var aSky = O ? fast(k, 0, 0.8) : 1, aLand = O ? fast(k, 0.02, 0.85) : 1;   // (fast at first, so a press shows at once)
    var aOut = O ? 1 - (mv ? ramp(k, 0.35, 0.85) : fast(k, 0, 0.7)) : 0, aIn = O ? fast(k, 0, mv ? 0.45 : 0.85) : 1;   // (moving fronts stay solid)
    // A front: the old clouds blow away downwind, faster and faster, as the new ones sweep in from upwind.
    var sOut = mv ? dir * k * (1 + k) * 0.5 * PW * 0.8 : 0, sIn = mv ? -dir * (1 - k) * (1 - k) * PW * 0.8 : 0;
    var tw = (O && O.wx.tornado ? 1 - fast(k, 0, 0.6) : 0) + (WX.tornado ? (O ? fast(k, 0.05, 0.95) : 1) : 0);   // how much tornado weather
    if (camY < BD.yt + 4) {
      g.fillStyle = O ? O.top : BD.top; g.fillRect(0, 0, PW, BD.yt - camY + 4);
      if (O) { g.globalAlpha = aSky; g.fillStyle = BD.top; g.fillRect(0, 0, PW, BD.yt - camY + 4); g.globalAlpha = 1; }
    }
    function lay(B, i, o, a, shift) {
      var L = B.layers[i];
      if (L.clouds) { drawClouds(g, L, o, T, B.wx, shift, a); return; }
      if (a <= 0.004) return;
      g.globalAlpha = a; g.drawImage(L, B.xl - camX + o[0], B.yt - camY + o[1]); g.globalAlpha = 1;
      if (i === 0) B.stars.forEach(function (st) {   // twinkling stars, each at its own pace
        var sa = a * st[2] * (REDUCED ? 0.7 : 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(T * st[4] + st[3])));
        g.fillStyle = 'rgba(255,255,255,' + sa.toFixed(2) + ')'; g.fillRect(st[0] - camX + o[0], st[1] - camY + o[1], 1, 1);
      });
    }
    for (var i = 0; i < 5; i++) {
      var o = lo(i), far = i === 1 ? 0.55 : 1, land = i === 2 || i === 4;
      if (O) lay(O, i, o, i === 0 || land ? 1 : aOut, sOut * far);
      lay(BD, i, o, !O ? 1 : i === 0 ? aSky : land ? aLand : aIn, sIn * far);
      if (i === 0) drawSuns(g, o, O, aSky);
      if (i === 1) {   // the aurora hangs in front of the far clouds, behind the mountains
        var at = REDUCED ? 0 : t;
        if (O && O.wx.aurora) { g.globalAlpha = 1 - fast(k, 0, 0.4); drawAurora(g, at); }
        if (WX.aurora) { g.globalAlpha = O ? fast(k, 0.05, 1) : 1; drawAurora(g, at); }
        g.globalAlpha = 1;
      }
      if (i === 2) drawRainbow(g, o);
      if ((i === 2 || i === 3) && tw > 0.004) drawTwisters(g, REDUCED ? 0 : t, i - 2, tw, o);   // far twisters before the mountains, nearer ones behind the hills
    }
  }
  // A layer of clouds drifting with its weather's wind (far ones slowest), wrapping round off-screen; each fades out near the logo.
  // Each layer keeps its own drift, so a change of wind never makes a cloud jump. shift and a: a front passing (8e).
  function drawClouds(g, L, o, T, W, shift, a) {
    if (L.lt == null) { L.lt = T; L.run = 0; }
    var dt = clamp(T - L.lt, 0, 0.1), windy = W.gusts || W.key === 'windy'; L.lt = T;
    L.run += dt * L.speed * (windy ? 3 : 1) * (W.gusts ? gustK(T) : 1) * wdir(W);
    if (a <= 0.004) return;
    L.clouds.forEach(function (cl) {
      var cx = L.L0 + mod(cl.x - L.L0 + L.run, L.span) + shift, fade = clamp((Math.abs(cx) - cl.w * 1.6 - CALM) / 24, 0, 1) * a;
      if (fade <= 0.004) return;
      var sx = Math.round(cx - cl.ox - camX + o[0]);
      if (sx > PW || sx + cl.c.width < 0) return;
      g.globalAlpha = Math.min(1, fade);
      g.drawImage(cl.c, sx, cl.y - camY + o[1]); g.globalAlpha = 1;
    });
  }

  /* ================= 8e. Changing the weather ================= */
  /*
    Each weather keeps its own sky: meteor showers and northern lights are at night, the rest by day.
    The sun (or the moon) drifts slowly across the sky, over the mine and back, but never sets.
    The weather button changes the weather over smoothly instead of cutting:
    - a front comes through: the old clouds blow off downwind as the new ones sweep in.
    - rain and snow thin out a drop at a time, the new kind starts as a few and builds up;
      snow settles on the grass a pixel at a time (and melts the same way); fog and haze roll in.
    - a storm opens with a first big strike, a twister touches down (and lifts back up),
      and when rain clears to sunshine a rainbow comes out for a little while.
    With reduced motion the sun holds still, and a change is a short, still cross-fade.
  */
  var WXT = null, WK = 1, RAINBOW = null, DS = null;
  var DRIFT = 420000, DRIFT0 = Math.random();   // ms for the sun to go across and back; where it starts
  // th: the sun's (or moon's) angle on its path; nk: how dark it is (0 day, 1 night), while changing too.
  function dayState(now) {
    var u = DRIFT0 + (REDUCED ? 0 : now / DRIFT);
    return { th: Math.PI / 2 + 1.1 * Math.sin(u * Math.PI * 2), nk: WXT ? lerp(WXT.wx.stars ? 1 : 0, WX.stars ? 1 : 0, fast(WK, 0, 0.85)) : WX.stars ? 1 : 0 };
  }
  function ramp(k, a, b) { return smooth(clamp((k - a) / (b - a), 0, 1)); }
  // The same, but quick at first and settling gently (ease-out): a change of weather answers the button at once.
  function fast(k, a, b) { var u = 1 - clamp((k - a) / (b - a), 0, 1); return 1 - u * u * u; }
  function wdir(W) { var f = W.fall && W.fall[W.fall.length - 1]; return f && f.drift ? (f.drift > 0 ? 1 : -1) : 1; }
  function setWeather(key) {
    if (!window.MinedDay || !MinedDay.choose || !world || !home) return;
    if (WX.key === key && !WXT) return;
    if (WXT) snapshot(true);
    if (!BD || BD.pw !== PW || BD.ph !== PH) BD = buildBackdrop();
    var from = BD, before = WX;
    MinedDay.choose(key); applyWeather(); weatherLine();   // (no repainting the ground: the grass is its own strip, drawGrass)
    WXT = { bd: from, wx: before, at: performance.now(), dur: REDUCED ? 500 : 2000, still: REDUCED };
    var wasWet = !!(before.puddles || before.key === 'hail' || before.key === 'ice');
    RAINBOW = !REDUCED && wasWet && !WX.fall && !WX.stars && (WX.sun || 0) >= 0.9 ? { at: WXT.at + WXT.dur * 0.45 } : null;
  }
  function wxStep(now) {
    if (WXT && now - WXT.at >= WXT.dur) WXT = null;
    WK = WXT ? clamp((now - WXT.at) / WXT.dur, 0, 1) : 1;
    DS = dayState(now);
  }
  // How dark it is (0 day, 1 night) and how much light comes down the shafts, while changing too.
  function nightK() { return DS ? DS.nk : WX.stars ? 1 : 0; }
  function liteOf(W) { return W.stars ? 0.5 : 0.35 + Math.min(1, W.sun == null ? 1 : W.sun) * 0.65; }
  function skyLite() { return WXT ? lerp(liteOf(WXT.wx), liteOf(WX), fast(WK, 0, 0.85)) : liteOf(WX); }

  // The sun or moon: a soft glow and a pixel disc (the moon a crescent). red: how far into a sunset (or sunrise) it is.
  function drawSun(g, x, y, R, night, a, red, o) {
    if (a <= 0.01) return;
    var sx = Math.round(x - camX + o[0]), sy = Math.round(y - camY + o[1]), aa = Math.min(1, a), Ri = Math.round(R);
    var gc = night ? [200, 214, 255] : mix3([255, 236, 190], [255, 128, 60], red), gR = R * (9 + red * 8), cs = 'rgba(' + gc.map(Math.round).join(',') + ',';
    var gr = g.createRadialGradient(sx, sy, 0, sx, sy, gR);
    gr.addColorStop(0, cs + (aa * (0.42 + red * 0.22)).toFixed(3) + ')'); gr.addColorStop(0.35, cs + (aa * (0.15 + red * 0.14)).toFixed(3) + ')'); gr.addColorStop(1, cs + '0)');
    g.fillStyle = gr; g.fillRect(sx - gR, sy - gR, gR * 2, gR * 2);
    var dc = night ? [238, 242, 255] : mix3([255, 248, 224], [255, 110, 50], red), da = (night ? Math.min(0.95, 0.12 + aa * 0.9) : Math.min(1, 0.35 + aa * 0.65)) * clamp(a / 0.12, 0, 1);
    g.fillStyle = 'rgba(' + dc.map(Math.round).join(',') + ',' + da.toFixed(3) + ')';
    for (var dy = -Ri; dy <= Ri; dy++) for (var dx = -Ri; dx <= Ri; dx++) {
      if (dx * dx + dy * dy > Ri * Ri + Ri * 0.6) continue;
      if (night && (dx - 3) * (dx - 3) + (dy + 1) * (dy + 1) <= Ri * Ri * 0.75) continue;   // the moon is a crescent
      g.fillRect(sx + dx, sy + dy, 1, 1);
    }
  }
  // Where the sun (or moon) is at angle th on its path: a wide arc over the mine, well clear of the mountains.
  function skyPos(th) {
    var XR = Math.min(PW / 2 - 24, Math.max(CALM + 50, PW * 0.36)), x = -Math.cos(th) * XR;
    var hz = 4 - mountH(Math.round(x)), YR = Math.max(40, -homeCam() - 30 + hz);
    return { x: x, y: hz - Math.sin(th) * YR };
  }
  // The sun (or the moon), drawn behind the clouds and mountains. Changing between a day and a night weather,
  // one fades out as the other comes; otherwise it brightens or dims as the clouds open or close.
  function drawSuns(g, o, O, aSky) {
    var P = skyPos(DS.th), S1 = BD.sun, S0 = O && O.sun;
    if (S0 && !!S0.night !== !!S1.night) {
      drawSun(g, P.x, P.y, S0.R, S0.night, S0.k * (1 - aSky), 0, o);
      drawSun(g, P.x, P.y, S1.R, S1.night, S1.k * aSky, 0, o);
      return;
    }
    drawSun(g, P.x, P.y, S1.R, S1.night, S0 ? lerp(S0.k, S1.k, aSky) : S1.k, 0, o);
  }
  // After rain clears to sunshine: a rainbow on the far side from the sun, in front of the mountains, for a little while.
  function drawRainbow(g, o) {
    if (!RAINBOW) return;
    var u = (performance.now() - RAINBOW.at) / 1000;
    if (u > 22 || !BD.sun.k || BD.sun.night) { if (u > 22) RAINBOW = null; return; }
    var a = clamp(u / 3.5, 0, 1) * (1 - clamp((u - 15) / 7, 0, 1));
    if (a <= 0.004) return;
    var R0 = Math.round(Math.min(110, PW * 0.3)), cx = (skyPos(DS.th).x > 0 ? -1 : 1) * (CALM + R0 * 0.8) - camX + o[0], cy = 30 - camY + o[1];
    var cols = ['255,70,70', '255,150,50', '255,228,70', '90,215,100', '70,150,255', '95,85,220', '165,95,225'];
    g.lineWidth = 1.2;
    for (var b = 0; b < 7; b++) {
      g.strokeStyle = 'rgba(' + cols[b] + ',' + (0.22 * a).toFixed(3) + ')';
      g.beginPath(); g.arc(cx, cy, R0 - b * 1.2, Math.PI, Math.PI * 2); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,' + (0.06 * a).toFixed(3) + ')'; g.lineWidth = 6;   // a faint brighter sky inside the bow
    g.beginPath(); g.arc(cx, cy, R0 - 11, Math.PI, Math.PI * 2); g.stroke();
  }
  // Snow settling on the grass a pixel at a time (or melting, or the grass darkening for night): the old grass, drawn
  // over the new tiles, goes away bit by bit.
  function drawGrassChange(g) {
    if (!WXT || camY > 4) return;
    var F = WXT.bd, k = WK, patchy = !!(WXT.wx.snowy || WXT.wx.icy) !== !!(WX.snowy || WX.icy);
    var cover = patchy ? fast(k, 0.03, 0.95) : fast(k, 0, 0.85);
    if (cover >= 1) return;
    var c0 = [css(F.grass[0], 1.15), css(F.grass[0], 1), css(F.grass[1], 1.15), css(F.grass[1], 1), css(F.grass[1], 0.75)];
    if (!patchy) g.globalAlpha = 1 - cover;
    for (var x = camX; x < camX + PW; x++) {
      if (nearShaft(x)) continue;
      var gy = groundY(x);
      for (var d = 0; d < 3; d++) {
        var y = gy + d, b = bay(x, y);
        if (patchy && hash(x, y, 515) < cover) continue;
        var c = d < 2 ? (b < 0.5 ? c0[d] : c0[2 + d]) : (b < 0.5 ? c0[4] : null);
        if (c) { g.fillStyle = c; g.fillRect(x - camX, y - camY, 1, 1); }
      }
    }
    g.globalAlpha = 1;
  }

  // ---- The home screen's underground, made once per world and screen size ----
  function glowSprite(rgb3) {
    var c = canvasOf(32, 32), g2 = c.getContext('2d'), gr = g2.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(' + rgb3 + ',.55)'); gr.addColorStop(0.4, 'rgba(' + rgb3 + ',.18)'); gr.addColorStop(1, 'rgba(' + rgb3 + ',0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, 32, 32); return c;
  }
  var GLOW_ORE = glowSprite('255,196,120'), GLOW_GEM = glowSprite('170,150,255');
  function buildHomeDeco() {
    var cy = homeCam(), cx = -Math.floor(PW / 2), D = PH + cy;   // D: how deep the underground goes on screen at home
    // Where the menu buttons sit, in world pixels: kept calm (no pockets or glows behind them).
    var el = document.getElementById('home-menu'), r = el && el.getBoundingClientRect();
    var mm = PARALLAX ? Math.ceil(PAR_PX[5] / S) + 6 : 6, menu = r && r.width ? { x0: r.left / S + cx - mm, x1: r.right / S + cx + mm, y0: r.top / S + cy - 6 } : { x0: -170, x1: 170, y0: Math.round(D * 0.25) };
    var b1 = Math.round(D * 0.3), b2 = Math.round(D * 0.62);

    // A few cave pockets in solid rock, out from behind the menu: a dark back wall and a lighter rim.
    var W = PW + 24, H = D + 24, XL = cx - 12, pk = canvasOf(W, H), pg = pk.getContext('2d'), im = pg.createImageData(W, H), d = im.data;
    var tun = [], band, si;
    for (band = 0; band <= Math.ceil(H / BAND) + 1; band++) for (si = 0; si < 2; si++) { var tn = sideTunnel(si, band); if (tn) tun.push(tn); }
    function rock(x, y) { return openType(x, y, { items: tun, hit: -1 }) === ROCK; }
    function px4(x, y, c, a) {
      var i = x - XL; if (i < 0 || i >= W || y < 0 || y >= H) return;
      var q = (y * W + i) * 4; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = a * 255;
    }
    var made = 0, sd = world.seed;
    [-1, 1].forEach(function (side) {
      [b1 * 0.55, (b1 + b2) / 2, (b2 + D) / 2].forEach(function (yc, n) {
        if (made >= 4) return;
        for (var a = 0; a < 8; a++) {
          var rx = 9 + Math.floor(hash(n, a, sd + side) * 9), ry = Math.round(rx * 0.5);
          var x = side * Math.round(60 + hash(a, n, sd + 7 + side) * Math.max(0, PW / 2 - 66 - rx));
          var y = Math.round(yc + (hash(n, a, sd + 9 + side) - 0.5) * 16), ok = y - ry >= 10;
          if (ok && x + rx > menu.x0 && x - rx < menu.x1 && y + ry > menu.y0) ok = false;
          for (var yy = y - ry - 3; ok && yy <= y + ry + 3; yy += 2) for (var xx = x - rx - 3; xx <= x + rx + 3; xx += 2) if (!rock(xx, yy)) { ok = false; break; }
          if (!ok) continue;
          for (yy = y - ry - 1; yy <= y + ry + 1; yy++) for (xx = x - rx - 1; xx <= x + rx + 1; xx++) {
            var dx = xx - x, dy = yy - y, e = oval(dx, dy, rx, ry) + (noise(xx / 4, yy / 4, 31) - 0.5) * 0.35;
            if (e >= 1) continue;
            if (e > 0.74) px4(xx, yy, [255, 236, 206], dy > 0 ? 0.2 : 0.09);                       // the rim catches the light, the lower lip most
            else if (hash(xx, yy, 32) < 0.04) px4(xx, yy, [40, 30, 44], 0.75);                    // a few specks on the far wall
            else px4(xx, yy, [12, 7, 16], dy < 0 && e > 0.45 ? 0.9 : 0.74 - (dy / ry) * 0.08);    // the back wall, darkest under the top edge
          }
          made++; break;
        }
      });
    });
    pg.putImageData(im, 0, 0);

    var x, y;

    // For the ambient life (8d): cave floors to walk and fly along, and ceilings to drip from, all clear of the menu.
    var yMax = Math.min(Math.round(menu.y0) - 3, D - 4), floorAt = {}, ceil = [];
    for (x = XL + 8; x < XL + W - 8; x++) {
      if (Math.abs(x - SHAFT_X[0]) <= SHW + 2 || Math.abs(x - SHAFT_X[1]) <= SHW + 2) continue;
      var under = x > menu.x0 && x < menu.x1, wasRock = true, roof = -1;
      for (y = 2; y <= yMax + 1; y++) {
        var rk = rock(x, y);
        if (!rk && wasRock) roof = y;
        if (rk && !wasRock && roof > 0) {   // y - 1 is the cave floor here, roof its ceiling
          var fl = y - 1;
          if (floorAt[x] == null && fl - roof >= 11 && !(under && fl > menu.y0 - 12)) floorAt[x] = fl;
          if (roof > 3 && fl - roof >= 8 && fl - roof <= 44 && !(under && fl > menu.y0 - 4)) ceil.push([x, roof, fl]);
        }
        wasRock = rk;
      }
    }
    var runs = [], cur = null;
    for (x = XL + 8; x < XL + W - 8; x++) {
      var f = floorAt[x];
      if (f != null && cur && Math.abs(f - cur.ys[cur.ys.length - 1]) <= 2) cur.ys.push(f);
      else { if (cur && cur.ys.length >= 22) runs.push(cur); cur = f != null ? { x0: x, ys: [f] } : null; }
    }
    if (cur && cur.ys.length >= 22) runs.push(cur);
    runs.sort(function (p1, p2) { return p2.ys.length - p1.ys.length; });
    var drips = [];
    ceil.forEach(function (c) {
      if (drips.length < 5 && hash(c[0], c[1], sd + 50) < 0.08 && drips.every(function (o2) { return Math.abs(o2[0] - c[0]) > 28; })) drips.push(c);
    });

    return { pw: PW, ph: PH, seed: world.seed, xl: XL, pockets: pk, menu: menu, b1: b1, b2: b2,
      beam: Math.max(24, Math.min(Math.round(D * 0.45), Math.round(menu.y0) + 8)),
      runs: runs, drips: drips, cart0: -10, cart1: 12, liftDepth: clamp((menu.y0 - 6) / PXM, 4, 16) };
  }
  // The home screen's underground touches, a = how much (they fade as a match begins).
  function drawHomeDeco(g, a, vis) {
    if (a <= 0.01) return;
    if (!HD || HD.pw !== PW || HD.ph !== PH || HD.seed !== world.seed) HD = buildHomeDeco();
    var top = -camY;   // the grass line on screen
    g.globalAlpha = a; g.drawImage(HD.pockets, HD.xl - camX, top); g.globalAlpha = 1;
    // Daylight (moonlight at night) down the two shafts, fading as it goes deeper.
    var nk = nightK(), lite = skyLite(), lc = mix3([255, 238, 196], [180, 198, 255], nk).map(Math.round).join(',');
    g.globalCompositeOperation = 'lighter';
    SHAFT_X.forEach(function (sx) {
      var x0 = sx - camX, y0 = top, y1 = top + HD.beam;
      for (var l = 0; l < 3; l++) {
        var w = SHW - 2 - l * 3, gr = g.createLinearGradient(0, y0, 0, y1);
        gr.addColorStop(0, 'rgba(' + lc + ',' + (0.13 * lite * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + lc + ',0)');
        g.fillStyle = gr; g.beginPath();
        g.moveTo(x0 - w, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w + 3, y1); g.lineTo(x0 - w - 3, y1); g.closePath(); g.fill();
      }
    });
    // Dust motes floating in the light (above the menu).
    if (AMB && !REDUCED) {
      var mlen = Math.max(8, Math.min(HD.beam, HD.menu.y0 - 4) - 3);
      AMB.motes.forEach(function (mo) {
        var yy = 3 + mod(mo.y0 + AMB.t * mo.sp, mlen), xx = SHAFT_X[mo.si] + mo.bx + Math.sin(AMB.t * 0.5 + mo.ph) * 1.5;
        var al = 0.55 * lite * a * (1 - yy / HD.beam) * Math.min(1, (yy - 3) / 5, (mlen + 3 - yy) / 5);
        if (al <= 0.01) return;
        g.fillStyle = 'rgba(' + lc + ',' + al.toFixed(3) + ')'; g.fillRect(Math.round(xx - camX), Math.round(yy + top), 1, 1);
      });
    }
    // Three depth bands, each darker and cooler: brown dirt, grey stone, blue-purple crystal rock, with a soft fog line between.
    var y1b = top + HD.b1, y2b = top + HD.b2;
    function band(op, col, from, alpha, fade) {
      var gr = g.createLinearGradient(0, from - fade, 0, from + fade);
      gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(1, 'rgba(' + col + ',' + (alpha * a).toFixed(3) + ')');
      g.globalCompositeOperation = op; g.fillStyle = gr; g.fillRect(0, from - fade, PW, PH - from + fade);
    }
    band('multiply', '238,218,196', top + 5, 1, 2);
    band('saturation', '128,128,128', y1b, 0.7, 8);
    band('multiply', '186,188,202', y1b, 1, 8);
    band('color', '84,70,170', y2b, 0.5, 10);
    band('multiply', '150,140,196', y2b, 1, 10);
    g.globalCompositeOperation = 'screen';
    [y1b, y2b].forEach(function (yf) {
      var gr = g.createLinearGradient(0, yf - 9, 0, yf + 9);
      gr.addColorStop(0, 'rgba(160,150,185,0)'); gr.addColorStop(0.5, 'rgba(160,150,185,' + (0.16 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(160,150,185,0)');
      g.fillStyle = gr; g.fillRect(0, yf - 9, PW, 18);
    });
    g.globalCompositeOperation = 'source-over';
    // A faint glow on the ores and crystals in the lower bands (not behind the menu), on the smooth overlay.
    var n = 0, M = HD.menu, gs = 12 * S;
    vis.forEach(function (tile) {
      for (var k = 0; k < tile.spark.length && n < 70; k += 2) {
        var x = tile.spark[k], y = tile.spark[k + 1];
        if (y < HD.b1 || (x > M.x0 && x < M.x1 && y > M.y0)) continue;
        var sx = (x - camX + 0.5) * S, sy = (y - camY + 0.5) * S;
        if (sx < -gs || sy < -gs || sx > VW + gs || sy > VH + gs) continue;
        var pulse = REDUCED ? 0.7 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(AT * (0.5 + hash(x, y, 78) * 0.9) + hash(x, y, 77) * 6.3));   // each at its own pace
        ox.globalAlpha = 0.6 * a * pulse; ox.drawImage(y > HD.b2 ? GLOW_GEM : GLOW_ORE, sx - gs / 2, sy - gs / 2, gs, gs); n++;
      }
    });
    ox.globalAlpha = 1;
  }

  /* ================= 8d. Ambient life: the scenery moving gently ================= */
  /*
    Everywhere the sky shows: clouds drift, stars twinkle, trees sway (more in the
    wind), fog banks roll across the hills, and gusts push the snow sideways.
    On the home screen only: birds now and then, chimney smoke, the wheels idling
    round, a lift trip down a shaft and back, a tiny miner with a head lamp in a
    cave, a cart on the rails between the headframes, drips, an odd bat, dust in
    the shaft light, ore glowing at its own pace, lit windows at night.
    Everything is slow and small, on random timers, and never behind the menu.
    With reduced motion it all holds still and nothing falls or flies.
  */
  var AT = 0, AMB = null;
  // Gusts (blizzard, windy): a clock that runs faster while it blows, so nothing blown along ever jumps back.
  function gustT(t) { return t + 1.2 * Math.sin(t * 0.37) + 1.0 * Math.sin(t * 0.23 + 1); }
  function gustK(t) { return 1 + 0.444 * Math.cos(t * 0.37) + 0.23 * Math.cos(t * 0.23 + 1); }   // how hard it's blowing (0.33 to 1.67)
  function windDir() { return wdir(WX); }
  function behindMenu(x, y) { var M = HD && HD.menu; return !!M && x > M.x0 && x < M.x1 && y > M.y0 - 4; }
  function smooth(k) { return k * k * (3 - 2 * k); }

  // The pines away from the mine, swaying from the trunk up (the top moves most).
  function drawTrees(g) {
    if (camY > 4) return;
    var amp = 0, lean = 0;
    if (!REDUCED) {
      amp = WX.gusts || WX.key === 'windy' ? 1.1 : 0.55;
      if (WX.gusts) lean = windDir() * Math.max(0, gustK(AT) - 0.8) * 1.8;   // a gust bends them over
    }
    var pine = WXT ? mix3(WXT.bd.pine, PINE, fast(WK, 0, 0.85)) : PINE;   // the pines darken for night (or brighten) as the weather changes
    var light = css(pine, 1.35), dark = css(pine, 1), trunk = css(WOOD_D, 1);
    function run(x0, x1, y, off, col) {   // pixels x0..x1 of one row, only away from the mine (|x| > 100)
      if (x0 < 101 && x1 > -101) { if (x1 >= 101) x0 = 101; else if (x0 <= -101) x1 = -101; else return; }
      if (x1 < x0) return;
      g.fillStyle = col; g.fillRect(x0 + off - camX, y - camY, x1 - x0 + 1, 1);
    }
    for (var tg = Math.floor((camX - 12) / 9); tg <= Math.floor((camX + PW + 12) / 9); tg++) {
      if (hash(tg, 1, 5) >= 0.55) continue;
      var tcx = tg * 9 + 4; if (Math.abs(tcx) < 92) continue;
      var th = 9 + Math.floor(hash(tg, 2, 5) * 10), base = groundY(tcx), sw = Math.sin(AT * 1.3 + tg * 0.7) * amp + lean;
      if (base - th - camY > PH || base - camY < 0) continue;
      for (var ty = 0; ty < th; ty++) {
        var y = base - th + ty;
        if (y >= base - 2) { if (Math.abs(tcx) > 100 && y < groundY(tcx)) { g.fillStyle = trunk; g.fillRect(tcx - camX, y - camY, 1, 1); } continue; }
        var off = Math.round(sw * (th - ty) / th), half = ty === 0 ? 0 : Math.floor(ty * 0.38) - ((ty % 4) < 1 ? 1 : 0);
        if (half < 0) continue;
        run(tcx - half, tcx - 1, y, off, light); run(tcx, tcx + half, y, off, dark);
      }
    }
  }

  function makeAmbient() {
    var runs = HD.runs, A = { hd: HD, t: 0, birds: [], nextBirds: rand(4, 10), smoke: [[], []], nextPuff: [rand(0, 1), rand(0, 1)],
      miner: runs[0] ? { run: runs[0], u: rand(0, runs[0].ys.length - 1), dir: Math.random() < 0.5 ? 1 : -1, mode: 'walk', nextDig: rand(2, 6) } : null,
      batRun: runs[1] || runs[0] || null, bat: null, nextBat: rand(12, 30),
      drips: HD.drips.map(function (s2) { return { s: s2, ph: 'wait', next: rand(1, 9), k: 0 }; }),
      lift: { ph: null, next: rand(10, 22) }, cart: { u: 0, dir: 1, wait: rand(1, 3), load: true }, motes: [] };
    for (var si = 0; si < 2; si++) for (var k = 0; k < 7; k++) A.motes.push({ si: si, bx: rand(-SHW + 3, SHW - 3), y0: rand(0, 60), sp: (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 1.6), ph: rand(0, 6) });
    return A;
  }
  // Birds only fly in calm daylight.
  function birdWeather() { return !WX.stars && !WX.lightning && !WX.tornado && ['rain', 'hail', 'blizzard', 'ice', 'sand'].indexOf(WX.key) < 0; }

  function updateAmbient(dt, m) {
    if (!HD) return;
    if (!AMB || AMB.hd !== HD) AMB = makeAmbient();
    if (REDUCED) return;
    var A = AMB, t = (A.t += dt), i;
    // A small flock now and then, low over the hills, under the tagline.
    if (t > A.nextBirds) {
      A.nextBirds = t + rand(10, 20);
      if (birdWeather()) {
        var n = 3 + Math.floor(rand(0, 4)), dir = Math.random() < 0.5 ? 1 : -1, y0 = Math.round(rand(-58, -46)), v = rand(14, 22), x0 = dir > 0 ? camX - 12 : camX + PW + 12;
        for (i = 0; i < n; i++) A.birds.push({ x: x0 - dir * (i * 6 + rand(0, 3)), y: y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 + Math.round(rand(-1, 1)), v: v * rand(0.96, 1.04), dir: dir, ph: rand(0, 6) });
      }
    }
    A.birds = A.birds.filter(function (b) { b.x += b.v * b.dir * dt; return b.dir > 0 ? b.x < camX + PW + 40 : b.x > camX - 40; });
    // Chimney smoke: puffs rise, spread, lean with the wind and fade.
    var wind = windDir() * (WX.gusts || WX.key === 'windy' ? 6 * gustK(AT) : 1.5);
    [-1, 1].forEach(function (side, ci) {
      if (t > A.nextPuff[ci]) { A.nextPuff[ci] = t + rand(0.9, 1.7); if (A.smoke[ci].length < 6) A.smoke[ci].push({ x: side * 75.5, y: -20, age: 0, life: rand(4, 6) }); }
      A.smoke[ci] = A.smoke[ci].filter(function (p) { p.age += dt; p.y -= 4 * dt; p.x += wind * dt + Math.sin(p.age * 1.7 + p.life) * 0.6 * dt; return p.age < p.life; });
    });
    // The tiny miner: walks the cave floor, stops to swing the pick, turns at the ends.
    var M = A.miner;
    if (M) {
      var last = M.run.ys.length - 1;
      if (M.mode === 'walk') {
        M.u += M.dir * 5 * dt;
        if (M.u <= 0 || M.u >= last) { M.u = clamp(M.u, 0, last); M.mode = 'turn'; M.until = t + rand(1.5, 3.5); }
        else if (t > M.nextDig) { M.mode = 'dig'; M.until = t + rand(2.5, 4.5); }
      } else if (t > M.until) { if (M.mode === 'turn') M.dir = -M.dir; M.mode = 'walk'; M.nextDig = t + rand(4, 10); }
    }
    // Once in a while a bat flutters through a cave.
    if (!A.bat && A.batRun && t > A.nextBat) { var bd = Math.random() < 0.5 ? 1 : -1; A.bat = { u: bd > 0 ? 0 : A.batRun.ys.length - 1, dir: bd, v: rand(10, 16), ph: rand(0, 6) }; }
    if (A.bat) { A.bat.u += A.bat.dir * A.bat.v * dt; if (A.bat.u < 0 || A.bat.u > A.batRun.ys.length - 1) { A.bat = null; A.nextBat = t + rand(25, 50); } }
    // Drips: a drop gathers on the ceiling, falls and splashes.
    A.drips.forEach(function (d) {
      if (d.ph === 'wait') { if (t > d.next) { d.ph = 'form'; d.k = 0; } }
      else if (d.ph === 'form') { d.k += dt / 0.7; if (d.k >= 1) { d.ph = 'fall'; d.y = d.s[1]; d.v = 0; } }
      else if (d.ph === 'fall') { d.v += 140 * dt; d.y += d.v * dt; if (d.y >= d.s[2]) { d.ph = 'splash'; d.k = 0; } }
      else { d.k += dt / 0.35; if (d.k >= 1) { d.ph = 'wait'; d.next = t + rand(3, 11); } }
    });
    // Every so often one cage rides a little way down its shaft and back (never as far as the menu).
    var L = A.lift;
    if (!home.rise) {
      if (!L.ph && t > L.next) { L.ph = 'go'; L.at = t; L.i = Math.random() < 0.5 ? 0 : 1; L.wait = rand(1.5, 3.5); L.depth = HD.liftDepth * rand(0.6, 1); }
      if (L.ph) {
        var k = t - L.at, dn = 3.6, e = k < dn ? smooth(k / dn) : k < dn + L.wait ? 1 : k < 2 * dn + L.wait ? 1 - smooth((k - dn - L.wait) / dn) : -1;
        if (e < 0) { e = 0; L.ph = null; L.next = t + rand(20, 40); }
        m.players[L.i].s = L.depth * e; m.players[L.i].vel = 0;
      }
    }
    // The cart rolls along the rails between the headframes, waiting at each end.
    var C = A.cart, span = HD.cart1 - HD.cart0;
    if (C.wait > 0) { C.wait -= dt; if (C.wait <= 0) C.dir = C.u <= 0 ? 1 : -1; }
    else { C.u += C.dir * 4 * dt; if (C.u <= 0 || C.u >= span) { C.u = clamp(C.u, 0, span); C.wait = rand(2, 5); C.load = !C.load; } }
  }

  var TINY = ['.yy..', 'yyyyL', '.ss..', 'bbb..', 'bbbb.', '.bb..'], TINY_LEGS = [['.d.d.', '.d.d.'], ['..d..', '..dd.']];
  var TINY_COL = { y: '#ffd23f', L: '#fff8d0', s: '#f1c27d', b: '#b0602a', d: '#3a2a1c' };
  function drawTinyMiner(g, x, y, dir, mode, t) {
    var rows = TINY.concat(TINY_LEGS[mode === 'walk' && Math.floor(t * 4) % 2 ? 1 : 0]), sx = x - camX, sy = y - camY - 7;
    for (var r = 0; r < rows.length; r++) for (var c = 0; c < 5; c++) {
      var ch = rows[r].charAt(dir > 0 ? c : 4 - c);
      if (ch !== '.') { g.fillStyle = TINY_COL[ch]; g.fillRect(sx - 2 + c, sy + r, 1, 1); }
    }
    var hx = sx + dir, hy = sy + 4, steel = '#c9ced6', wood = '#8b5a2b', k;
    if (mode === 'dig' && !REDUCED) {
      if (Math.floor(t * 2.6) % 2) {   // the pick up
        for (k = 1; k <= 3; k++) px(g, hx + dir * Math.floor(k / 2), hy - k, 1, 1, wood);
        px(g, hx + dir * 1 - 1, hy - 4, 3, 1, steel);
      } else {                         // and down on the rock
        for (k = 1; k <= 3; k++) px(g, hx + dir * k, hy, 1, 1, wood);
        px(g, hx + dir * 4, hy - 1, 1, 3, steel);
        if (hash(Math.floor(t * 2.6), 1, 9) < 0.5) px(g, hx + dir * 6, hy + 1, 1, 1, '#a08870');   // a chip of rock
      }
    } else {                           // on the shoulder
      for (k = 1; k <= 3; k++) px(g, sx - dir * k, sy + 4 - k, 1, 1, wood);
      px(g, sx - dir * 4 - 1, sy, 3, 1, steel);
    }
  }

  function drawAmbient(g, a) {
    var A = AMB; if (!A || !HD || A.hd !== HD || a <= 0.01) return;
    var t = A.t, nk = nightK(), night = nk > 0.5, i, k;
    g.globalAlpha = a;
    // Rails and the cart between the headframes.
    var railC = css(RAIL, 0.85), sleeper = css(WOOD_D, 0.9);
    for (var x = HD.cart0 - 6; x <= HD.cart1 + 6; x++) {
      var gy = groundY(x);
      px(g, x - camX, gy - 2 - camY, 1, 1, railC);
      if (mod(x, 5) === 0) px(g, x - camX - 1, gy - 1 - camY, 3, 1, sleeper);
    }
    var C = A.cart, ccx = Math.round(HD.cart0 + C.u), cgy = groundY(ccx);
    for (var r = 0; r < CARTSPR.length; r++) for (var c = 0; c < 11; c++) {
      var ch = CARTSPR[r].charAt(c), col = ch === 'o' ? (C.load ? css(GOLD, (c & 1) ? 1.1 : 0.85) : null) : ch === 'M' ? css(RAIL, 0.8) : ch === 'm' ? css(CART, 1) : ch === 'k' ? css(METAL, 0.6) : null;
      if (col) px(g, ccx - 5 + c - camX, cgy - 8 + r - camY, 1, 1, col);
    }
    // Chimney smoke.
    A.smoke.forEach(function (list) {
      list.forEach(function (p) {
        var al = 0.42 * (1 - p.age / p.life) * Math.min(1, p.age * 3), rr = Math.min(3.5, 1 + p.age * 0.6), cx = Math.round(p.x - camX), cy = Math.round(p.y - camY);
        g.fillStyle = night ? 'rgba(150,154,168,' + al.toFixed(3) + ')' : 'rgba(228,228,232,' + al.toFixed(3) + ')';
        for (var dy = -Math.floor(rr); dy <= Math.floor(rr); dy++) { var w = Math.floor(Math.sqrt(rr * rr - dy * dy)); g.fillRect(cx - w, cy + dy, w * 2 + 1, 1); }
      });
    });
    // Birds.
    g.fillStyle = 'rgba(42,40,54,.85)';
    A.birds.forEach(function (b) {
      var bx = Math.round(b.x - camX), by = Math.round(b.y + Math.sin(t * 1.3 + b.ph) - camY), up = REDUCED || Math.sin(t * 9 + b.ph) > 0 ? -1 : 1;
      g.fillRect(bx - 1, by, 3, 1); g.fillRect(bx - 2, by + up, 1, 1); g.fillRect(bx + 2, by + up, 1, 1);
    });
    // The miner, the bat and the drips.
    var M = A.miner;
    if (M) {
      var mx = M.run.x0 + Math.round(M.u), my = M.run.ys[Math.round(M.u)];
      drawTinyMiner(g, mx, my, M.dir, M.mode, t);
      var lx = (mx + M.dir * 5 - camX + 0.5) * S, ly = (my - 6 - camY + 0.5) * S, lr = 22 * S, lg2 = ox.createRadialGradient(lx, ly, 0, lx, ly, lr);   // the head lamp lights the rock around
      lg2.addColorStop(0, 'rgba(255,216,140,' + (0.3 * a).toFixed(3) + ')'); lg2.addColorStop(1, 'rgba(255,216,140,0)');
      ox.fillStyle = lg2; ox.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
    }
    if (A.bat && A.batRun) {
      var bu = Math.round(A.bat.u), bx2 = A.batRun.x0 + bu - camX, by2 = A.batRun.ys[bu] - 9 + Math.round(Math.sin(A.bat.u * 0.35 + A.bat.ph) * 2.5) - camY;
      var flap = Math.floor(t * 9) % 2;
      g.fillStyle = '#1c1424';
      if (flap) { g.fillRect(bx2 - 2, by2 - 1, 1, 1); g.fillRect(bx2 + 2, by2 - 1, 1, 1); g.fillRect(bx2 - 1, by2, 3, 1); }
      else { g.fillRect(bx2 - 1, by2 - 1, 3, 1); g.fillRect(bx2 - 2, by2, 1, 1); g.fillRect(bx2 + 2, by2, 1, 1); }
    }
    A.drips.forEach(function (d) {
      var dx = d.s[0] - camX;
      if (d.ph === 'form') { g.fillStyle = 'rgba(160,205,255,' + (0.8 * d.k).toFixed(2) + ')'; g.fillRect(dx, d.s[1] - camY, 1, 1); }
      else if (d.ph === 'fall') { g.fillStyle = 'rgba(160,205,255,.85)'; g.fillRect(dx, Math.round(d.y) - camY, 1, 2); }
      else if (d.ph === 'splash') {
        var sp = 1 + Math.round(d.k * 2), sh = Math.round(Math.sin(d.k * Math.PI) * 2);
        g.fillStyle = 'rgba(160,205,255,' + (0.8 * (1 - d.k)).toFixed(2) + ')';
        g.fillRect(dx - sp, d.s[2] - sh - camY, 1, 1); g.fillRect(dx + sp, d.s[2] - sh - camY, 1, 1);
      }
    });
    g.globalAlpha = 1;
    // Warm lit windows at night.
    if (nk > 0.01) [-1, 1].forEach(function (side) {   // (they come on as it gets dark)
      var fl = (REDUCED ? 1 : 0.85 + 0.15 * Math.sin(AT * 3.1 + side * 2) * Math.sin(AT * 1.7 + side)) * nk, wx = (side * 75 - camX + 0.5) * S, wy = (-7 - camY + 0.5) * S, wr = 10 * S;
      var wg = ox.createRadialGradient(wx, wy, 0, wx, wy, wr);
      wg.addColorStop(0, 'rgba(255,190,100,' + (0.42 * fl * a).toFixed(3) + ')'); wg.addColorStop(1, 'rgba(255,190,100,0)');
      ox.fillStyle = wg; ox.fillRect(wx - wr, wy - wr, wr * 2, wr * 2);
    });
  }
  // The edges of the screen pulse red as the tunnel is about to go.
  function drawDanger(t) {
    var r = match.round, v = viewer(), d = r && !r.reveal ? v.danger || 0 : 0;
    if (d < 0.35) return;
    var k = (d - 0.35) / 0.65, a = (0.1 + k * 0.45) * (0.65 + 0.35 * Math.sin(t * (5 + d * 9)));
    var gr = ox.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.22, VW / 2, VH / 2, Math.hypot(VW, VH) / 2);
    gr.addColorStop(0, 'rgba(200,24,12,0)'); gr.addColorStop(0.55, 'rgba(200,24,12,' + (a * 0.45).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(200,24,12,' + a.toFixed(3) + ')');
    ox.fillStyle = gr; ox.fillRect(0, 0, VW, VH);
  }

  /*
    Weather above the mine (js/weather.js), drawn over the sky each frame; only
    what's above the grass shows. Everything is worked out from the clock, so
    nothing needs to be stored. It's scenery only.
  */
  function drawWeather(g, t) {
    if (camY > 8) return;
    var sky = clamp(-camY, 0, PH);   // sky = screen rows above the grass line
    if (sky <= 0) return;
    if (REDUCED) t = 0;   // reduced motion: the weather holds still (no falling, no flashes)
    if (!WXT) { drawWx(g, t, WX, 1, sky); return; }
    // Changing (8e): the old weather dies away as the new one builds up.
    drawWx(g, t, WXT.wx, 1 - fast(WK, 0, 0.6), sky);
    drawWx(g, t, WX, fast(WK, 0, 0.85), sky, true);
  }
  // One weather's effects at a given strength (amt 0..1). arriving: it's the new weather coming in.
  function drawWx(g, t, W, amt, sky, arriving) {
    if (amt <= 0.004) return;
    var i, x, y;
    if (W.tornado) drawTornado(g, t, amt);
    if (W.meteors) drawMeteors(g, t, sky, amt);
    if (!(REDUCED && match.home)) (W.fall || []).forEach(function (L, li) { drawFall(g, L, li, t, W, amt); });   // reduced motion at home: a still sky
    if (W.puddles || W.prints || W.glints || W.splash) drawGround(g, t, W, amt);
    if (W.haze) {
      // A light haze, thickest near the ground, thinnest up where the logo sits.
      var hz = W.haze, ha = hz[3] * amt * (0.85 + Math.sin(t * 0.7) * 0.15), hg = g.createLinearGradient(0, 0, 0, sky), hc = 'rgba(' + hz[0] + ',' + hz[1] + ',' + hz[2] + ',';
      hg.addColorStop(0, hc + (ha * 0.25).toFixed(3) + ')'); hg.addColorStop(1, hc + ha.toFixed(3) + ')');
      g.fillStyle = hg; g.fillRect(0, 0, PW, sky);
    }
    if (W.fog) {
      // Slow fog banks drifting across the hills, soft, on the smooth overlay.
      for (var fb = 0; fb < 5; fb++) {
        var rx = 50 + hash(fb, 1, 61) * 60, ry = 5 + hash(fb, 2, 61) * 5, spn = PW + rx * 2 + 80;
        var bx = mod(hash(fb, 3, 61) * spn + AT * (2 + hash(fb, 4, 61) * 3), spn) - rx - 40, by = -10 - hash(fb, 5, 61) * 20 - camY;
        ox.save(); ox.translate(bx * S, by * S); ox.scale(rx * S, ry * S);
        var fg2 = ox.createRadialGradient(0, 0, 0, 0, 0, 1);
        fg2.addColorStop(0, 'rgba(226,230,235,' + (0.26 * amt).toFixed(3) + ')'); fg2.addColorStop(1, 'rgba(226,230,235,0)');
        ox.fillStyle = fg2; ox.beginPath(); ox.arc(0, 0, 1, 0, Math.PI * 2); ox.fill(); ox.restore();
      }
      for (y = Math.max(0, sky - 70); y < sky; y += 2) {
        var u = (y - (sky - 70)) / 70, a = W.fog * amt * Math.sin(u * Math.PI * 0.9 + 0.1) * (0.85 + Math.sin(t * 0.4 + y * 0.3) * 0.15);
        if (a <= 0) continue;
        g.fillStyle = 'rgba(222,227,232,' + a.toFixed(3) + ')'; g.fillRect(0, y, PW, 2);
      }
    }
    // Heat shimmer: the rows just above the ground wobble sideways.
    if (W.shimmer) {
      for (y = Math.max(0, sky - 34); y < sky - 1; y++) {
        var off = Math.round(Math.sin(t * 6 + y * 0.9) * 0.8 * amt * (1 - (sky - y) / 40));
        if (off) g.drawImage(g.canvas, 0, y, PW, 1, off, y, PW, 1);
      }
    }
    if (W.lightning) {
      var k = Math.floor(t / 7);   // one strike somewhere in each 7 seconds
      strike(g, k, t - k * 7 - hash(k, 1, 77) * 4, sky, amt);
      // A storm rolling in opens with one big strike, just as the rain gets going.
      if (arriving && WXT && !WXT.still) strike(g, 9001, (performance.now() - WXT.at - WXT.dur * 0.2) / 1000, sky, 1.25);
    }
  }
  // A lightning flash (ph: seconds into it, 0.32 long), with a jagged bolt; k picks where.
  function strike(g, k, ph, sky, a) {
    if (!(ph > 0 && ph < 0.32)) return;
    var on = ph < 0.08 || (ph > 0.16 && ph < 0.24), x, y, i;
    g.fillStyle = 'rgba(235,240,255,' + Math.min(0.55, (on ? 0.4 : 0.12) * a).toFixed(3) + ')'; g.fillRect(0, 0, PW, sky);
    if (match.home) { g.fillStyle = 'rgba(235,240,255,' + Math.min(0.25, (on ? 0.16 : 0.05) * a).toFixed(3) + ')'; g.fillRect(0, sky, PW, PH - sky); }   // at home the flash lights the whole scene
    if (on && a > 0.3) {
      x = Math.round(hash(k, 2, 77) * PW); y = 0;
      var bottom = Math.min(sky, sky - 10 + hash(k, 4, 77) * 6);
      g.fillStyle = '#ffffff';
      for (i = 0; y < bottom; i++) {
        g.fillRect(x, y, 1, 2);
        if (a > 1 && hash(k, i, 81) < 0.06) g.fillRect(x + (hash(k, i, 82) < 0.5 ? -2 : 2), y + 2, 1, 3);   // the big one forks
        y += 2; x += hash(k, i + 10, 78) < 0.5 ? -1 : 1;
        if (hash(k, i + 10, 79) < 0.08) x += hash(k, i, 80) < 0.5 ? -2 : 2;
      }
    }
  }
  // One layer of rain, snow, hail, sand or leaves.
  // amt thins it out (or builds it up) a drop at a time while the weather changes.
  function drawFall(g, L, li, t, W, amt) {
    var n = Math.round(L.n * PW / 300 * amt), span = PH + 40, vx = L.drift || 0, s = 61 + li * 7, tx = W.gusts ? gustT(t) : t;   // gusts push it sideways
    // At home, only a few flakes cross the column behind the logo, so it stays calm.
    var calm = match && match.home ? { x: (-camX) - CALM, w: CALM * 2, y: -HILLS - camY } : null;
    if (L.color) g.fillStyle = L.color;
    for (var i = 0; i < n; i++) {
      var vy = L.v[0] + hash(i, 2, s) * (L.v[1] - L.v[0]);
      var y = mod(hash(i, 1, s) * span + t * vy + (L.sway ? Math.cos(t * 1.3 + i) * L.sway : 0), span) - 20;
      var x = mod(hash(i, 3, s) * PW + tx * vx * (0.8 + hash(i, 4, s) * 0.4) + (L.sway ? Math.sin(t * 0.9 + i) * L.sway : 0), PW);
      var rx = Math.round(x), ry = Math.round(y);
      if (ry + camY >= groundY(rx + camX) - 1) continue;
      if (calm && ry < calm.y && rx > calm.x && rx < calm.x + calm.w && i % 5) continue;
      if (L.colors) g.fillStyle = L.colors[i % L.colors.length];
      if (L.len > 1) {
        var m = Math.hypot(vx, vy) || 1, dx = vx / m, dy = vy / m;
        for (var j = 0; j < L.len; j++) g.fillRect(Math.round(x - dx * j), Math.round(y - dy * j), 1, 1);
      } else g.fillRect(rx, ry, L.size ? L.size[0] : 1, L.size ? L.size[1] : 1);
    }
  }
  function nearShaft(x) { return Math.abs(x - SHAFT_X[0]) <= SHW + 1 || Math.abs(x - SHAFT_X[1]) <= SHW + 1; }
  // Puddles, footprints, icy glints and splashes on the grass line.
  function drawGround(g, t, W, amt) {
    var i, x, sx, sy, k;
    g.globalAlpha = amt;
    if (W.puddles) {
      [-131, -101, -66, -3, 62, 97, 124].forEach(function (px0, j) {
        var w = Math.max(1, Math.round((5 + Math.floor(hash(j, 1, 95) * 5)) * Math.min(1, amt * 1.4)));   // puddles spread as it rains
        sx = px0 - camX; sy = groundY(px0) - camY;
        g.fillStyle = 'rgba(105,135,180,0.95)'; g.fillRect(sx, sy, w, 1);
        g.fillStyle = 'rgba(205,222,245,0.9)'; g.fillRect(sx + mod(Math.floor(t * 3 + j * 2), w), sy, 1, 1);
      });
    }
    if (W.prints && amt > 0.7) {
      g.fillStyle = 'rgba(140,156,184,1)';
      for (x = 49; x <= 64; x += 3) { g.fillRect(x - camX, -camY, 1, 1); g.fillRect(-x - 1 - camX, -camY, 1, 1); }
    }
    if (W.glints) {
      k = Math.floor(t * 3);
      g.fillStyle = '#ffffff';
      for (i = 0; i < 12; i++) {
        x = Math.round(camX + hash(k, i, 96) * PW);
        if (!nearShaft(x)) g.fillRect(x - camX, groundY(x) - camY, 1, 1);
      }
    }
    if (W.splash) {
      k = Math.floor(t * 10);
      g.fillStyle = W.splash;
      for (i = 0; i < Math.round(14 * amt); i++) {
        x = Math.round(camX + hash(k, i, 91) * PW);
        if (nearShaft(x)) continue;
        sx = x - camX; sy = groundY(x) - camY - 1;
        if (W.bounce) g.fillRect(sx + (hash(k, i, 92) < 0.5 ? -1 : 1), sy - 1 - Math.floor(hash(k, i, 93) * 2), 1, 1);   // hail hops back up
        else { g.fillRect(sx - 1, sy, 1, 1); g.fillRect(sx + 1, sy, 1, 1); }
      }
    }
    g.globalAlpha = 1;
  }
  // A twister wandering on the far side of the valley, well away from the mine. amt: how far down it reaches (it touches down, and lifts off).
  // One twister's funnel at world x cx, from the cloud base (top) down as far as reach (it touches the ground at base).
  // w: how wide it is at the top; c: [r, g, b, alpha]; o: the layer's parallax offset; seed: so each one turns and
  // sways in its own time; lean: how far its foot trails behind. It's shaded round (lit on the left, dark on the
  // right), with bands that wind up it as it turns, ragged edges, a lazy S-bend, and a top that fans out into the cloud.
  function funnel(g, t, cx, top, base, reach, w, c, o, seed, lean) {
    var H = base - top, sh = [1.2, 1, 0.74], col = [], s3, i;
    for (s3 = 0; s3 < 3; s3++) for (i = 0; i < 2; i++) {   // three shades across, each plain or in a band
      var m = sh[s3] * (i ? 0.84 : 1);
      col.push('rgba(' + Math.min(255, Math.round(c[0] * m)) + ',' + Math.min(255, Math.round(c[1] * m)) + ',' + Math.min(255, Math.round(c[2] * m)) + ',');
    }
    for (var yy = top; yy <= reach; yy++) {
      var f = (yy - top) / H, flare = Math.max(0, 0.14 - f) / 0.14;
      var ww = lerp(w, Math.max(0.6, w * 0.1), Math.pow(f, 0.55)) * (1 + flare * flare * 0.8) * (1 + (noise(yy * 0.3, t * 1.4 + seed, 9) - 0.5) * 0.3);
      var x = cx + lean * f + Math.sin(f * 4 + t * 0.6 + seed) * w * 0.3 * f + Math.sin(t * 3 + yy * 0.15 * 13 / w + seed) * f * Math.min(1, w / 13) * 1.3;
      var L = Math.round(x - ww - camX + o[0]), n = Math.max(1, Math.round(ww * 2)), Y = Math.round(yy - camY + o[1]);
      var a = (c[3] * Math.min(1, 0.3 + f * 7)).toFixed(3) + ')';   // fading up into the cloud
      if (n < 3) { g.fillStyle = col[2] + a; g.fillRect(L, Y, n, 1); continue; }
      for (s3 = 0; s3 < 3; s3++) {
        var x0 = L + Math.floor(n * s3 / 3), x1 = L + Math.floor(n * (s3 + 1) / 3);
        var band = Math.floor((yy - top) / 2.5 + s3 * 0.55 + t * 6 + seed) & 1;   // slanting bands that climb as it turns
        g.fillStyle = col[s3 * 2 + band] + a; g.fillRect(x0, Y, x1 - x0, 1);
      }
    }
  }
  // The big twister, close by on the right of the mine.
  function drawTornado(g, t, amt) {
    var tx = 122 + Math.sin(t * 0.08) * 14, base = groundY(Math.round(tx)), top = -74, reach = top + (base - top) * smooth(clamp(amt, 0, 1));
    g.globalAlpha = Math.min(1, amt * 3);
    funnel(g, t, tx, top, base, reach, 13, [98, 105, 100, 0.92], [0, 0], 0, -5);
    if (amt < 0.97) { g.globalAlpha = 1; return; }   // the dust only kicks up once it's down
    g.fillStyle = 'rgba(120,100,80,0.5)'; g.fillRect(Math.round(tx - 14 - camX), base - 3 - camY, 22, 3);
    g.fillStyle = '#5a4630';
    for (var j = 0; j < 10; j++) {
      var an = t * 5 + j * 0.63;
      g.fillRect(Math.round(tx - 5 + Math.cos(an) * (6 + j % 3 * 3) - camX), Math.round(base - 3 - (j % 5) * 2 + Math.sin(an) * 2 - camY), 1, 1);
    }
    g.globalAlpha = 1;
  }
  // More twisters out across the country: smaller, paler and slower the farther off they are. Each one comes down
  // somewhere along the horizon, wanders with the wind for a while, then lifts back into the cloud, and later
  // another comes down somewhere else. Depth 0: far off, in front of the mountains; 1: nearer, behind the hills
  // (their feet hidden behind the land, so they really are out there).
  var TWISTERS = [
    { d: 0, per: 16, off: 0, s: 0.3, top: -58, c: [128, 138, 126, 0.4] },
    { d: 0, per: 21, off: 11, s: 0.4, top: -62, c: [122, 132, 120, 0.46] },
    { d: 0, per: 27, off: 4, s: 0.24, top: -54, c: [134, 144, 132, 0.34] },
    { d: 1, per: 19, off: 7, s: 0.62, top: -72, c: [104, 112, 105, 0.74] },
    { d: 1, per: 25, off: 15, s: 0.5, top: -68, c: [110, 118, 110, 0.66] }
  ];
  function drawTwisters(g, t, d, amt, o) {
    var dir = windDir();
    TWISTERS.forEach(function (tw, n) {
      if (tw.d !== d) return;
      var tt = t + tw.off, k = Math.floor(tt / tw.per), u = tt / tw.per - k;   // u: how far through this one's turn
      if (hash(k, n, 70) < 0.2) return;                                        // some turns the sky stays clear there
      var down = ramp(u, 0.05, 0.22) * (1 - ramp(u, 0.7, 0.88));               // comes down, stays, lifts
      if (down <= 0.004) return;
      var side = hash(k, n, 71) < 0.5 ? -1 : 1, edge = CALM * 0.6;
      var x = side * (edge + hash(k, n, 72) * Math.max(10, PW / 2 - edge - 10)) + (u - 0.5) * 40 * tw.s * dir;
      var base = -2, reach = tw.top + (base - tw.top) * down;
      g.globalAlpha = Math.min(1, amt * 2) * Math.min(1, down * 4);
      funnel(g, t * (0.6 + tw.s * 0.6), x, tw.top, base, reach, 13 * tw.s, tw.c, o, n * 2.3 + k, -5 * tw.s * dir);
    });
    g.globalAlpha = 1;
  }
  // A meteor shower: shooting stars of every size and colour, streaking out from one spot high in the sky (the
  // radiant, as in a real shower), with a few strays going their own way, and every so often a big slow fireball
  // that flares, throws off sparks and breaks up. Each one's look comes from a hash, so nothing needs storing.
  var MET_COLS = ['255,250,228', '255,250,228', '255,236,170', '170,255,196', '255,186,120', '186,204,255', '255,176,206'];
  var BALL_COLS = ['255,190,110', '160,255,186', '206,214,255'];
  function drawMeteors(g, t, sky, amt) {
    var rx = PW * 0.6, ry = -sky * 0.2;   // the radiant: up above the top of the screen, right of the logo
    [[0.5, 0], [0.75, 1], [1.1, 2], [1.6, 3], [2.4, 4]].forEach(function (st) {
      var per = st[0], sd = 211 + st[1] * 17, k = Math.floor(t / per);
      for (var c = k - 1; c <= k; c++) {   // (one from the turn before may still be falling)
        if (hash(c, 0, sd) < 0.25) continue;   // some turns pass without one
        var life = 0.35 + hash(c, 1, sd) * 0.5, ph = t - c * per - hash(c, 2, sd) * per * 0.5;
        if (ph < 0 || ph > life) continue;
        var size = hash(c, 3, sd) < 0.18 ? 2 : 1, len = 7 + Math.floor(hash(c, 4, sd) * 20) + size * 7, sp = 120 + hash(c, 5, sd) * 170;
        var x0 = hash(c, 6, sd) * PW, y0 = sky * (0.12 + hash(c, 7, sd) * 0.45), dx, dy;
        if (hash(c, 8, sd) < 0.82) { dx = x0 - rx; dy = y0 - ry; }   // away from the radiant
        else { var an = hash(c, 9, sd) * Math.PI * 2; dx = Math.cos(an); dy = 0.2 + Math.abs(Math.sin(an)) * 0.7; }   // a stray
        var m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
        var a = 0.95 * amt * Math.min(1, ph / 0.07) * (1 - ramp(ph / life, 0.55, 1));
        streak(g, x0 + dx * ph * sp, y0 + dy * ph * sp, dx, dy, len, size, MET_COLS[Math.floor(hash(c, 10, sd) * MET_COLS.length)], a);
      }
    });
    // The fireball: about one every 15 seconds, slow and bright, lighting up the sky a little.
    var FP = 15, fk = Math.floor(t / FP), fl = 2.8, fph = t - fk * FP - hash(fk, 1, 251) * (FP - fl - 1);
    if (hash(fk, 0, 251) < 0.15 || fph < 0 || fph > fl) return;
    var side = hash(fk, 2, 251) < 0.5 ? -1 : 1, col = BALL_COLS[Math.floor(hash(fk, 3, 251) * BALL_COLS.length)];
    var fdx = side * 0.86, fdy = 0.51, fsp = 52 + hash(fk, 4, 251) * 26;
    var fx = PW / 2 - side * PW * (0.18 + hash(fk, 5, 251) * 0.26) + fdx * fph * fsp, fy = sky * (0.06 + hash(fk, 6, 251) * 0.14) + fdy * fph * fsp;
    var fa = amt * Math.min(1, fph / 0.35) * (1 - ramp(fph / fl, 0.72, 1)), flick = REDUCED ? 1 : 0.85 + 0.15 * Math.sin(t * 40);
    if (fa <= 0.01) return;
    g.fillStyle = 'rgba(' + col + ',' + (0.05 * fa * flick).toFixed(3) + ')'; g.fillRect(0, 0, PW, sky);   // the sky flickers with it
    if (!meteorHidden(Math.round(fx), Math.round(fy))) {
      var gr = g.createRadialGradient(fx, fy, 0, fx, fy, 12);
      gr.addColorStop(0, 'rgba(' + col + ',' + (0.5 * fa * flick).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr; g.fillRect(fx - 12, fy - 12, 24, 24);
    }
    streak(g, fx, fy, fdx, fdy, 50, 3, col, fa, true);
    for (var i = 0; i < 8; i++) {   // sparks shed along the trail
      var back = 8 + i * 5 + hash(i, Math.floor(t * 14), 252) * 4, jit = (hash(i, Math.floor(t * 14), 253) - 0.5) * 5;
      var sx = Math.round(fx - fdx * back - fdy * jit), sy = Math.round(fy - fdy * back + fdx * jit);
      if (sy < 0 || meteorHidden(sx, sy)) continue;
      g.fillStyle = 'rgba(' + col + ',' + (0.75 * fa * (1 - i / 8)).toFixed(3) + ')'; g.fillRect(sx, sy, 1, 1);
    }
    if (fph > fl * 0.6) [-0.16, 0.12, 0.26].forEach(function (da, j) {   // near the end it breaks into pieces
      var e = (fph - fl * 0.6) * fsp * (0.7 + j * 0.15), c2 = Math.cos(da), s2 = Math.sin(da), bx = fdx * c2 - fdy * s2, by = fdx * s2 + fdy * c2;
      streak(g, fx + bx * e - fdx * 4, fy + by * e - fdy * 4, bx, by, 12 + j * 3, j ? 1 : 2, col, fa * 0.85);
    });
  }
  // A shooting star's streak, head at x, y (screen), trailing back along -dx, -dy: a white-hot head and a coloured
  // tail that fades out. big: a fireball's thick tail.
  function streak(g, hx, hy, dx, dy, len, size, col, a, big) {
    if (a <= 0.01) return;
    for (var j = 0; j < len; j++) {
      var x = Math.round(hx - dx * j), y = Math.round(hy - dy * j);
      if (y < 0 || y >= PH || x < -2 || x > PW + 2 || meteorHidden(x, y)) continue;
      var f = j / len, w = j < size * 2 ? size : big && f < 0.45 ? size - 1 : 1, h = Math.floor(w / 2);
      g.fillStyle = 'rgba(' + (j < size ? '255,255,248' : col) + ',' + (a * Math.pow(1 - f, 1.3)).toFixed(3) + ')';
      g.fillRect(x - h, y - h, w, w);
    }
  }
  // Is screen pixel x, y behind the mountains or the hills?
  function meteorHidden(x, y) {
    var wx = x + camX;
    return y + camY >= -Math.max(mountH(wx), 4 + noise(wx / 27, 2.2, 6) * 18) - 1;
  }
  // Northern lights: soft green and violet curtains that sway across the night sky.
  function drawAurora(g, t) {
    if (camY > 0) return;
    for (var x = 0; x < PW; x++) {
      var wx = x + camX, yc = -98 + Math.sin(wx / 47 + t * 0.25) * 12 + Math.sin(wx / 13 + t * 0.6) * 4 - camY;
      var glow = 0.5 + 0.5 * Math.sin(wx / 29 - t * 0.8), h = 16 + glow * 22;
      var land = Math.round(-Math.max(mountH(wx), 4 + noise(wx / 27, 2.2, 6) * 18) - camY);   // stop at the mountains
      if (yc - 8 > land || yc + h < 0) continue;
      band(x, yc - 8, 8, land, 'rgba(190,110,255,' + (0.06 + glow * 0.08).toFixed(3) + ')');
      band(x, yc, h, land, 'rgba(90,255,170,' + (0.12 + glow * 0.14).toFixed(3) + ')');
      band(x, yc + h * 0.55, h * 0.3, land, 'rgba(160,255,205,' + (0.08 + glow * 0.16).toFixed(3) + ')');
    }
    function band(x, y0, h, land, c) {
      var a = Math.round(y0), b2 = Math.min(Math.round(y0 + h), land);
      if (b2 > a) { g.fillStyle = c; g.fillRect(x, a, 1, b2 - a); }
    }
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

  // The grass along the top, in this weather's colours, painted over the tiles. The tiles have grass of their own,
  // in whatever weather they were painted in, so a change of weather only has to make this thin strip again
  // (a millisecond or two) instead of repainting every tile on screen, which held the change up.
  var GS = null;
  function drawGrass(g) {
    if (camY > 12 || camY + PH < -10) return;
    var x0 = -Math.floor(PW / 2) - 16, w = PW + 32, key = world.seed + '|' + GRASS.join() + '|' + GRASS_D.join() + '|' + w;
    if (!GS || GS.key !== key) GS = buildGrass(x0, w, key);
    g.drawImage(GS.c, GS.x0 - camX, GS.y0 - camY);
  }
  function buildGrass(x0, w, key) {
    var y0 = -8, h = 20, c = canvasOf(w, h), g2 = c.getContext('2d'), im = g2.createImageData(w, h), d = im.data;
    var cx = { items: [], hit: -1 }, band, si;
    for (band = Math.floor((y0 - 30) / BAND); band <= Math.floor((y0 + h + 30) / BAND); band++)
      for (si = 0; si < 2; si++) { var tn = sideTunnel(si, band); if (tn) cx.items.push(tn); }
    for (var i = 0; i < w; i++) {
      var x = x0 + i, gy = groundY(x);
      for (var dd = 0; dd < 3; dd++) {   // the same pixels, and colours, as the tiles' grass (rockPix)
        var y = gy + dd, b = bay(x, y), col, k;
        if (y >= 30 || y < y0 || y >= y0 + h) continue;
        if (dd < 2) { col = b < 0.5 ? GRASS : GRASS_D; k = dd === 0 ? 1.15 : 1; }
        else if (b < 0.5) { col = GRASS_D; k = 0.75; }
        else continue;
        cx.hit = -1; if (openType(x, y, cx) !== ROCK) continue;
        var q = ((y - y0) * w + i) * 4;
        d[q] = col[0] * k; d[q + 1] = col[1] * k; d[q + 2] = col[2] * k; d[q + 3] = 255;
      }
    }
    g2.putImageData(im, 0, 0);
    return { c: c, x0: x0, y0: y0, key: key };
  }

  function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function css(c, k) { return 'rgb(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ')'; }

  // Winding wheel on top of each headframe, plus the rope down to the cage.
  // (The second shaft has the smaller steel cart lift, so a smaller steel wheel, lower down.)
  function ring(R) {
    var out = [];
    for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) if (Math.round(Math.sqrt(dx * dx + dy * dy)) === R) out.push([dx, dy]);
    return out;
  }
  var WHEEL = ring(6), WHEEL_S = ring(4);
  function drawHeadgear(g, p) {
    var lift = p.i === 1, R = lift ? 4 : 6;
    var sx = SHAFT_X[p.i] - camX, wy = (lift ? -36 : -52) - camY, cy = cageY(p) - camY;
    var top = Math.max(wy + R, -1);
    if (cy - 20 > top) px(g, sx, top, 1, cy - 20 - top, ROPE);
    if (wy < -10 || wy > PH + 10) return;
    g.fillStyle = css(lift ? METAL : WOOD_D, 1);
    (lift ? WHEEL_S : WHEEL).forEach(function (q) { g.fillRect(sx + q[0], wy + q[1], 1, 1); });
    var a = p.s * PXM / R + (match.home ? AT * 0.25 * (p.i ? -1 : 1) : 0);   // at home the wheels idle round slowly
    g.fillStyle = lift ? css(STEEL, 1.15) : css(WOOD, 1.1);
    for (var k = 0; k < (lift ? 3 : 4); k++) {
      var ang = a + k * Math.PI / (lift ? 3 : 4);
      for (var r = 1 - R; r <= R - 1; r++) g.fillRect(sx + Math.round(Math.cos(ang) * r), wy + Math.round(Math.sin(ang) * r), 1, 1);
    }
    px(g, sx, wy, 1, 1, '#222');
  }


  function drawSparkles(g, vis, t) {
    vis.forEach(function (tile) {
      for (var k = 0; k < tile.spark.length; k += 2) {
        var x = tile.spark[k], y = tile.spark[k + 1];
        if (match.home && behindMenu(x, y)) continue;   // the home screen keeps still behind its menu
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
        if (match.home && behindMenu(r.x, r.y)) return;   // the home screen keeps still behind its menu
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
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW, str = tn.str;
      if (tn.y - camY < -40 - tn.deep || tn.y - camY > PH + 30) return;
      var X = function (u) { return x0 + side * u - camX; };
      var F = function (u) { return footY(tn, u) - 2 - camY; };   // the tunnel floor, u pixels in
      var len = Math.round(tn.len), live = tn.active && !tn.caved;
      // Boulders the tunnel ducks under where it starts each ramp.
      tn.ramps.forEach(function (r, i) {
        if (r.a > len + 40 && !live) return;
        var bx = X(r.a + 2), by = F(r.a) - 20, w = 5 + Math.round(hash(i, tn.seed, 61) * 3);
        px(g, bx - (side < 0 ? w : 0), by + 1, w, 3, '#2c2620'); px(g, bx - (side < 0 ? w : 0) + 1, by, w - 2, 1, '#3d362e');
        px(g, bx - (side < 0 ? w : 0) + 1, by + 4, w - 2, 1, '#120e0b');
      });
      // Ahead: a faint seam running down through the rock, and the veins waiting along it.
      if (live) {
        for (var su = len + 3; su < veinU(tn, 4); su += 2) if (hash(su, tn.seed, 13) < 0.5) px(g, X(su), F(su) - 7 + Math.round((hash(su, tn.seed, 14) - 0.5) * 3), 1, 1, '#0b0604');
        for (var vt = 0; vt < 5; vt++) {
          var vu = veinU(tn, vt);
          if (vu > len + 2) drawVein(g, X(vu), F(vu) - 6 + Math.round((hash(vt, tn.seed, 5) - 0.5) * 6), vt, t, 0.8, side);
        }
      }
      if (len < 1) return;
      var front = tn.caved ? collapseFront(tn, now) : 1e9, ck = tn.caved ? (now - tn.caveAt) / cdur(tn) : 0;
      var cover = {};   // columns an open cavern already covers (by roof height)
      tn.cavs.forEach(function (cv) { drawCavern(g, tn, cv, X, F, t, now, side, front, cover); });
      for (var u = 0; u < len; u++) {
        var x = X(u + 1);
        if (x < -1 || x > PW) continue;
        var e = len - u, nar = tn.stub ? 0 : e < 2 ? 3 : e < 3 ? 1 : 0;              // a rounded end
        var jt = (hash(u, tn.seed, 7) < 0.35 ? 1 : 0) + nar, jb = (hash(u, tn.seed, 9) < 0.25 ? 1 : 0) + (nar > 2 ? 1 : 0);
        var fu = F(u + 1), top = fu - 16 + jt, bot = fu - jb, slope = F(u + 2) - fu, cov = cover[u + 1];
        if (!(cov !== undefined && cov <= top)) {
          px(g, x, top - 2, 1, 1, '#6e5846'); px(g, x, top - 1, 1, 1, '#070403');   // a carved edge so it stands out from natural caves
          px(g, x, top, 1, bot - top, '#21140c');
          px(g, x, top, 1, 2, '#160d08');
          px(g, x, bot, 1, 1, '#4a3626'); px(g, x, bot + 1, 1, 2, '#070403'); px(g, x, bot + 3, 1, 1, '#5a4636');
        }
        if (u > 2 && e > 3) {
          if (slope > 1) { if (u % 2 === 0) px(g, x, bot - 1, 1, 1, css(WOOD, 0.8)); }          // steps cut into a steep ramp
          else { if (u % 3 === 0) px(g, x, bot - 1, 1, 1, css(WOOD_D, 0.9)); px(g, x, bot - 2, 1, 1, '#6b6f78'); }   // sleepers and rail
        }
        if (u > 2 && e > 2 && tn.digs >= 2) px(g, x, top, 1, 1, css(WOOD_D, 0.8));    // planks along the roof
        // Rubble piling up as the roof comes down.
        if (tn.caved && u >= front) {
          var lvl = clamp((ck * cdur(tn) - (len - u) / len * cdur(tn)) / 320, 0, 1);
          var h = Math.round((bot - top) * lvl * (0.85 + hash(u, tn.seed, 11) * 0.15));
          for (var yy = bot - h; yy < bot; yy++) px(g, x, yy, 1, 1, RUBBLE[Math.floor(hash(u, yy + tn.y, 3) * RUBBLE.length)]);
        }
      }
      if (tn.stub) drawStub(g, tn, X, F, now, side, len);
      // Timber frames at every vein you pass, a lantern on every other one, cracks as it gets long.
      for (var k = 1; k * str <= len - 3; k++) {
        var fu2 = k * str - 3, fx = X(fu2), yF = F(fu2), dgr = live ? tn.danger || 0 : 0, yT = yF - 16 + (dgr > 0.7 && k % 2 === 0 ? 1 : 0), broken = tn.caved && fu2 >= front;
        if (broken) { pline(g, fx - side * 3, yF - 3, fx + side * 2, yF - 9, css(WOOD_D, 1)); continue; }
        px(g, fx, yT + 1, 1, 15, css(WOOD_D, 1)); px(g, fx + side, yT + 1, 1, 15, css(WOOD, 0.9));
        px(g, fx - 3, yT + 1, 8, 1, css(WOOD, 1.1));
        pline(g, fx - side * 3, yT + 2, fx, yT + 5, css(WOOD_D, 1)); pline(g, fx + side * 4, yT + 2, fx + side, yT + 5, css(WOOD_D, 1));
        if (k % 2 === 1 && tn.active) {   // a hanging lantern
          var lx = fx + side * 4, fl = Math.sin(t * 9 + k) > -0.7 && Math.random() > dgr * 0.45;
          px(g, lx, yT + 2, 1, 2, '#3a3a3a'); px(g, lx - 1, yT + 4, 3, 3, '#3a2a1a'); px(g, lx, yT + 5, 1, 1, fl ? '#ffe08a' : '#ffb347');
        }
        if (dgr > 0.45) {   // the props are cracking
          pline(g, fx - 2, yT + 1, fx + 1, yT + 1 + Math.round(dgr * 3), '#0a0604');
          if (dgr > 0.7) pline(g, fx, yT + 5, fx + side, yT + 10, '#0a0604');
        }
        if (tn.digs >= 2 && !tn.caved) for (var c = 0; c < 5; c++) px(g, fx + side * (c + 5), F(fu2 + c + 5) - 15 + ((c * 7 + k) % 3 === 0 ? 1 : 0), 1, 1, '#050302');
      }
      // A minecart parked at the mouth once it's a proper tunnel.
      if (len > str * 1.6 && !(tn.caved && front < 14)) {
        var cx = X(5), cy = F(5);
        px(g, cx - 4, cy - 7, 9, 4, '#4a3a2c'); px(g, cx - 4, cy - 7, 9, 1, '#7d6a58'); px(g, cx - 3, cy - 6, 7, 1, '#2a1d14');
        px(g, cx - 3, cy - 3, 2, 2, '#1d1a22'); px(g, cx + 2, cy - 3, 2, 2, '#1d1a22');
      }
      // The veins you've broken into: the one you're standing at glows in the rock face.
      for (var gt = 0; gt < 5; gt++) {
        var gu = veinU(tn, gt);
        if (gu > len + 1 || (tn.caved && gu >= front)) continue;
        if (gt === tn.banked && !tn.taken && !tn.caved && gu >= len - 1) drawVein(g, X(gu + 1), F(gu) - 7, gt, t, 1, side);
        else if (gt <= tn.banked || gu < len - 2) { var rc = css(rgb(T.rarity[gt].color), 0.55); px(g, X(gu), F(gu) - 15, 2, 1, rc); px(g, X(gu) + side, F(gu) - 1, 1, 1, rc); }
      }
      tn.chunks.forEach(function (c) { var cx2 = X(c.u); px(g, cx2, Math.round(c.y - camY), c.sz, c.sz, c.c); });
      (tn.lost || []).forEach(function (q) {
        var tw = Math.sin(t * 2.5 + q.ph) > 0.8;
        px(g, X(q.u), F(q.u) + q.dy, 1, 1, tw ? '#ffffff' : T.rarity[q.tier].color);
      });
    });
  }
  // A Gold or Diamond vein sits in an open cavern: it bursts open when you break through,
  // with crystals on the walls, stalactites, drips, and the ore glittering on the far wall.
  function drawCavern(g, tn, cv, X, F, t, now, side, front, cover) {
    var k = clamp((now - cv.at) / 450, 0, 1), e = 1 - Math.pow(1 - k, 3), big = cv.tier >= 4;
    var rx = Math.round(Math.min(tn.str * (big ? 0.8 : 0.65), big ? 19 : 15) * e), ry = Math.round((big ? 20 : 16) * e);
    if (rx < 2 || ry < 2) return;
    var cu = cv.u + Math.round(rx * 0.35), fl = F(cv.u), cut = Math.round(ry * 0.45), cy = fl - cut, cx = X(cu);
    var col = rgb(T.rarity[cv.tier].color), seed = tn.seed % 97 + cv.tier;
    var bk = tn.caved ? clamp((now - tn.caveAt) / 600, 0, 1) : 0, buried = bk > 0;   // it's at the far end, so it goes first
    var ceil = function (dx) { return cy - Math.round(ry * Math.sqrt(Math.max(0, 1 - dx * dx / (rx * rx)))); };
    for (var dx = -rx; dx <= rx; dx++) {
      var uu = cu + dx * side, rough = Math.round(hash(dx + 40, seed, 71) * 2), y0 = ceil(dx) + rough, x = cx + dx;
      fl = F(uu);
      cover[uu] = Math.min(cover[uu] === undefined ? 1e9 : cover[uu], y0);
      px(g, x, y0 - 2, 1, 1, '#6e5846'); px(g, x, y0 - 1, 1, 1, '#070403');
      for (var wy = y0; wy < fl - 1; wy++) {   // the back wall picks up the crystals' colour towards the middle
        var gl = Math.max(0, 1 - Math.hypot(dx / rx, (wy - cy) / ry)) * 0.32 * e;
        px(g, x, wy, 1, 1, 'rgb(' + Math.round(26 + (col[0] - 26) * gl) + ',' + Math.round(16 + (col[1] - 16) * gl) + ',' + Math.round(10 + (col[2] - 10) * gl) + ')');
      }
      px(g, x, fl - 1, 1, 1, '#24170f'); px(g, x, fl, 1, 1, '#3a2a1c'); px(g, x, fl + 1, 1, 2, '#070403');
      if (buried) {   // the roof came down in here too
        var hh = Math.round((fl - y0) * (0.55 + hash(dx, seed, 72) * 0.25) * bk);
        for (var yy = fl - hh; yy < fl; yy++) px(g, x, yy, 1, 1, RUBBLE[Math.floor(hash(dx, yy, 3) * RUBBLE.length)]);
      }
    }
    fl = F(cv.u);
    if (bk >= 1) return;
    // Stalactites from the roof, stalagmites from the floor.
    for (var i = 0; i < 5; i++) {
      var sx = Math.round((hash(i, seed, 73) - 0.5) * rx * 1.6), sl = 2 + Math.round(hash(i, seed, 74) * 3 * e), sy = ceil(sx) + 1;
      for (var j = 0; j < sl; j++) px(g, cx + sx, sy + j, j < sl - 1 && i % 2 ? 2 : 1, 1, j ? '#3d342b' : '#4e4438');
      var mx = Math.round((hash(i, seed, 75) - 0.5) * rx * 1.4), ml = 1 + Math.round(hash(i, seed, 76) * 2 * e);
      for (var m = 0; m < ml; m++) px(g, cx + mx, fl - 1 - m, 1, 1, '#3d342b');
    }
    // Crystals of the vein's colour growing on the walls and floor, twinkling.
    var lit = css(col, 1), mid = css(col, 0.7), dk = css(col, 0.4);
    for (var c = 0; c < (big ? 9 : 6); c++) {
      var ang = hash(c, seed, 77) * Math.PI, ex = Math.round(Math.cos(ang) * rx * 0.85), onFloor = c % 3 === 0;
      var ey = onFloor ? fl - 1 : Math.round(cy - Math.sin(ang) * ry * 0.85) + 2;
      if (onFloor) ex = Math.round((hash(c, seed, 78) - 0.5) * rx * 1.5);
      var hgt = 2 + Math.round(hash(c, seed, 79) * (big ? 4 : 3) * e);
      for (var q = 0; q < hgt; q++) px(g, cx + ex, ey - q, 1, 1, q === hgt - 1 ? lit : q ? mid : dk);
      px(g, cx + ex + 1, ey - Math.floor(hgt / 2), 1, Math.ceil(hgt / 2), dk);
      if (Math.sin(t * 3 + c * 2.1) > 0.85) px(g, cx + ex, ey - hgt, 1, 1, '#ffffff');
    }
    // The ore itself, glittering across the far wall.
    var far = cu + Math.round(rx * 0.7);
    drawVein(g, X(far), fl - Math.round(ry * 0.5), cv.tier, t, 1, side);
    if (big) drawVein(g, X(cu + Math.round(rx * 0.2)), ceil(Math.round(rx * 0.2) * side) + 4, cv.tier, t + 1.3, 0.85, side);
    // Drips from the roof.
    if (tn.active && Math.random() < 0.04) match.fx.push({ x: cx + camX + Math.round((hash(Math.floor(t * 3), seed, 80) - 0.5) * rx), y: ceil(0) + camY + 2, vx: 0, vy: 10, g: 320, life: 0.45, c: '#7fb7e8', sz: 1 });
  }
  // A cave-in leaves a stubby side branch: the wrong turn, now full of rubble.
  function drawStub(g, tn, X, F, now, side, len) {
    var st = tn.stub, k = clamp((now - st.at) / 250, 0, 1), n = Math.round(9 * k), base = F(st.u);
    for (var i = 1; i <= n; i++) {
      var x = X(st.u + i), fl = base + (st.up ? -Math.round(i * 0.8) : Math.round(i * 0.6)), top = fl - 13 + (i > n - 2 ? 2 : 0);
      px(g, x, top - 1, 1, 1, '#070403'); px(g, x, top, 1, fl - top, '#170e09'); px(g, x, fl, 1, 1, '#3a2a1c');
      if (now > tn.caveAt) for (var yy = top; yy < fl; yy++) px(g, x, yy, 1, 1, RUBBLE[Math.floor(hash(i, yy + tn.y, 4) * RUBBLE.length)]);
    }
    if (now > tn.caveAt) {   // a snapped prop across the mouth of it
      pline(g, X(st.u), base - 12, X(st.u + 4), base - 2, css(WOOD_D, 1));
      // A warning board nailed up: keep out.
      var bx = X(st.u + 1) - 3, by = base - 21;
      px(g, bx + 3, by + 6, 1, 5, css(WOOD_D, 1));
      px(g, bx, by, 7, 7, css(WOOD, 0.9)); px(g, bx, by + 6, 7, 1, css(WOOD_D, 1));
      for (var q = 0; q < 5; q++) { px(g, bx + 1 + q, by + 1 + q, 1, 1, '#d63a2f'); px(g, bx + 5 - q, by + 1 + q, 1, 1, '#d63a2f'); }
    }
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
  function collapseFront(tn, now) { return tn.len * (1 - clamp((now - tn.caveAt) / cdur(tn), 0, 1)); }
  function updateCollapses(dt, now) {
    world.tunnels.forEach(function (tn) {
      if (!tn.caved || tn.done) return;
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW, k = (now - tn.caveAt) / cdur(tn);
      var yF = function (u) { return footY(tn, u) - 2; };
      if (k > 0 && k < 1) {
        var uf = collapseFront(tn, now);
        for (var n = 0; n < 4; n++) if (Math.random() < dt * 40) {   // chunks of roof
          var u = uf + rand(0, 10);
          tn.chunks.push({ u: u, y: yF(u) - 16, vy: rand(0, 30), floor: yF(u) - 1 - rand(0, 4), sz: Math.random() < 0.4 ? 3 : 2,
            c: RUBBLE[Math.floor(Math.random() * RUBBLE.length)] });
        }
        if (Math.random() < dt * 30) match.fx.push({ x: x0 + side * uf, y: yF(uf) - rand(2, 14), vx: -side * rand(10, 50), vy: rand(-30, 5), g: -10, life: 0.8, c: Math.random() < 0.5 ? '#a89880' : '#8a7a66', sz: 2 });
      }
      if (k >= 1 && !tn.puffed) {   // a cloud of dust blows out into the shaft
        tn.puffed = true;
        for (var d = 0; d < 40; d++) match.fx.push({ x: x0 + side * rand(0, 6), y: yF(0) - rand(0, 16), vx: -side * rand(20, 90), vy: rand(-40, 10), g: -6, life: 0.8 + Math.random() * 0.8, c: Math.random() < 0.5 ? '#b8a68c' : '#8a7a66', sz: Math.random() < 0.5 ? 3 : 2 });
      }
      tn.chunks.forEach(function (c) { if (c.y < c.floor) { c.vy += 420 * dt; c.y = Math.min(c.floor, c.y + c.vy * dt); } });
      if (k > 1.6) { tn.chunks = []; tn.done = true; }
    });
  }

  // A miner out of his cage: walking to the wall, digging, or heading home.
  function drawOutMiner(g, p, t, now) {
    if (!p.mOut || !p.tn) return;
    var side = p.i === 0 ? -1 : 1, x = Math.round(SHAFT_X[p.i] + side * p.mx) - camX, fy = footY(p.tn, p.mx - SHW) - camY + (p.flingY || 0);
    var moving = Math.abs(p.mVel || 0) > 5, step = moving && Math.floor(t * 10) % 2 === 0;
    drawMiner(g, x, fy, { face: p.mBack ? -side : side, look: p.look, team: T.colors.players[p.i], t: t, now: now,
      digging: now < p.digUntil, stunned: now < p.jamUntil, carry: p.carry, step: step, bob: step ? -1 : 0 });
  }

  function trailBit(tr, x, y, t) {
    var c = tr.rainbow ? 'hsl(' + Math.round((t * 160 + Math.random() * 60) % 360) + ',90%,62%)' : tr.colors[Math.floor(Math.random() * tr.colors.length)];
    if (tr.kind === 'bubble') return { x: x, y: y, vx: rand(-6, 6), vy: rand(-25, -8), g: -30, life: 0.9 + Math.random() * 0.6, c: c, sz: Math.random() < 0.4 ? 2 : 1 };
    if (tr.kind === 'star') return { x: x, y: y, vx: rand(-10, 10), vy: rand(-10, 10), g: 0, life: 0.7 + Math.random() * (tr.dense ? 1.6 : 0.8), c: c, sz: tr.dense && Math.random() < 0.25 ? 2 : 1 };
    if (tr.kind === 'ember') return { x: x, y: y, vx: rand(-12, 12), vy: rand(-55, -25), g: -30, life: 0.5 + Math.random() * 0.6, c: c, sz: 1 };
    if (tr.kind === 'coin') return { x: x, y: y, vx: rand(-25, 25), vy: rand(-50, -10), g: 240, life: 0.9 + Math.random() * 0.4, c: c, sz: 2 };
    if (tr.kind === 'ghost') return { x: x, y: y, vx: rand(-4, 4), vy: rand(-14, -4), g: -10, life: 1.2 + Math.random() * 0.8, c: c, sz: Math.random() < 0.5 ? 2 : 1 };
    if (tr.kind === 'bolt') return { x: x, y: y, vx: rand(-90, 90), vy: rand(-90, 40), g: 0, life: 0.08 + Math.random() * 0.12, c: c, sz: 1 };
    return { x: x, y: y, vx: rand(-8, 8), vy: rand(-40, -15), g: -20, life: 0.35 + Math.random() * 0.35, c: c, sz: Math.random() < 0.3 ? 2 : 1 };
  }
  function hslCol(h, s, l) { return 'hsl(' + Math.round(h % 360) + ',' + s + '%,' + l + '%)'; }
  // 'RB' in a palette means "cycle through the rainbow".
  function palCol(v, t, r, c) { return v === 'RB' ? hslCol((t || 0) * 140 + (r + c) * 24, 90, 64) : v; }
  function frameOf(it, t) { return it.frames ? it.frames[Math.floor((t || 0) * (it.fps || 5)) % it.frames.length] : it.rows; }
  function mixHex(a, b, k) { var A = rgb(a), B = rgb(b); return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * k) + ',' + Math.round(A[1] + (B[1] - A[1]) * k) + ',' + Math.round(A[2] + (B[2] - A[2]) * k) + ')'; }
  function flow(cols, t, speed) {   // smoothly through a list of colours
    var p = ((t || 0) * (speed || 0.7)) % cols.length, i = Math.floor(p);
    return mixHex(cols[i], cols[(i + 1) % cols.length], p - i);
  }
  function rowSprite(g, rows, pal, x, y, flip, t) {
    var w = rows[0].length;
    for (var r = 0; r < rows.length; r++) for (var c = 0; c < w; c++) {
      var ch = rows[r].charAt(flip ? w - 1 - c : c);
      if (pal[ch]) { g.fillStyle = palCol(pal[ch], t, r, c); g.fillRect(x + c, y + r, 1, 1); }
    }
  }

  // A cage with its miner, dressed in a look (see js/cosmetics.js). (sx, fy) is the
  // bottom centre of the cage. Used in the mine and in the Trading Post preview.
  function minerColors(look, team, t) {
    var O = look.outfit, shirt = team, shade = css(rgb(team), 0.7);
    if (O.rainbow) { shirt = hslCol(t * 90, 85, 60); shade = hslCol(t * 90, 75, 42); }
    else if (O.shimmer) { shirt = flow(O.shimmer, t); shade = flow(O.shimmer, t + 0.6); }
    else if (O.color) { shirt = O.color; shade = css(rgb(O.color), 0.7); }
    return { s: T.colors.explorerSkin, k: '#1a1010', h: '#6b4226', c: shirt, C: shade, B: '#3a2a1a', p: '#3d4f7a' };
  }
  // The miner on his own. sx is his middle; he stands on the row at fy - 2 (like a cage floor).
  function drawMiner(g, sx, fy, o) {
    var face = o.face, look = o.look, t = o.t, now = o.now, lean = o.lean || 0;
    var pal = minerColors(look, o.team, t), fpal = look.face.pal || {}, frows = frameOf(look.face, t) || {};
    var mx = sx - 4 + face * lean, my = fy - 14 + (o.stunned ? 1 : 0) + lean + (o.bob || 0);
    for (var r = 3; r < MINER.length; r++) {             // the hat goes on last
      var row = frows[r] || MINER[r], ox = 0, oy = 0;
      if (lean && r >= 10) { ox = -face; oy = -1; }      // feet stay planted
      if (o.step && r >= 10) row = r === 10 ? '...pp....' : '...kk....';   // mid-stride
      for (var c = 0; c < 9; c++) {
        var ch = row.charAt(face > 0 ? c : 8 - c), colr = fpal[ch] || pal[ch];
        if (look.outfit.sparkle && (ch === 'c' || ch === 'C') && hash(c, r, Math.floor(t * 6)) < 0.09) colr = '#ffffff';
        if (colr) { g.fillStyle = palCol(colr, t, r, c); g.fillRect(mx + c + ox, my + r + oy, 1, 1); }
      }
    }
    var hrows = frameOf(look.hat, t);
    rowSprite(g, hrows, look.hat.pal, mx, my - 1 - (hrows.length - 4), face < 0, t);
    // A glint running across a fancy hat (or beard) now and then.
    var gk = ((t || 0) * 0.8) % 2.2;
    if (look.hat.glint && gk < 1) px(g, mx + Math.round(gk * 8), my - 1 + ((Math.round(gk * 8) & 1) ? 1 : 0), 1, 1, '#ffffff');
    if (look.face.glint && gk > 1.1 && gk < 1.6) px(g, mx + (face > 0 ? 3 + Math.round((gk - 1.1) * 8) : 5 - Math.round((gk - 1.1) * 8)), my + 6, 1, 1, '#ffffff');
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
    if (F && look.cage.pulse) {   // the frame breathes between two colourings
      var pk = (Math.sin(t * 2.6) + 1) / 2, P2 = look.cage.pulse;
      F = { d: mixHex(F.d, P2.d, pk), l: mixHex(F.l, P2.l, pk), bars: mixHex(F.bars, P2.bars, pk), back: mixHex(F.back, P2.back, pk) };
    }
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
    if (look.cage.aura) for (var au = 0; au < 9; au++) {   // motes rising around the cage
      var ph = ((t || 0) * 0.55 + au / 9) % 1;
      if (ph > 0.88) continue;
      px(g, sx + Math.round(Math.sin(au * 2.4 + t * 1.7) * 11), fy - 1 - Math.round(ph * 28), 1, 1, look.cage.aura[au % look.cage.aura.length]);
    }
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
    var frw = frameOf(fl, t);
    if (frw) rowSprite(g, frw, fl.pal, fx0, fy - 25, false, t);
    else px(g, fx0, fy - 25, 4, 3, o.team);
    if (wave) px(g, face > 0 ? fx0 + 4 : fx0 - 1, fy - 24, 1, 1, frw ? palCol(fl.pal[frw[1].charAt(face > 0 ? 3 : 0)], t, 1, 3) : o.team);
    // The pet, riding on the back of the roof.
    var pet = look.pet;
    if (pet.frames) {
      var fr = pet.frames[Math.floor(t * (pet.fly ? 8 : 3)) % 2], pw = fr[0].length, ph = fr.length;
      var pxx = sx - face * 4 - Math.floor(pw / 2), pyy = fy - 18 - ph;
      if (pet.fly) pyy -= 4 + Math.round(Math.sin(t * 3) * 1.5);
      else if (pet.hop && Math.floor(t * 2.5) % 3 === 0) pyy -= 1;
      if (pet.id === 'wisp') for (var w = 0; w < 3; w++) px(g, pxx + 1 - face * (w + 2), pyy + 1 + Math.round(Math.sin(t * 6 + w) * 1), 1, 1, w ? '#7a5ab0' : '#c9a6ff');
      rowSprite(g, fr, pet.pal, pxx, pyy, face < 0, t);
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
      if (p.mOut && p.tn) src.push([SHAFT_X[p.i] + (p.i ? 1 : -1) * p.mx - camX, footY(p.tn, p.mx - SHW) - camY - 11, 46, 1.05]);
      else src.push([SHAFT_X[p.i] - camX + (p.i ? -2 : 2), cageY(p) - camY - 11, 44, 1.0]);
      var glow = p.look.pet.glow || p.look.cage.glow || p.look.hat.glow || p.look.face.glow;    // a wisp or a crystal cage lights up the dark
      if (glow) src.push([SHAFT_X[p.i] - camX + (p.i ? 4 : -4), cageY(p) - camY - 20, 26, 0.7]);
    });
    world.foes.forEach(function (f) { if (f.type.glow && f.claimed < 0) src.push([-camX, f.y - camY - 4, 20, 0.6]); });
    world.tunnels.forEach(function (tn) {
      if (!tn.active || tn.caved) return;
      var side = tn.si === 0 ? -1 : 1, x0 = SHAFT_X[tn.si] + side * SHW - camX, yy = tn.y - camY;
      if (yy < -30 - tn.deep || yy > PH + 30) return;
      var LY = function (u) { return footY(tn, u) - camY; };
      var gut = tn.danger || 0;   // lanterns gutter as the tunnel shakes
      for (var k = 1; k * tn.str <= tn.len - 3; k += 2) src.push([x0 + side * (k * tn.str + 1), LY(k * tn.str - 3) - 12, 24, (0.55 + Math.sin(t * 9 + k) * 0.05) * (1 - Math.random() * gut * 0.55)]);
      for (var vt = 2; vt < 5; vt++) if (veinU(tn, vt) > tn.len + 2) src.push([x0 + side * veinU(tn, vt), LY(veinU(tn, vt)) - 10, 8 + vt * 2, 0.35]);
      tn.cavs.forEach(function (cv) {   // a cavern glows with its crystals
        var k2 = clamp((performance.now() - cv.at) / 450, 0, 1);
        src.push([x0 + side * (cv.u + 5), LY(cv.u) - 12, (24 + cv.tier * 6) * k2, 0.85]);
      });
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
    var name = p.isBot ? 'RIVAL' : (match.local ? p.name : 'YOU');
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
      if (D.caved) bits.push(D.caved === 'caught' ? 'Caught!' : 'Caved in!');
      else if (D.leaving && !D.done) bits.push('Heading out with ' + T.rarity[D.banked.tier].name);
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
    return '<span class="ore" title="' + R.name + '"><i style="background:' + R.color + '"></i>' + n + '<b class="ore-name"> ' + R.name + '</b></span>';
  }
  window.MinedOreChip = oreChip;
  // Ranked: what this match did to your rating and rank.
  function rankResult(result, margin) {
    var box = $('#rank-result'); if (!box) return;
    if (!match.ranked || match.ranked.done) { box.classList.add('hidden'); return; }
    match.ranked.done = true;
    var R = window.Ranked, opp = match.ranked.opp, x = R.record(result, margin, opp);
    var dl = '<span class="delta ' + (x.delta >= 0 ? 'up' : 'down') + '">' + (x.delta >= 0 ? '+' : '') + x.delta + '</span>';
    var html = '<div class="rr-top">Ranked · vs ' + esc(opp.name) + ' ' + R.badge(opp.rating) + '</div>';
    if (x.placing) {
      var left = R.PLACEMENT - x.games;
      html += '<div class="rr-main">Placement match ' + x.games + ' of ' + R.PLACEMENT + ' <span class="rr-sub">(rating ' + dl + ')</span></div>' +
        '<div class="rr-sub">Your first ' + R.PLACEMENT + ' ranked games find your level. Play ' + left + ' more to reveal your rank.</div>';
    }
    else {
      var k = x.rankAfter;
      html += x.placed ? '<div class="promo">Placed: ' + R.badge(x.after) + '</div>'
        : x.promoted ? '<div class="promo">Promoted to ' + R.badge(x.after) + '!</div>'
        : x.demoted ? '<div class="demo">Dropped to ' + R.badge(x.after) + '</div>'
        : '<div class="rr-main">' + R.badge(x.after) + '</div>';
      html += '<div class="rank-bar" style="--rc:' + k.color + '"><div style="width:' + Math.round(k.progress * 100) + '%"></div></div>' +
        '<div class="rr-sub">' + x.before + ' → ' + x.after + ' ' + dl + (k.next ? ' · ' + (k.next - x.after) + ' to next rank' : '') + '</div>';
    }
    if (x.rewards.length) html += '<div class="rr-sub">Rank reward: <span class="wallet center">' + x.rewards.map(function (rw) { return oreChip(rw[0], '+' + rw[1]); }).join('') + '</span></div>';
    box.innerHTML = html;
    box.classList.remove('hidden');
    if (x.promoted || x.placed) Chip.jingle();
  }
  function finish() {
    if (!match || match.state === 'results') return;
    match.state = 'results';
    Sfx.end();
    var ps = match.players, a = ps[0], b = ps[1];
    var win = a.score === b.score ? (a.goal === b.goal ? null : (a.goal > b.goal ? a : b)) : (a.score > b.score ? a : b);
    if (match.live && match.live.view && match.live.view.phase === 'over') {   // live: the referee's result
      var w = match.live.view.winner; win = w < 0 ? null : w === match.live.seat ? a : b;
    }
    liveLeave();
    var most = match.count * (classic() ? T.rarity[T.rarity.length - 1].points : T.rarity.reduce(function (s, R) { return s + R.points; }, 0));
    $('#winner').textContent = win ? win.name + ' wins!' : "It's a tie!";
    var TL = match.live;
    if (TL && TL.team) {   // 2v2: the referee's team result
      var tw = TL.view && TL.view.winner, tv = TL.view && (TL.view.teams || TL.view.scores);
      $('#winner').textContent = (tw === 0 ? (TL.team === 'relay' ? a.name : 'You and ' + TL.mate) + ' win!' : tw === 1 ? TL.rivalTeam + ' win' : "It's a tie!") +
        (tv && TL.team === 'combined' ? ' · ' + tv[0] + ' v ' + tv[1] : '');
      if (TL.team === 'combined') win = tw === 0 ? a : null;   // (your teammate's column isn't the other side)
    }
    $('#result-cols').innerHTML = ps.map(function (p) {
      var items = p.log.map(function (l) {
        var R = l.tier >= 0 ? T.rarity[l.tier] : null;
        return '<li><span class="gem" style="background:' + (R ? R.color : '#5a2a2a') + '"></span>' +
          (R ? esc(l.gen ? l.a : nice(l.a)) : '<span style="opacity:.6">' + (l.caved ? 'Cave-in' : 'No answer') + '</span>') +
          ' <span style="margin-left:auto;opacity:.8">' + (R ? (l.pts || R.points) : 0) + '</span></li>';
      }).join('');
      return '<div class="rcol"><h3 style="color:' + T.colors.players[p.i] + '">' + esc(p.name) + (p === win ? ' 🏆' : '') + '</h3>' +
        '<div class="big-num">' + p.score + ' <span class="of">/ ' + most + '</span></div>' +
        '<div>' + T.words.depthName + ': ' + Math.round(p.maxY) + ' ' + T.words.unit + ' (' + esc(layerAt(p.maxY).name) + ')</div>' +
        '<ul>' + items + '</ul></div>';
    }).join('');
    againButton(match.friend ? (match.friend.party ? 'party' : 'rematch') : match.cup ? 'cup' : match.daily && match.live ? 'board' : 'again', match.friend || (match.cup && match.cup.id));
    if (match.cup && match.live) {   // a hosted tournament: you against the leader so far, then your place
      var cg = match.live.ghost, cmid = match.id, cid = match.cup.id;
      $('#winner').textContent = !cg ? 'First run in!' : win === a ? 'You beat ' + cg + '!' : win ? cg + ' stays on top' : 'Level with ' + cg + '!';
      setTimeout(function () {
        if (!window.MinedCloud) return;
        MinedCloud.social('mined_cup_board', { p_cup: cid }).then(function (r) {
          var me = r.data && r.data.top.filter(function (x) { return x.me; })[0];
          if (!match || match.id !== cmid || !me) return;
          $('#winner').textContent += ' · #' + me.rank + ' of ' + r.data.top.length + ' so far';
        });
      }, 700);
    } else if (match.daily && match.live) {   // the Daily Mineshaft: you against today's leader, then your place
      var gn = match.live.ghost, mid = match.id;
      $('#winner').textContent = !gn ? 'First run of the day!' : win === a ? 'You beat ' + gn + '!' : win ? gn + ' stays on top' : 'Level with ' + gn + '!';
      setTimeout(function () {
        if (!window.MinedCloud || !MinedCloud.board) return;
        MinedCloud.board().then(function (bd) {
          if (!match || match.id !== mid || !bd || !bd.me) return;
          $('#winner').textContent += ' · #' + bd.me.rank + ' of ' + bd.miners + ' today';
        });
      }, 700);
    } else if (match.daily) {
      var me = ps[0], best = 0;
      try { best = +localStorage.getItem(dailyKey()) || 0; if (me.score > best) localStorage.setItem(dailyKey(), me.score); } catch (e) { /* private mode */ }
      $('#winner').textContent += me.score > best ? '  New best today!' : '  Your best today: ' + best;
    }
    // Your haul: one ore per answer, plus a few bonuses. Spend them in the Trading Post.
    var haul = [0, 0, 0, 0, 0], extras = [], gotDaily = '';
    a.log.forEach(function (l) { if (l.tier >= 0) haul[l.tier]++; });
    var answers = haul.slice();
    if (!match.local && win === a && !(match.live && (match.live.kind === 'daily' || match.live.kind === 'cup') && !match.live.ghost)) {
      var bt = botProfile().beat;
      haul[bt]++; extras.push('+1 ' + T.rarity[bt].name + ' for beating ' + esc(b.name));
    }
    if (match.daily && Cos.profile.daily !== dailyKey()) {
      Cos.profile.daily = gotDaily = dailyKey();
      haul[3]++; extras.push('+1 Gold for today\'s Daily 7');
    }
    haul.forEach(function (n, t) { if (n) Cos.earn(t, n); });
    Cos.save();
    var result = win === a ? 'win' : win ? 'loss' : 'tie';
    rankResult(result, a.score - b.score);
    var ended = statMatch(match);
    ended.result = result; ended.done = match.ri; ended.secs = statSecs(match.playedAt);
    stat('match_end', ended);
    // Signed in: the server pays the same haul (it works out the bonuses itself), and its numbers win.
    if (window.MinedCloud) MinedCloud.finishMatch(match.ticket, { result: result, margin: a.score - b.score, answers: answers, daily: gotDaily });
    $('#haul').innerHTML = '<div class="haul-title">' + esc(a.name) + '\'s haul</div>' +
      '<div class="wallet">' + haul.map(function (n, t) { return n ? oreChip(t, '+' + n) : ''; }).join('') + '</div>' +
      (extras.length ? '<div class="haul-extra">' + extras.join(' · ') + '</div>' : '');
    $('#results').classList.remove('hidden');
    if (window.Music) Music.play('menu');
  }
})();
