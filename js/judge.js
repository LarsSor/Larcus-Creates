/*
  MINED - the answer checker.

  Is a typed answer in the mine, and how rare is it? This one file is used by
  the game in your browser AND by the server's referee (supabase/functions/
  referee), so both always agree on what counts.

  Prompts live in js/prompts/*.js. Each one lists its answers in five rarity
  tiers, from Coal (everyone says it) to Diamond (almost nobody thinks of it).
  "=" joins other ways of writing the same answer. Typed answers are matched
  loosely: case, accents, "the", plurals and small typos don't matter.

  Big answer banks (js/banks/) are added on top with addBank(). Their answers
  come after the handwritten ones, which always win.
*/
(function (root) {
  'use strict';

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

  // A prompt from js/prompts: [topic, prompt, Coal, Copper, Silver, Gold, Diamond].
  function parse(raw) {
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
  }
  // A prompt that exists only as a bank file ("Name a footballer who has played for Liverpool").
  function bankOnly(cat, q) { return { cat: cat, q: q, tiers: [[], [], [], [], []], map: {}, keys: [], bankOnly: true }; }

  // A bank file's answers, added to its prompt (once).
  function addBank(pr, tiers) {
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
  }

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
    if (!hit && !near && flat.length >= 3) {
      // "bald" for "Bald cat" when the prompt is about cats: the prompt's own words are optional.
      // Otherwise, if your words sit inside a longer answer, suggest it.
      var qw = {}, best = null;
      norm(pr.q).split(' ').forEach(function (w) { if (w.length >= 3) { qw[w] = 1; qw[/s$/.test(w) ? w.slice(0, -1) : w + 's'] = 1; } });
      for (var key in pr.map) {
        var ws = key.split(' ');
        if (ws.length < 2) continue;
        var core = ws.filter(function (w) { return !qw[w]; });
        if (core.length && core.length < ws.length && core.join('') === flat) { hit = pr.map[key]; break; }
        if ((' ' + key + ' ').indexOf(' ' + k + ' ') >= 0 && (!best || key.length < best.length)) best = key;
      }
      if (!hit && best) near = pr.map[best];
    }
    return hit ? { tier: hit.tier, name: hit.name, gen: hit.gen, typed: typed } : { tier: -1, typed: typed, near: near };
  }

  root.MinedJudge = { norm: norm, lev: lev, parse: parse, bankOnly: bankOnly, addBank: addBank, judge: judge };
})(typeof window !== 'undefined' ? window : globalThis);
