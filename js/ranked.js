/*
  RANKED
  ------
  Your rating, your rank, and who you play.

  Every ranked match is the same format (7 prompts, Dig deeper, mixed topics),
  so ratings mean the same thing for everyone. The rating is Elo-style:
  beating a stronger opponent gains more, losing to a weaker one costs more,
  and the score margin counts too (a big win is worth more than a squeaker).

  Ranks run Coal III -> Coal I -> Copper -> Silver -> Gold -> Diamond (each
  III, II, I, 100 rating apart) -> Obsidian. The first 5 games are placement
  games: the rating moves fast while it finds your level.

  For now your opponent is a bot playing at its rating. Later, findOpponent()
  is the one place to swap in a real player near your rating (e.g. their
  recorded run on the same prompts, raced like a ghost).

  Saved with your cosmetics (window.Cosmetics.profile.ranked), on this device.
*/
(function () {
  'use strict';
  var Cos = window.Cosmetics;

  var PLACEMENT = 5;           // games before you get a rank
  var K_PLACE = 64, K = 30;    // how far one game can move your rating
  var START = 1000;            // where everyone starts (Copper II)
  var TIERS = [
    { name: 'Coal', color: '#8c8c96', ore: 0 },
    { name: 'Copper', color: '#e07b39', ore: 1 },
    { name: 'Silver', color: '#d8dde6', ore: 2 },
    { name: 'Gold', color: '#ffd23f', ore: 3 },
    { name: 'Diamond', color: '#6ef3ff', ore: 4 },
    { name: 'Obsidian', color: '#b07cff', ore: 4 }
  ];
  var ROMAN = ['I', 'II', 'III'];
  var BOT_NAMES = ['Rusty', 'Nugget', 'Flint', 'Gravel', 'Pyrite', 'Shale', 'Quartz', 'Dusty', 'Basalt', 'Cobble',
    'Slate', 'Ingot', 'Mica', 'Jasper', 'Tunnel Tom', 'Pickaxe Pat', 'Old Lode', 'Bucket'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function state() {
    var p = Cos.profile;
    if (!p.ranked) p.ranked = { rating: START, games: 0, wins: 0, losses: 0, ties: 0, peak: -1, last: [] };
    return p.ranked;
  }

  // 0 = Coal III ... 14 = Diamond I, 15 = Obsidian
  function step(r) { return clamp(Math.floor((r - 600) / 100), 0, 15); }
  function rankOf(r) {
    var s = step(r), t = Math.min(5, Math.floor(s / 3)), T = TIERS[t];
    var div = t === 5 ? '' : ROMAN[2 - (s % 3)];
    var lo = s === 0 ? -Infinity : 600 + s * 100, hi = s === 15 ? Infinity : 700 + s * 100;
    return {
      step: s, tier: t, name: T.name + (div ? ' ' + div : ''), tierName: T.name, div: div, color: T.color, ore: T.ore,
      progress: s === 15 ? 1 : s === 0 ? clamp((r - 500) / 200, 0, 1) : clamp((r - lo) / (hi - lo), 0, 1),
      next: s === 15 ? null : 700 + s * 100
    };
  }

  function expected(me, them) { return 1 / (1 + Math.pow(10, (them - me) / 400)); }

  var Ranked = {
    PLACEMENT: PLACEMENT, TIERS: TIERS,
    state: state, rankOf: rankOf,
    placing: function () { return state().games < PLACEMENT; },
    // Who you play. Today: a bot near your rating. Later: a real player (or their ghost run).
    findOpponent: function () {
      var me = state().rating;
      var r = Math.round(me + (Math.random() - 0.5) * 120);
      return { kind: 'bot', name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)], rating: r, rank: rankOf(r) };
    },
    // After a match. result: 'win' | 'loss' | 'tie' | 'forfeit'; margin: your score minus theirs.
    record: function (result, margin, opp) {
      var st = state(), before = st.rating, rb = rankOf(before), wasPlacing = st.games < PLACEMENT;
      var m = clamp(Math.abs(margin || 0) / 300, 0, 1);
      var S = result === 'win' ? 0.75 + 0.25 * m : result === 'tie' ? 0.5 : result === 'forfeit' ? 0 : 0.25 - 0.25 * m;
      var k = wasPlacing ? K_PLACE : K;
      var d = Math.round(k * (S - expected(before, opp.rating)));
      if (result === 'win') d = Math.max(d, 5);
      if (result === 'loss' || result === 'forfeit') d = Math.min(d, -5);
      st.rating = Math.max(100, before + d);
      st.games++;
      if (result === 'win') st.wins++; else if (result === 'tie') st.ties++; else st.losses++;
      st.last = [{ d: d, r: result }].concat(st.last || []).slice(0, 10);
      var ra = rankOf(st.rating), placed = wasPlacing && st.games >= PLACEMENT, rewards = [];
      // Ore for reaching a rank you've never reached before (no farming by dropping and climbing back).
      if (st.games >= PLACEMENT && ra.step > st.peak) {
        if (placed) rewards.push([ra.ore, 2]);
        else for (var s = st.peak + 1; s <= ra.step; s++) {
          var rk = rankOf(600 + s * 100 + 1);
          rewards.push([rk.ore, rk.div === 'III' || s === 15 ? 3 : 2]);
        }
        st.peak = ra.step;
      }
      rewards.forEach(function (rw) { Cos.earn(rw[0], rw[1]); });
      Cos.save();
      return { before: before, after: st.rating, delta: d, rankBefore: rb, rankAfter: ra, placing: st.games < PLACEMENT,
        placed: placed, games: st.games, promoted: !wasPlacing && ra.step > rb.step, demoted: !wasPlacing && ra.step < rb.step, rewards: rewards };
    }
  };

  // A little rank badge (a gem in the tier's colour, plus the name).
  Ranked.badge = function (r, extra) {
    var k = rankOf(r);
    return '<span class="rank-badge" style="--rc:' + k.color + '"><i></i>' + k.name + (extra || '') + '</span>';
  };

  window.Ranked = Ranked;
})();
