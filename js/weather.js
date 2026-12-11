/*
  MINED - the day and the weather above the mine.

  "Today" is the date in Toronto (Eastern time, EST in winter and EDT in
  summer), so every miner in the world flips to a new day at the same moment:
  midnight Eastern. The Daily 7 and the weather both use it.

  The weather is picked from the day number alone, so everyone gets the same
  sky on the same day. The season decides what's possible (no thunderstorms in
  January, no snow in July).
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

  // sky: top and bottom colours. clouds: how much sky is cloud (lower = more).
  // land: how bright the hills and grass are. The rest switch effects on.
  var KINDS = {
    sunny:  { name: 'Sunny',           sky: ['#3d7fd6', '#bfe6ff'], clouds: 0.68, cloud: '#ffffff', land: 1 },
    cloudy: { name: 'Cloudy',          sky: ['#6f86a6', '#c8d4e2'], clouds: 0.56, cloud: '#e9edf3', land: 0.88 },
    fog:    { name: 'Foggy',           sky: ['#95a1ae', '#d6dbe0'], clouds: 0.62, cloud: '#e4e8ec', land: 0.85, fog: 0.55 },
    rain:   { name: 'Rain',            sky: ['#4d5f77', '#9aa8b9'], clouds: 0.52, cloud: '#b3bcc8', land: 0.78, rain: 1 },
    storm:  { name: 'Thunderstorm',    sky: ['#262d3c', '#596579'], clouds: 0.48, cloud: '#7b8495', land: 0.62, rain: 1.8, lightning: true },
    snow:   { name: 'Snow',            sky: ['#8ea2bc', '#e2eaf3'], clouds: 0.56, cloud: '#f3f6fa', land: 0.92, snow: 1, snowy: true },
    aurora: { name: 'Northern lights', sky: ['#050a1c', '#1b2948'], clouds: 0.8,  cloud: '#2a3550', land: 0.42, aurora: true, stars: true }
  };

  // How likely each kind is in a given month (1-12).
  function weights(m) {
    var winter = m === 12 || m <= 2, cold = m >= 11 || m <= 3;
    return {
      sunny: 30, cloudy: 20, fog: 8,
      rain: m >= 3 && m <= 11 ? 18 : 0,
      storm: m >= 5 && m <= 9 ? 9 : 0,
      snow: winter ? 30 : cold ? 14 : 0,
      aurora: m >= 10 || m <= 3 ? 5 : 1
    };
  }

  function mix(n) {
    n = (n ^ 61) ^ (n >>> 16);
    n = Math.imul(n, 9); n ^= n >>> 4;
    n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15;
    return (n >>> 0) / 4294967296;
  }

  function weatherFor(e) {
    var w = weights(e.month), tot = 0, k;
    for (k in w) tot += w[k];
    var r = mix(e.day * 2654435761 + 7) * tot;
    for (k in w) { r -= w[k]; if (r < 0) break; }
    var spec = KINDS[k], out = { key: k, day: e.day };
    for (var f in spec) out[f] = spec[f];
    return out;
  }

  window.MinedDay = {
    zone: ZONE,
    today: function () { return eastern().day; },
    weather: function (now) { return weatherFor(eastern(now)); },
    kinds: KINDS
  };
})();
