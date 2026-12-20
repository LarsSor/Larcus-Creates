/*
  MINED - the day and the weather above the mine.

  "Today" is the date in Toronto (Eastern time, EST in winter and EDT in
  summer), so every miner in the world flips to a new day at the same moment:
  midnight Eastern. The Daily 7 uses it.

  The weather is new each time someone opens MINED: picked at random when the
  page loads (never the same as their last visit). Coming back up to the
  surface after a match brings new weather too (reroll), unless the player
  changed it themselves with the weather button (shuffle + choose).
  Meteor showers and northern lights only show at night: the sky's own clock
  (js/game.js, 8e) runs day and night whatever the weather.
  The season decides what's possible (no thunderstorms in January, no snow in
  July).
*/
(function () {
  'use strict';

  var ZONE = 'America/Toronto';

  // Days since 1 Jan 1970 for the Eastern date, plus the month (1-12).
  function eastern(now) {
    var d = now || new Date();
    try {
      var o = {};
      new Intl.DateTimeFormat('en-US', { timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric' })
        .formatToParts(d).forEach(function (p) { o[p.type] = +p.value; });
      return { day: Math.round(Date.UTC(o.year, o.month - 1, o.day) / 864e5), month: o.month };
    } catch (e) {
      // Very old browsers without time zones: use EST all year.
      var s = new Date(d.getTime() - 5 * 36e5);
      return { day: Math.floor(s.getTime() / 864e5), month: s.getUTCMonth() + 1 };
    }
  }

  /*
    icon: a small symbol for the menu's weather chip. sky: top and bottom colours. clouds: how much sky is cloud (lower = more).
    sun: how strong the sun is (at night, with stars: the moon); warm: how much the sky warms by the horizon.
    land: how bright the hills and grass are; tint: blend the land toward a colour.
    fall: layers of things falling or blowing past (n per 300 px of screen,
    v = fall speed range, drift = sideways speed, sway, len = streak length).
    Layers are drawn in order, so put far (small, faint) ones first. gusts: wind that comes and goes.
    The rest switch effects on. It's all scenery: the weather never changes the game.
  */
  var RAIN = 'rgba(190,210,235,0.55)', WHITE = 'rgba(255,255,255,0.9)';
  var KINDS = {
    clear:    { icon: '☀', name: 'Clear',          sky: ['#3d7fd6', '#bfe6ff'], clouds: 0.68, cloud: '#ffffff', land: 1, sun: 1, warm: 0.45 },
    overcast: { icon: '☁', name: 'Overcast',       sky: ['#66768c', '#b6c0cc'], clouds: 0.5,  cloud: '#cdd3db', land: 0.8, sun: 0.3, warm: 0.15 },
    fog:      { icon: '≋', name: 'Foggy',          sky: ['#95a1ae', '#d6dbe0'], clouds: 0.62, cloud: '#e4e8ec', land: 0.85, sun: 0.35, warm: 0.12, fog: 0.55 },
    windy:    { icon: '≈', name: 'Windy',          sky: ['#4a86d0', '#c4e2f7'], clouds: 0.64, cloud: '#ffffff', land: 1, sun: 1, warm: 0.4, gusts: true,
                fall: [{ n: 34, v: [4, 18], drift: 120, sway: 5, len: 1, size: [2, 1], colors: ['#c58a3a', '#8f5a24', '#79a83f', '#d9b04a'] },
                       { n: 18, v: [0, 3], drift: 230, len: 7, color: 'rgba(255,255,255,0.35)' }] },
    rain:     { icon: '☂', name: 'Rain',           sky: ['#45556b', '#8e9caf'], clouds: 0.52, cloud: '#adb6c3', land: 0.74, sun: 0.12, warm: 0.1, puddles: true, splash: RAIN,
                fall: [{ n: 45, v: [120, 160], drift: -45, len: 3, color: 'rgba(170,190,215,0.28)' },
                       { n: 75, v: [170, 230], drift: -70, len: 5, color: RAIN }] },
    storm:    { icon: 'ϟ', name: 'Thunderstorm',   sky: ['#262d3c', '#596579'], clouds: 0.48, cloud: '#7b8495', land: 0.62, sun: 0, warm: 0.06, puddles: true, splash: RAIN, lightning: true,
                fall: [{ n: 70, v: [150, 200], drift: -60, len: 4, color: 'rgba(170,190,215,0.3)' },
                       { n: 150, v: [210, 270], drift: -95, len: 6, color: RAIN }] },
    hail:     { icon: '☂', name: 'Hail',           sky: ['#55606f', '#a7b0bb'], clouds: 0.5,  cloud: '#c3c9d1', land: 0.8, sun: 0.15, warm: 0.1, splash: 'rgba(245,250,255,0.95)', bounce: true,
                fall: [{ n: 70, v: [170, 230], drift: -12, len: 2, color: 'rgba(240,248,255,0.95)' },
                       { n: 30, v: [150, 200], drift: -20, len: 3, color: RAIN }] },
    snow:     { icon: '❄', name: 'Snow',           sky: ['#8ea2bc', '#e2eaf3'], clouds: 0.56, cloud: '#f3f6fa', land: 0.92, sun: 0.35, warm: 0.16, snowy: true, prints: true,
                fall: [{ n: 90, v: [22, 34], sway: 2, len: 1, color: 'rgba(255,255,255,0.6)' },
                       { n: 24, v: [9, 15], sway: 5, len: 1, size: [2, 2], color: WHITE }] },
    blizzard: { icon: '❄', name: 'Blizzard',       sky: ['#9aa9bb', '#dfe6ee'], clouds: 0.5,  cloud: '#eef2f6', land: 0.85, sun: 0.22, warm: 0.12, snowy: true, haze: [232, 238, 245, 0.32], gusts: true,
                fall: [{ n: 150, v: [55, 85], drift: -170, sway: 2, len: 2, color: 'rgba(225,232,242,0.7)' },
                       { n: 36, v: [28, 45], drift: -120, sway: 3, len: 1, size: [2, 2], color: 'rgba(255,255,255,0.95)' }] },
    ice:      { icon: '❄', name: 'Ice storm',      sky: ['#5d6f86', '#b6c4d3'], clouds: 0.52, cloud: '#c9d3de', land: 0.85, sun: 0.2, warm: 0.12, icy: true, tint: ['#bfe3f5', 0.4], glints: true, splash: 'rgba(215,240,255,0.9)',
                fall: [{ n: 90, v: [140, 190], drift: -20, len: 3, color: 'rgba(210,235,255,0.7)' }] },
    sand:     { icon: '≈', name: 'Sandstorm',      sky: ['#b8743a', '#e7b878'], clouds: 0.58, cloud: '#e9c493', land: 0.8, sun: 0.55, warm: 0.3, tint: ['#c9925a', 0.4], haze: [214, 150, 80, 0.3],
                fall: [{ n: 200, v: [4, 16], drift: -170, sway: 3, len: 2, color: 'rgba(232,182,112,0.75)' },
                       { n: 90, v: [2, 10], drift: -200, sway: 2, len: 3, color: 'rgba(150,92,40,0.75)' }] },
    heat:     { icon: '☀', name: 'Heat wave',      sky: ['#4f8fd8', '#ffe2a8'], clouds: 0.76, cloud: '#fff8e8', land: 1, sun: 1.2, warm: 0.6, tint: ['#c9b25a', 0.3], shimmer: true },
    tornado:  { icon: '☁', name: 'Tornado',        sky: ['#3e4a3f', '#8c9a86'], clouds: 0.48, cloud: '#6f7a70', land: 0.7, sun: 0.08, warm: 0.1, tornado: true,
                fall: [{ n: 40, v: [150, 200], drift: -50, len: 4, color: RAIN },
                       { n: 16, v: [4, 14], drift: 140, sway: 6, len: 1, size: [2, 1], colors: ['#6b4a2a', '#4f5a3a'] }] },
    meteors:  { icon: '☄', name: 'Meteor shower',  sky: ['#04071a', '#182446'], clouds: 0.82, cloud: '#252f48', land: 0.42, sun: 0.9, warm: 0.25, stars: true, meteors: true },
    aurora:   { icon: '✦', name: 'Northern lights', sky: ['#050a1c', '#1b2948'], clouds: 0.8, cloud: '#2a3550', land: 0.42, sun: 0.8, warm: 0.2, aurora: true, stars: true }
  };

  // How likely each kind is in a given month (1-12).
  function weights(m) {
    var winter = m === 12 || m <= 2, cold = m >= 11 || m <= 3, summer = m >= 6 && m <= 8;
    return {
      clear: 26, overcast: 16, fog: 7, windy: 8,
      rain: m >= 3 && m <= 11 ? 16 : 0,
      storm: m >= 5 && m <= 9 ? 8 : 0,
      hail: m >= 4 && m <= 9 ? 4 : 0,
      heat: summer ? 6 : 0,
      tornado: m >= 5 && m <= 8 ? 2 : 0,
      snow: winter ? 24 : cold ? 10 : 0,
      blizzard: winter ? 7 : cold ? 3 : 0,
      ice: winter ? 5 : cold ? 2 : 0,
      sand: 1.5,
      meteors: m === 8 || m === 12 ? 5 : 2,
      aurora: m >= 10 || m <= 3 ? 5 : 1
    };
  }

  // r (0..1) picks a kind for the month; skip leaves one kind out.
  function pick(month, r, skip) {
    var w = weights(month), tot = 0, k, last;
    if (skip && w[skip] !== undefined) w[skip] = 0;
    for (k in w) tot += w[k];
    r *= tot;
    for (k in w) { if (!w[k]) continue; last = k; r -= w[k]; if (r < 0) break; }
    var spec = KINDS[last], out = { key: last };
    for (var f in spec) out[f] = spec[f];
    return out;
  }

  // This visit's weather, different from the last visit's when we can remember it.
  var KEY = 'mined-last-weather', prev = '';
  try { prev = localStorage.getItem(KEY) || ''; } catch (e) { /* private mode */ }
  var visit = pick(eastern().month, Math.random(), prev);
  try { localStorage.setItem(KEY, visit.key); } catch (e) { /* private mode */ }

  // New weather for when you come back up from a match: never the same as what you went down in.
  // Weather the player picked themselves (the chip's menu) stays until they leave.
  var chosen = false;
  function reroll() {
    if (chosen) return visit;
    visit = pick(eastern().month, Math.random(), visit.key);
    try { localStorage.setItem(KEY, visit.key); } catch (e) { /* private mode */ }
    return visit;
  }

  // The weather button: the next weather, at random, going through every kind once before any comes round again.
  var bag = [];
  function shuffle() {
    if (!bag.length) {
      bag = Object.keys(KINDS);
      for (var i = bag.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
      if (bag[bag.length - 1] === visit.key) bag.unshift(bag.pop());   // (never the one already showing)
    }
    var k = bag.pop();
    return k === visit.key ? shuffle() : k;
  }

  window.MinedDay = {
    zone: ZONE,
    today: function () { return eastern().day; },
    weather: function () { return visit; },
    reroll: reroll,
    // The player picks the weather (any kind, whatever the season).
    choose: function (key) {
      var spec = KINDS[key]; if (!spec) return visit;
      var out = { key: key }; for (var f in spec) out[f] = spec[f];
      visit = out; chosen = true;
      try { localStorage.setItem(KEY, key); } catch (e) { /* private mode */ }
      return visit;
    },
    shuffle: shuffle,
    pick: pick,
    kinds: KINDS
  };
})();
