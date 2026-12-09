/*
  LIFLE GAME
  ----------
  Sections, in order:
    1. Setup: stages, ratings, the daily prompts
    2. Answer matching (forgiving) + scoring
    3. Percentile (one function, swap for a real leaderboard later)
    4. Saving today's life (localStorage)
    5. Screens + effects (eyelids, white-out, points)
    6. The life: birth -> 4 stages -> death -> results
    7. Results, sharing, countdown, menu
*/
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ================= 1. Setup ================= */
  const STAGES = [
    { id: 'kid', name: 'Kid', plural: 'kids', age: 7, emoji: '🧸', color: '#7cc8ff',
      ranks: ['Confused Kid', 'Clueless Kid', 'Normal Kid', 'Clever Kid', 'Gifted Kid'] },
    { id: 'teen', name: 'Teen', plural: 'teens', age: 16, emoji: '🛹', color: '#ff9de2',
      ranks: ['Lost Teen', 'Clueless Teen', 'Regular Teen', 'Cool Teen', 'Certified Teen'] },
    { id: 'adult', name: 'Adult', plural: 'adults', age: 35, emoji: '💼', color: '#9fb3c8',
      ranks: ['Lost Adult', 'Struggling Adult', 'Average Adult', 'Sharp Adult', 'Model Adult'] },
    { id: 'elder', name: 'Elderly', plural: 'elders', age: 80, emoji: '👵', color: '#ffc98a',
      ranks: ['Lost Elder', 'Forgetful Elder', 'Steady Elder', 'Seasoned Elder', 'Wise Elder'] }
  ];
  // 0-24, 25-49, 50-74, 75-89, 90-100
  const tierOf = (pts) => (pts >= 90 ? 4 : pts >= 75 ? 3 : pts >= 50 ? 2 : pts >= 25 ? 1 : 0);
  const LIFE_TITLES = [
    [400, 'A Perfect Life'], [340, 'A Legendary Life'], [280, 'A Life Well Lived'],
    [200, 'A Pretty Good Life'], [120, 'A Bumpy Life'], [0, 'A Very Strange Life']
  ];
  const lifeTitle = (total) => LIFE_TITLES.find(([min]) => total >= min)[1];

  // Days are counted in the player's local calendar, so a new LIFLE starts at local midnight.
  const dayNumber = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const LAUNCH_DAY = dayNumber(new Date(2026, 11, 9)); // LIFLE #1
  function todayKey(d = new Date()) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function seededRandom(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Each stage walks through its own fixed shuffled order of prompts, one per day,
  // so no prompt repeats until the whole list has been used (30 prompts = 30 days).
  // Same date = same prompts for everyone. Adding prompts to the end of a list
  // changes the order, which is fine before launch but reshuffles days after it.
  function dailyPrompt(stageId, day) {
    const list = PROMPTS[stageId], n = list.length;
    const rand = seededRandom(hashStr('lifle:' + stageId));
    const order = list.map((_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    return list[order[((day % n) + n) % n]];
  }

  /* ================= 2. Answer matching ================= */
  const STOP = new Set(['a', 'an', 'the', 'my', 'your', 'some', 'to', 'i', 'im', 'id']);
  function norm(s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  // A tiny stemmer: "playing", "played", "plays" -> "plai"; "games", "gaming" -> "gam".
  function stem(w) {
    if (w.length <= 3) return w;
    if (w.endsWith('ies') && w.length > 4) w = w.slice(0, -3) + 'y';
    else if (w.endsWith('ing') && w.length >= 6) w = w.slice(0, -3);
    else if (w.endsWith('ed') && w.length >= 5) w = w.slice(0, -2);
    else if (w.endsWith('s') && !w.endsWith('ss') && w.length >= 4) w = w.slice(0, -1);
    if (w.endsWith('e') && w.length >= 4) w = w.slice(0, -1);
    if (w.length >= 4 && w[w.length - 1] === w[w.length - 2] && !/[aeiou]/.test(w[w.length - 1])) w = w.slice(0, -1);
    if (w.length >= 3 && w.endsWith('y')) w = w.slice(0, -1) + 'i';
    return w;
  }
  function prep(s) {
    const toks = norm(s).split(' ').filter((t) => t && !STOP.has(t)).map(stem);
    return { toks, flat: toks.join('') };
  }
  function editDistanceAtMost1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  }
  // Same word, or (when `fuzzy`) one typo in words of 5+ letters.
  const sameWord = (a, b, fuzzy) => a === b || (fuzzy && a.length >= 5 && b.length >= 5 && editDistanceAtMost1(a, b));
  // Where does the alias appear (as whole words, in order) in the answer?
  // Returns the matched word span { start, end } or null.
  function findSpan(ans, key, fuzzy) {
    if (!key.toks.length) return null;
    if (ans.flat === key.flat) return { start: 0, end: ans.toks.length };
    for (let i = 0; i + key.toks.length <= ans.toks.length; i++) {
      let ok = true;
      for (let j = 0; j < key.toks.length && ok; j++) ok = sameWord(ans.toks[i + j], key.toks[j], fuzzy);
      if (ok) return { start: i, end: i + key.toks.length };
    }
    return null;
  }
  // Which group does the answer match? If one match sits inside a longer one
  // ("games" inside "video games"), the longer, more specific match wins.
  // Otherwise the highest-scoring match wins. Typos only count when nothing
  // matches exactly (so "toast" never turns into "roast"). Unmatched answers score 0.
  function scoreAnswer(text, prompt) {
    const ans = prep(text);
    let hits = [];
    const collect = (fuzzy) => prompt.groups.forEach((g) => g.keys.forEach((k) => {
      const span = findSpan(ans, k, fuzzy);
      if (span) hits.push({ g, span });
    }));
    if (ans.toks.length) { collect(false); if (!hits.length) collect(true); }
    const inside = (a, b) => b.start <= a.start && a.end <= b.end && (b.end - b.start) > (a.end - a.start);
    const kept = hits.filter((h) => !hits.some((o) => o.g !== h.g && inside(h.span, o.span)));
    const best = kept.reduce((a, h) => (!a || h.g.pts > a.pts ? h.g : a), null);
    return best ? { points: best.pts, label: best.label } : { points: 0, label: null };
  }
  // Turn "Best, alias = 100 | Other = 80" into groups of prepared aliases.
  const PROMPTS = {};
  Object.keys(window.LIFLE_PROMPTS).forEach((stage) => {
    PROMPTS[stage] = window.LIFLE_PROMPTS[stage].map(([q, spec]) => ({
      q,
      groups: spec.split('|').map((g) => {
        const i = g.lastIndexOf('=');
        const aliases = g.slice(0, i).split(',').map((s) => s.trim()).filter(Boolean);
        return { label: aliases[0], pts: Number(g.slice(i + 1)), aliases, keys: aliases.map(prep) };
      })
    }));
  });

  const bestAnswer = (prompt) => prompt.groups.reduce((a, g) => (g.pts > a.pts ? g : a)).label;

  /* ================= 3. Percentile ================= */
  // "You lived better than N% of players today."
  // There is no server yet, so this estimates from a built-in bell curve of
  // scores. To use a real leaderboard later, replace only this function.
  function percentile(score, scope) {
    const curve = scope === 'total' ? { mean: 235, sd: 70 } : { mean: 60, sd: 24 };
    const z = (score - curve.mean) / curve.sd;
    // Normal distribution CDF (Abramowitz-Stegun approximation).
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    if (z > 0) p = 1 - p;
    return Math.max(1, Math.min(99, Math.round(p * 100)));
  }

  /* ================= 4. Saving today's life ================= */
  const SAVE_KEY = 'lifle-save-v1';
  let today, life; // life = { date, answers: [{ text, points, label }] }
  function loadLife() {
    const now = new Date();
    today = { key: todayKey(now), day: dayNumber(now) };
    today.number = today.day - LAUNCH_DAY + 1;
    today.prompts = STAGES.map((s) => dailyPrompt(s.id, today.day));
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* storage blocked */ }
    life = saved && saved.date === today.key && Array.isArray(saved.answers) ? saved : { date: today.key, answers: [] };
  }
  function saveLife() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(life)); } catch (e) { /* storage blocked */ }
  }
  const lifeDone = () => life.answers.length >= STAGES.length;

  /* ================= 5. Screens + effects ================= */
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  }
  // Scenes are built once and switched on/off.
  const scenesEl = $('#scenes');
  STAGES.forEach((s) => {
    const div = document.createElement('div');
    div.className = 'scene'; div.id = 'scene-' + s.id;
    div.innerHTML = window.LIFLE_SCENES[s.id]; // our own SVG markup from scenes.js, never player text
    scenesEl.appendChild(div);
  });
  // On tall (portrait) screens only the middle of a scene fits, so centre each
  // scene on its most interesting part instead (x position in the 1600-wide drawing).
  const SCENE_FOCUS = { kid: 960, teen: 800, adult: 800, elder: 1100 };
  function fitScenes() {
    const portrait = innerWidth < innerHeight;
    STAGES.forEach((s) => {
      const svg = document.getElementById('svg-' + s.id);
      if (svg) svg.setAttribute('viewBox', portrait ? `${SCENE_FOCUS[s.id] - 800} 0 1600 900` : '0 0 1600 900');
    });
  }
  window.addEventListener('resize', fitScenes);
  fitScenes();
  let sceneNow = null;
  function setScene(id) {
    sceneNow = id;
    scenesEl.querySelectorAll('.scene').forEach((d) => d.classList.toggle('active', d.id === 'scene-' + id));
  }
  setInterval(() => { if (sceneNow === 'elder') window.LIFLE_SCENE_TICK(scenesEl); }, 2600);

  // Fade something's opacity and wait for it.
  function fade(el, to, ms) {
    const from = getComputedStyle(el).opacity;
    const a = el.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    return a.finished.then(() => { el.style.opacity = to; a.cancel(); });
  }
  // Eyelids: 0 = shut, 1 = wide open. The eye shape stretches open and shut.
  const lidsEl = $('#lids'), eye = $('.eye');
  let lidOpen = 1;
  const eyeTf = (f) => `translate(-50%, -50%) scaleY(${(f * 1.3).toFixed(3)})`;
  function setLids(f) {
    lidOpen = f;
    eye.style.transform = eyeTf(f);
    lidsEl.classList.toggle('open', f >= 1);
  }
  function lids(to, ms, easing = 'ease-in-out') {
    lidsEl.classList.remove('open');
    const a = eye.animate([{ transform: eyeTf(lidOpen) }, { transform: eyeTf(to) }], { duration: ms, easing, fill: 'forwards' });
    return a.finished.then(() => { setLids(to); a.cancel(); });
  }
  const whiteout = $('#whiteout');

  function flashPoints(res) {
    const el = $('#points');
    el.className = 'points t' + tierOf(res.points);
    el.textContent = '';
    const num = document.createElement('div');
    num.className = 'num'; num.textContent = '+' + res.points;
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = res.points >= 100 ? 'Perfect! ' + res.label
      : res.points >= 75 ? 'Great! ' + res.label
      : res.points >= 40 ? 'Not bad: ' + res.label
      : res.points > 0 ? 'Hmm, not very age-like' : 'Nobody that age says that!';
    el.append(num, sub);
    void el.offsetWidth; el.classList.add('show');
    return sleep(1050).then(() => { el.className = 'points'; });
  }

  /* ================= 6. The life ================= */
  let busy = false;

  async function birth() {
    // Black, then first blinks at a blurry bright world, then white.
    show(null);
    setLids(0);
    const view = $('#birth');
    view.classList.add('on');
    view.style.filter = 'blur(26px) brightness(1.2)';
    await sleep(700);
    await lids(0.3, 650); await sleep(350);
    await lids(0, 260); await sleep(380);
    view.style.filter = 'blur(16px) brightness(1.25)';
    await lids(0.6, 550); await sleep(450);
    await lids(0, 220); await sleep(280);
    view.style.filter = 'blur(9px) brightness(1.35)';
    await lids(1, 700, 'ease-out'); await sleep(600);
    await fade(whiteout, 1, 900);
    view.classList.remove('on');
    enterStage(0);
    await sleep(250);
    await fade(whiteout, 0, 800);
  }

  function enterStage(i) {
    const s = STAGES[i], p = today.prompts[i];
    setScene(s.id);
    show('stage');
    $('#stage').classList.remove('fade');
    const label = $('#stage-label');
    label.textContent = `Age ${s.age} · ${s.name}`;
    label.classList.remove('pop'); void label.offsetWidth; label.classList.add('pop');
    document.querySelectorAll('.dots i').forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'now' : ''; });
    const box = $('#prompt');
    box.textContent = p.q;
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    const input = $('#answer');
    input.value = ''; input.disabled = false; $('#submit').disabled = false;
    input.focus({ preventScroll: true });
    busy = false;
  }

  async function submitAnswer() {
    if (busy) return;
    const input = $('#answer'), text = input.value.trim();
    if (!text) { input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); input.focus(); return; }
    busy = true;
    input.disabled = true; $('#submit').disabled = true;
    const i = life.answers.length, res = scoreAnswer(text, today.prompts[i]);
    life.answers.push({ text, points: res.points, label: res.label });
    saveLife();
    await flashPoints(res);
    if (i < STAGES.length - 1) {
      // Growing up is quick: a fast white flash into the next stage.
      await fade(whiteout, 1, 140);
      enterStage(i + 1);
      await fade(whiteout, 0, 380);
    } else {
      await death();
    }
  }

  async function death() {
    $('#stage').classList.add('fade');
    scenesEl.classList.add('dying');
    await sleep(500);
    await lids(0.45, 1200); await sleep(300);
    await lids(0.85, 800); await sleep(500);
    await lids(0.2, 1400); await sleep(400);
    await lids(0.55, 1000); await sleep(300);
    await lids(0, 1900); await sleep(700);
    await fade(whiteout, 1, 1400);
    await sleep(400);
    setLids(1);
    scenesEl.classList.remove('dying');
    setScene(null);
    renderResults();
    show('results');
    await fade(whiteout, 0, 1300);
    busy = false;
  }

  async function play() {
    if (busy) return;
    if (lifeDone()) { await quickFade(() => { renderResults(); show('results'); }); return; }
    busy = true;
    if (life.answers.length === 0) await birth();
    else await quickFade(() => enterStage(life.answers.length));
  }
  async function quickFade(fn) {
    await fade(whiteout, 1, 200); fn(); await fade(whiteout, 0, 350);
  }

  $('#answer-form').addEventListener('submit', (e) => { e.preventDefault(); submitAnswer(); });

  /* ================= 7. Results, sharing, countdown, menu ================= */
  function renderResults() {
    const total = life.answers.reduce((n, a) => n + a.points, 0);
    $('#res-num').textContent = `LIFLE #${today.number}`;
    $('#res-title').textContent = lifeTitle(total);
    $('#res-total').textContent = total;
    const pct = $('#res-pct');
    pct.textContent = 'You lived better than ';
    const b = document.createElement('b'); b.textContent = percentile(total, 'total') + '%';
    pct.append(b, ' of players today');

    const list = $('#res-stages');
    list.textContent = '';
    STAGES.forEach((s, i) => {
      const a = life.answers[i] || { text: '', points: 0 }, p = today.prompts[i];
      const card = el('div', 'res-card');
      card.style.setProperty('--c', s.color);
      const head = el('div', 'res-head');
      head.append(el('span', 'res-emoji', s.emoji), el('span', 'res-stage', `Age ${s.age} · ${s.name}`),
        el('span', 'res-rating', s.ranks[tierOf(a.points)]), el('span', 'res-pts', a.points + ' / 100'));
      const yours = el('p', 'res-line', 'Your answer: '); yours.append(el('b', '', a.text || '(none)'));
      const best = el('p', 'res-line', 'Best answer: '); best.append(el('b', '', bestAnswer(p)));
      card.append(head, el('p', 'res-q', p.q), yours, best,
        el('p', 'res-sub', `Better than ${percentile(a.points, 'stage')}% of ${s.plural} today`));
      list.append(card);
    });
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function shareText() {
    const total = life.answers.reduce((n, a) => n + a.points, 0);
    const rows = STAGES.map((s, i) => {
      // One square per 20 points, coloured by how good the answer was.
      const pts = (life.answers[i] || { points: 0 }).points, filled = Math.floor(pts / 20);
      const sq = pts >= 75 ? '🟩' : pts >= 40 ? '🟨' : '🟥';
      return `${s.emoji} ${sq.repeat(filled)}${'⬜'.repeat(5 - filled)} ${pts}`;
    });
    const url = /^https?:/.test(location.protocol) ? '\n' + location.href.split('#')[0].split('?')[0] : '';
    return `LIFLE #${today.number} · ${total}/400\n${rows.join('\n')}\n${lifeTitle(total)}${url}`;
  }
  async function share() {
    const text = shareText();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove();
    }
    toast(ok ? 'Copied to clipboard!' : 'Could not copy, sorry');
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  function countdownText() {
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((next - now) / 1000));
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  }
  function renderMenu() {
    const date = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    $('#menu-day').textContent = `LIFLE #${today.number} · ${date}`;
    const note = $('#menu-note');
    note.textContent = '';
    if (lifeDone()) {
      $('#play').textContent = "See today's life";
      note.append("You've lived today's life. Next LIFLE in ");
      const b = document.createElement('b'); b.id = 'menu-count'; b.textContent = countdownText();
      note.append(b);
    } else if (life.answers.length) {
      $('#play').textContent = 'Continue your life';
      note.textContent = `${life.answers.length} of 4 stages lived. Keep going!`;
    } else {
      $('#play').textContent = "Live today's life";
    }
  }
  setInterval(() => {
    if (todayKey() !== today.key && !busy) { loadLife(); renderMenu(); if ($('#results').classList.contains('active')) show('menu'); }
    const t = countdownText();
    const mc = $('#menu-count'); if (mc) mc.textContent = t;
    $('#res-count').textContent = t;
  }, 1000);

  function toMenu() { renderMenu(); show('menu'); setScene(null); }
  $('#play').addEventListener('click', play);
  $('#share').addEventListener('click', share);
  $('#to-menu').addEventListener('click', toMenu);
  const howto = $('#howto');
  function openHowto() { howto.classList.remove('hidden'); $('#howto-close').focus(); }
  function closeHowto() { howto.classList.add('hidden'); try { localStorage.setItem('lifle-seen-howto', '1'); } catch (e) { /* ignore */ } }
  $('#howto-open').addEventListener('click', openHowto);
  $('#howto-close').addEventListener('click', closeHowto);
  howto.addEventListener('click', (e) => { if (e.target === howto) closeHowto(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !howto.classList.contains('hidden')) closeHowto();
    else if (e.key === 'Enter' && $('#menu').classList.contains('active') && howto.classList.contains('hidden') && e.target.tagName !== 'BUTTON') play();
  });

  // Start
  loadLife();
  renderMenu();
  let seen = null;
  try { seen = localStorage.getItem('lifle-seen-howto'); } catch (e) { /* ignore */ }
  if (!seen && !life.answers.length) openHowto();
  $('#res-count').textContent = countdownText();

  // For testing in the browser console.
  window.LIFLE = { scoreAnswer, prep, PROMPTS, today: () => today, dailyPrompt, percentile };
})();
