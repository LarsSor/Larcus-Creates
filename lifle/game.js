/*
  LIFLE GAME
  ----------
  Sections, in order:
    1. Setup: stages, ratings, the daily prompts
    2. Answer matching (forgiving) + scoring
    3. Percentile (one function, swap for a real leaderboard later)
    4. Saving today's life (localStorage)
    5. Your name, today's scenes, eyelids, effects (sound is in audio.js)
    6. The life: birth -> 5 stages -> death -> results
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
    { id: 'young', name: 'Young Adult', plural: 'young adults', age: 25, emoji: '☕', color: '#b9a8ff',
      ranks: ['Lost Twentysomething', 'Clueless Grad', 'Average Twentysomething', 'Savvy Twentysomething', 'Peak Twentysomething'] },
    { id: 'older', name: 'Older Adult', plural: 'older adults', age: 45, emoji: '💼', color: '#9fc8b8',
      ranks: ['Lost Adult', 'Frazzled Adult', 'Average Adult', 'Seasoned Adult', 'Model Adult'] },
    { id: 'elder', name: 'Elderly', plural: 'elders', age: 80, emoji: '👵', color: '#ffc98a',
      ranks: ['Lost Elder', 'Forgetful Elder', 'Steady Elder', 'Seasoned Elder', 'Wise Elder'] }
  ];
  // 0-24, 25-49, 50-74, 75-89, 90-100
  const tierOf = (pts) => (pts >= 90 ? 4 : pts >= 75 ? 3 : pts >= 50 ? 2 : pts >= 25 ? 1 : 0);
  const LIFE_TITLES = [
    [500, 'A Perfect Life'], [440, 'A Legendary Life'], [370, 'A Life Well Lived'],
    [290, 'A Pretty Good Life'], [200, 'A Bumpy Life'], [100, 'A Chaotic Life'], [0, 'A Very Strange Life']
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
  // Words that mean the same thing are treated as one word everywhere, so every
  // prompt understands "mom", "mum" and "mother" alike.
  const SAME = {};
  [['mum', 'mom', 'mommy', 'mummy', 'mother', 'mama', 'momma'], ['dad', 'daddy', 'father', 'papa'],
   ['grandma', 'granny', 'nana', 'nan', 'nanna', 'grandmother', 'gran', 'grandmom'],
   ['grandpa', 'grandad', 'granddad', 'grandfather', 'gramps', 'grampa', 'pops'],
   ['grandkids', 'grandkid', 'grandchildren', 'grandchild', 'grandson', 'granddaughter', 'grandsons', 'granddaughters'],
   ['tv', 'television', 'telly'], ['movie', 'movies', 'film', 'films'], ['colour', 'color'], ['favourite', 'favorite'],
   ['bf', 'boyfriend'], ['gf', 'girlfriend'], ['bff', 'bestie'], ['pic', 'pics', 'picture', 'pictures', 'photo', 'photos'],
   ['ok', 'okay'], ['grey', 'gray'], ['neighbour', 'neighbor', 'neighbours', 'neighbors'], ['xmas', 'christmas'],
   ['vid', 'vids', 'video', 'videos'], ['uni', 'university', 'college'], ['mate', 'mates', 'friend', 'friends', 'pal', 'pals', 'buddies', 'buddy'],
   // UK / US spellings, so either one matches everywhere
   ['pyjamas', 'pajamas'], ['colouring', 'coloring'], ['doughnut', 'donut', 'doughnuts', 'donuts'], ['yoghurt', 'yogurt'],
   ['jewellery', 'jewelry'], ['centre', 'center'], ['travelling', 'traveling'], ['socialise', 'socialize'],
   ['apologise', 'apologize'], ['humour', 'humor'], ['defence', 'defense'], ['theatre', 'theater'], ['licence', 'license'],
   ['practise', 'practice'], ['mould', 'mold'], ['neighbourhood', 'neighborhood'], ['flavour', 'flavor'], ['programme', 'program']
  ].forEach((g) => g.forEach((w) => { SAME[w] = g[0]; }));
  function prep(s) {
    const toks = norm(s).split(' ').filter((t) => t && !STOP.has(t)).map((t) => SAME[t] || t).map(stem);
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
  // If the answer still matches more than one different group, it scores the
  // LOWEST of them, so listing lots of guesses ("snacks pencils toys books lunch")
  // never pays off. Typos only count when nothing matches exactly (so "toast"
  // never turns into "roast"). Unmatched answers score 0.
  const LIST_PENALTY = 30; // points lost for listing several different answers at once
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
    // Anti-listing rule: if the answer matched 2 or more DIFFERENT groups ("sports car motorbike boat"),
    // take the lowest-scoring group and subtract LIST_PENALTY. A longer match that contains a shorter
    // one ("video games" contains "games") was already merged into one match by the filter above.
    const pick = kept.reduce((a, h) => (!a || h.g.pts < a.pts ? h.g : a), null);
    if (!pick) return { points: 0, label: null, listed: false };
    const listed = new Set(kept.map((h) => h.g)).size >= 2;
    return { points: listed ? Math.max(0, pick.pts - LIST_PENALTY) : pick.pts, label: pick.label, listed };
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
    const curve = scope === 'total' ? { mean: 295, sd: 85 } : { mean: 60, sd: 24 };
    const z = (score - curve.mean) / curve.sd;
    // Normal distribution CDF (Abramowitz-Stegun approximation).
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp(-z * z / 2);
    let p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    if (z > 0) p = 1 - p;
    return Math.max(1, Math.min(99, Math.round(p * 100)));
  }

  // A perfect stage answer (100) always beats 99% (the bell curve alone would say 95%).
  const stagePct = (pts) => (pts >= 100 ? 99 : percentile(pts, 'stage'));

  /* ================= 4. Saving today's life ================= */
  const SAVE_KEY = 'lifle-save-v2'; // v2 = five stages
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

  // Lifetime stats: lives lived, daily streak, best and average score.
  const STATS_KEY = 'lifle-stats-v1';
  function loadStats() {
    let st = null;
    try { st = JSON.parse(localStorage.getItem(STATS_KEY)); } catch (e) { /* storage blocked */ }
    return Object.assign({ played: 0, streak: 0, maxStreak: 0, lastDay: null, best: 0, sum: 0 }, st || {});
  }
  // A streak only counts if you played yesterday too (or today already).
  function currentStreak(st) { return st.lastDay === today.day || st.lastDay === today.day - 1 ? st.streak : 0; }
  function recordLife(total) {
    const st = loadStats();
    if (st.lastDay === today.day) return st; // already counted today
    st.streak = st.lastDay === today.day - 1 ? st.streak + 1 : 1;
    st.maxStreak = Math.max(st.maxStreak, st.streak);
    st.lastDay = today.day; st.played += 1; st.sum += total; st.best = Math.max(st.best, total);
    try { localStorage.setItem(STATS_KEY, JSON.stringify(st)); } catch (e) { /* storage blocked */ }
    return st;
  }

  /* ================= 5. Your name, scenes, eyelids, effects ================= */
  const A = window.LIFLE_AUDIO;
  const NAME_KEY = 'lifle-name';
  let playerName = '';
  try { playerName = localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* storage blocked */ }
  const nm = () => playerName || 'Friend';
  // Letters, spaces, hyphens and apostrophes only; neat capitalisation.
  const cleanName = (s) => s.replace(/[^\p{L}\p{M} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14)
    .replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  const escXML = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  }

  // Each stage has several scenes (scenes/*.js). Every day picks one per stage,
  // the same for everyone, and never the same scene two days running.
  const SCENES = window.LIFLE_SCENES;
  function dailyScene(stageId, day) {
    const list = SCENES[stageId], n = list.length;
    if (n < 2) return list[0];
    const order = (block) => {
      const rand = seededRandom(hashStr(`scene:${stageId}:${block}`)), o = list.map((_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
      return o;
    };
    const block = Math.floor(day / n), o = order(block);
    if (o[0] === order(block - 1)[n - 1]) [o[0], o[1]] = [o[1], o[0]];
    return list[o[((day % n) + n) % n]];
  }

  // Scenes are built when first needed: a stack of SVG layers, back to front.
  const scenesEl = $('#scenes');
  const built = {}, cssAdded = new Set();
  function buildScene(key, scene) {
    const have = built[key];
    if (have && have.scene === scene && have.name === nm()) return have;
    if (have) have.div.remove();
    if (!cssAdded.has(scene.id)) {
      const st = document.createElement('style');
      st.textContent = scene.css || '';
      document.head.appendChild(st); cssAdded.add(scene.id);
    }
    const div = document.createElement('div');
    div.className = 'scene';
    scene.layers.forEach((l) => {
      const ly = document.createElement('div');
      ly.className = 'layer';
      ly.style.setProperty('--d', l.depth || 0);
      ly.dataset.blur = l.blur || 0;
      // Our own SVG markup from scenes/*.js. The only player text is the name, escaped.
      ly.innerHTML = l.svg.replace(/\{NAME\}/g, escXML(nm().toUpperCase()));
      div.appendChild(ly);
    });
    scenesEl.appendChild(div);
    window.LIFLE_FX.attach(div, scene); // lighting, light shafts and colour grading (fx.js)
    built[key] = { div, scene, name: nm() };
    fitScene(built[key]);
    return built[key];
  }
  // On tall (portrait) screens only the middle of a scene fits, so centre it on the
  // scene's most interesting part. Blur is scaled so depth of field looks the same on any screen.
  function fitScene(b) {
    const portrait = innerWidth < innerHeight, scale = Math.max(innerWidth / 1600, innerHeight / 900);
    b.div.querySelectorAll('.layer').forEach((ly) => {
      const blur = Number(ly.dataset.blur);
      // Light depth of field, kept crisp. The farthest layers also get a little haze (softer colour
      // and contrast), the way distant things look through air.
      const far = Number(ly.style.getPropertyValue('--d')) < 0.2;
      ly.style.filter = (blur ? `blur(${(blur * scale * 0.55).toFixed(2)}px)` : '') + (far ? ' saturate(.86) contrast(.94)' : '');
      const svg = ly.querySelector('svg');
      if (svg) svg.setAttribute('viewBox', portrait ? `${(b.scene.focus || 800) - 800} 0 1600 900` : '0 0 1600 900');
    });
  }
  window.addEventListener('resize', () => Object.values(built).forEach(fitScene));
  const sceneFor = (stageId) => buildScene(stageId, dailyScene(stageId, today.day));

  let sceneNow = null;
  function setScene(key) {
    sceneNow = key ? built[key] : null;
    scenesEl.querySelectorAll('.scene').forEach((d) => d.classList.toggle('active', !!sceneNow && d === sceneNow.div));
    A.ambience(sceneNow ? sceneNow.scene.sound : null);
    window.LIFLE_FX.show(sceneNow ? sceneNow.scene : null); // switch the floating particles to this scene
  }
  // Some scenes change over time (the bingo caller calls a new number, out loud).
  setInterval(() => {
    if (!sceneNow || !sceneNow.scene.tick || document.hidden) return;
    const said = sceneNow.scene.tick(sceneNow.div);
    if (said && $('#stage').classList.contains('active')) A.bingo(said);
  }, 2800);
  // Parallax camera: the layers glide toward where you point (mouse or finger),
  // easing in smoothly instead of jumping. When you stop moving (and on phones)
  // the view drifts very slightly, like a camera held by a person. It all runs
  // in one loop that redraws once per screen frame, so it never stutters.
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = { tx: 0, ty: 0, x: 0, y: 0, last: 0, moved: -1e9 };
  window.LIFLE_FX.follow(cam); // particles and lens flare move with the camera too
  window.addEventListener('pointermove', (e) => {
    if (calmMotion) return; // "reduce motion" setting: keep the scene still
    cam.tx = (e.clientX / innerWidth) * 2 - 1;
    cam.ty = (e.clientY / innerHeight) * 2 - 1;
    cam.moved = performance.now();
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { cam.tx = 0; cam.ty = 0; }); // pointer left the window: settle back to the middle
  function cameraFrame(now) {
    const dt = Math.min(64, now - (cam.last || now));
    cam.last = now;
    // Hand-held sway: two slow, out-of-step waves per direction, faded in after 1.5s of stillness.
    const still = calmMotion ? 0 : Math.min(1, Math.max(0, (now - cam.moved - 1500) / 2500));
    const t = now / 1000;
    const swayX = (Math.sin(t * 0.23) + 0.5 * Math.sin(t * 0.61 + 1.3)) * 0.3 * still;
    const swayY = (Math.sin(t * 0.31 + 0.7) + 0.5 * Math.sin(t * 0.53)) * 0.22 * still;
    // ...and the camera breathes in and out very slowly (a tiny zoom).
    const zoom = calmMotion ? 1.05 : 1.06 + Math.sin(t * 0.19) * 0.01;
    // Ease toward the target: covers about 63% of the distance every 0.3s, whatever the frame rate.
    const k = 1 - Math.exp(-dt / 300);
    cam.x += (cam.tx + swayX - cam.x) * k;
    cam.y += (cam.ty + swayY - cam.y) * k;
    if (sceneNow) {
      sceneNow.div.querySelectorAll('.layer').forEach((ly) => {
        const d = Number(ly.style.getPropertyValue('--d')) || 0;
        const tf = `translate3d(${(-cam.x * d * 40).toFixed(2)}px, ${(-cam.y * d * 24).toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;
        if (ly.style.transform !== tf) ly.style.transform = tf; // only touch the page when something moved
      });
    }
    requestAnimationFrame(cameraFrame);
  }
  requestAnimationFrame(cameraFrame);

  // Pull the whole view in or out of focus (blur in px, brightness).
  function focusView(blur, bright, ms) {
    scenesEl.style.transition = `filter ${ms}ms ease-out`;
    scenesEl.style.filter = `blur(${blur}px) brightness(${bright})`;
  }
  function clearFocus() { scenesEl.style.transition = 'none'; scenesEl.style.filter = ''; }

  // Fade something's opacity and wait for it.
  function fade(el, to, ms) {
    const from = getComputedStyle(el).opacity;
    const a = el.animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    return a.finished.then(() => { el.style.opacity = to; a.cancel(); });
  }

  /* Eyelids: an eye-shaped opening with soft edges and a dark lash line, redrawn
     every frame. 0 = shut, 1 = wide open. The upper lid travels further than the
     lower one, like a real eye. With `lidWarm`, shut lids glow red from bright light. */
  const lidsEl = $('#lids');
  lidsEl.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs>
    <radialGradient id="lid-warm" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="#8a2410"/><stop offset=".55" stop-color="#4a0c06"/><stop offset="1" stop-color="#140202"/></radialGradient>
    <filter id="lid-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.1 2.4"/></filter>
    <filter id="lid-lashes" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".5 .9"/></filter></defs>
    <path id="lid-dark" fill="#050303" fill-rule="evenodd" filter="url(#lid-soft)"/>
    <path id="lid-glow" fill="url(#lid-warm)" fill-rule="evenodd" filter="url(#lid-soft)" opacity="0"/>
    <path id="lid-lash" fill="none" stroke="#000" stroke-width="3" filter="url(#lid-lashes)"/>
    <path id="lid-low" fill="none" stroke="#000" stroke-width="1.4" opacity=".6" filter="url(#lid-lashes)"/></svg>`;
  const lidDark = $('#lid-dark'), lidGlow = $('#lid-glow'), lidLash = $('#lid-lash'), lidLow = $('#lid-low');
  let lidOpen = 1, lidWarm = 0;
  function setLids(f) {
    lidOpen = f;
    lidsEl.classList.toggle('on', f < 0.999);
    if (f >= 0.999) return;
    // Quadratic curves from far left to far right; the control point sets how high each lid sits.
    const up = 50 - f * 84, lo = 50 + f * 60;
    const cu = 2 * (up - 25), cl = 2 * (lo - 25);
    const hole = `M-60 50 Q50 ${cu.toFixed(2)} 160 50 Q50 ${cl.toFixed(2)} -60 50 Z`;
    const d = `M-30 -30 H130 V130 H-30 Z ${hole}`;
    lidDark.setAttribute('d', d); lidGlow.setAttribute('d', d);
    lidGlow.setAttribute('opacity', (lidWarm * (1 - f * 0.5)).toFixed(3));
    lidLash.setAttribute('d', `M-60 50 Q50 ${cu.toFixed(2)} 160 50`);
    lidLow.setAttribute('d', `M-60 50 Q50 ${cl.toFixed(2)} 160 50`);
  }
  const EASE = {
    inOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    out: (t) => 1 - Math.pow(1 - t, 3),
    in: (t) => t * t * t
  };
  // Each new eyelid movement gets a number; an older movement still running sees
  // the number has changed and stops, so two movements never fight each other.
  let lidRun = 0;
  const stopLids = () => { lidRun++; };
  function lids(to, ms, ease = 'inOut') {
    const from = lidOpen, t0 = performance.now(), run = ++lidRun;
    return new Promise((done) => {
      const step = (t) => {
        if (run !== lidRun) { done(); return; } // a newer movement took over
        const k = Math.min(1, (t - t0) / ms);
        setLids(from + (to - from) * EASE[ease](k));
        if (k < 1) next(); else done();
      };
      // requestAnimationFrame pauses in background tabs, so fall back to a timer there.
      const next = () => (document.hidden ? setTimeout(() => step(performance.now()), 50) : requestAnimationFrame(step));
      next();
    });
  }
  // A real blink: snaps shut, opens more slowly.
  async function blink() { await lids(0, 85, 'in'); await sleep(50); await lids(1, 260, 'out'); }

  const whiteout = $('#whiteout'), captionEl = $('#caption');
  function caption(text, small, mid) {
    captionEl.textContent = '';
    if (!text) { captionEl.classList.remove('show'); return; }
    captionEl.append(text);
    if (small) { const s = document.createElement('small'); s.textContent = small; captionEl.append(s); }
    captionEl.classList.toggle('mid', !!mid);
    captionEl.classList.add('show');
  }

  function flashPoints(res) {
    const el = $('#points');
    el.className = 'points t' + tierOf(res.points);
    el.textContent = '';
    const num = document.createElement('div');
    num.className = 'num'; num.textContent = '+' + res.points;
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = res.listed ? 'Pick one answer!' // they listed several answers
      : res.points >= 100 ? `Perfect, ${nm()}! ${res.label}`
      : res.points >= 75 ? 'Great! ' + res.label
      : res.points >= 40 ? 'Not bad: ' + res.label
      : res.points > 0 ? 'Hmm, not very age-like' : `Nobody that age says that, ${nm()}!`;
    // Under that: what most people said (or praise if they said it too).
    const most = document.createElement('div');
    most.className = 'most';
    most.textContent = res.label && res.label === res.best ? 'You said what most people said!' : `Most said: ${res.best}`;
    el.append(num, sub, most);
    void el.offsetWidth; el.classList.add('show');
    A.sfx('chime', tierOf(res.points));
    return sleep(1650).then(() => { el.className = 'points'; }); // 0.6s longer than before, to read the top answer
  }

  /* ================= 6. The life ================= */
  let busy = false;
  const MAX_WORDS = 5; // longer answers are blocked, so nobody can list every guess
  const TIME_LIMIT = 30; // seconds per question

  // --- The 30-second timer ---
  // Counts down only while the page is visible (a phone call or switching tabs pauses it).
  // At 10s left it turns amber, at 5s red with a tick each second. At 0 the answer is sent.
  const timerEl = $('#timer'), timerFill = $('#timer-fill'), timerNum = $('#timer-num');
  let timerId = null, timeLeft = 0, timerLast = 0, lastShown = -1;
  // The time left is saved (under its own key, so the life save format is unchanged)
  // about once a second, so refreshing mid-question resumes the clock instead of restarting it.
  const TIMER_KEY = 'lifle-timer-v1';
  function saveTimer(q) {
    try { localStorage.setItem(TIMER_KEY, JSON.stringify({ date: today.key, q, left: Math.round(timeLeft) })); } catch (e) { /* storage blocked */ }
  }
  function clearSavedTimer() { try { localStorage.removeItem(TIMER_KEY); } catch (e) { /* storage blocked */ } }
  function savedTimeFor(q) {
    try {
      const t = JSON.parse(localStorage.getItem(TIMER_KEY));
      if (t && t.date === today.key && t.q === q && t.left > 0) return Math.min(TIME_LIMIT * 1000, Math.max(1000, t.left));
    } catch (e) { /* storage blocked or bad data */ }
    return TIME_LIMIT * 1000;
  }
  function startTimer() {
    stopTimer();
    timeLeft = savedTimeFor(life.answers.length); timerLast = performance.now(); lastShown = -1;
    timerEl.classList.remove('off', 'low', 'danger');
    timerId = setInterval(tickTimer, 50);
    tickTimer();
  }
  // Stops the countdown and hides the bar (it reappears when the next question starts).
  function stopTimer() { clearInterval(timerId); timerId = null; timerEl.classList.add('off'); }
  function tickTimer() {
    const now = performance.now(), dt = now - timerLast;
    timerLast = now;
    if (!document.hidden) timeLeft = Math.max(0, timeLeft - dt);
    const secs = Math.ceil(timeLeft / 1000);
    timerFill.style.transform = `scaleX(${(timeLeft / (TIME_LIMIT * 1000)).toFixed(4)})`;
    if (secs !== lastShown) {
      lastShown = secs;
      timerNum.textContent = secs;
      saveTimer(life.answers.length); // remember the time left (once a second)
      timerEl.classList.toggle('low', secs <= 10 && secs > 5);
      timerEl.classList.toggle('danger', secs <= 5);
      if (secs <= 5 && secs > 0) { A.sfx('click'); timerNum.style.animation = 'none'; void timerNum.offsetWidth; timerNum.style.animation = ''; }
    }
    if (timeLeft <= 0) { stopTimer(); timeUp(); }
  }
  // Time's up: send whatever is typed, ALL of it (the 5-word limit only applies when you press Enter).
  // An empty box scores 0. The listing rule still applies.
  function timeUp() {
    if (busy) return;
    toast("Time's up!");
    submitAnswer(true);
  }
  const wordCount = (s) => s.trim().split(/\s+/).filter(Boolean).length;
  const DEBUG = new URLSearchParams(location.search).has('debug'); // true when the URL has ?debug

  // --- Birth intro, which the player can skip ---
  let introSkipped = false; // set when the player clicks / taps / presses Enter or Space
  let introEnded = false;   // guard: the first stage must only ever start once
  const skipHint = $('#skip-hint');
  if (matchMedia('(pointer: coarse)').matches) skipHint.textContent = 'Tap to skip'; // phones and tablets
  function onSkipKey(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skipIntro(); } }
  function skipIntro() { if (introEnded || introSkipped) return; introSkipped = true; endIntro(); }
  function listenForSkip(on) {
    const how = on ? 'addEventListener' : 'removeEventListener';
    window[how]('pointerdown', skipIntro); window[how]('keydown', onSkipKey);
    skipHint.classList.toggle('show', on);
  }

  async function birth() {
    // Shut eyes, glowing red from the bright delivery-room light. You cry. Your
    // eyes squint open a few times while the doctors swim into focus above you.
    introSkipped = false; introEnded = false;
    show(null);
    buildScene('birth', SCENES.birth[0]);
    lidWarm = 1; setLids(0);
    focusView(34, 1.7, 0);
    setScene('birth');
    A.sfx('cry');
    // Start listening a moment later, so the click on "Play" itself doesn't skip.
    setTimeout(() => { if (!introEnded) listenForSkip(true); }, 300);
    // Each step waits, then the intro stops here if the player skipped meanwhile.
    const step = async (p) => { await p; return introSkipped; };
    if (await step(sleep(1500))) return;
    if (await step(lids(0.16, 650, 'out'))) return; if (await step(sleep(250))) return;
    if (await step(lids(0, 170, 'in'))) return; if (await step(sleep(550))) return;
    focusView(20, 1.45, 1000);
    if (await step(lids(0.38, 600, 'out'))) return; if (await step(sleep(450))) return;
    caption('"It\'s a healthy baby!"', 'the doctor');
    A.say("It's a healthy baby!", { file: 'doctor1' });
    if (await step(lids(0.04, 160, 'in'))) return; if (await step(sleep(300))) return;
    focusView(8, 1.18, 1300);
    if (await step(lids(0.7, 750, 'out'))) return; if (await step(sleep(550))) return;
    if (await step(lids(0.1, 110, 'in'))) return;
    focusView(0, 1, 1500);
    if (await step(lids(1, 900, 'out'))) return;
    caption(`Welcome to the world, ${nm()}!`);
    if (await step(sleep(2800))) return;
    await endIntro();
  }

  // White fade into stage 0. Used by the normal ending and by skipping; runs only once.
  async function endIntro() {
    if (introEnded) return;
    introEnded = true;
    listenForSkip(false);
    caption(null);
    A.sfx('whoosh');
    await fade(whiteout, 1, 700);
    lidWarm = 0; clearFocus();
    stopLids(); setLids(1); // cancel any half-finished eyelid movement from the intro
    enterStage(0);
    await sleep(200);
    await fade(whiteout, 0, 700);
    blink();
  }

  function enterStage(i) {
    const s = STAGES[i], p = today.prompts[i], b = sceneFor(s.id);
    setScene(s.id);
    show('stage');
    $('#stage').classList.remove('fade');
    const label = $('#stage-label');
    label.textContent = `${nm()}, age ${s.age} · ${b.scene.name}`;
    label.classList.remove('pop'); void label.offsetWidth; label.classList.add('pop');
    document.querySelectorAll('.dots i').forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'now' : ''; });
    const box = $('#prompt');
    $('#prompt-text').textContent = p.q; // the timer bar is inside the box too, so only set the text part
    box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
    const input = $('#answer');
    input.value = ''; input.disabled = false; $('#submit').disabled = false;
    input.focus({ preventScroll: true });
    busy = false;
    startTimer();
  }

  async function submitAnswer(outOfTime = false) {
    if (busy) return;
    const input = $('#answer'), text = input.value.trim();
    // Shake the box (and optionally show a message) instead of submitting.
    const reject = (msg) => { input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); input.focus(); if (msg) toast(msg); };
    if (!text && !outOfTime) { reject(); return; }
    if (!outOfTime && wordCount(text) > MAX_WORDS) { reject(`Keep it short: ${MAX_WORDS} words max!`); return; }
    busy = true;
    stopTimer(); clearSavedTimer(); // answered: the next question starts from a full 30s
    input.disabled = true; $('#submit').disabled = true;
    const i = life.answers.length, res = scoreAnswer(text, today.prompts[i]);
    res.best = bestAnswer(today.prompts[i]); // shown under the points
    // Dev helper: open the game with ?debug in the URL to log answers that matched nothing.
    if (DEBUG && !res.label) console.log(`LIFLE unmatched: [${STAGES[i].id}] [${today.prompts[i].q}] -> [${text}]`);
    life.answers.push({ text, points: res.points, label: res.label });
    saveLife();
    await flashPoints(res);
    if (i < STAGES.length - 1) {
      // Growing up is quick: a whoosh and a white flash into the next stage.
      A.sfx('whoosh');
      await fade(whiteout, 1, 160);
      enterStage(i + 1);
      await fade(whiteout, 0, 420);
      blink();
    } else {
      await death();
    }
  }

  // The heart slows down, beat by beat (about 7 seconds, so it ends with the caption).
  async function heartbeats() {
    const gaps = [650, 700, 800, 900, 1050, 1250, 1500];
    for (let k = 0; k < gaps.length; k++) { A.sfx('heartbeat', 0.7 - k * 0.08); await sleep(gaps[k]); }
  }

  async function death() {
    // The world drains of colour; heavy eyelids fight to stay open twice, then close for good.
    // Whole outro: about 8.5 seconds until the results.
    $('#stage').classList.add('fade');
    scenesEl.classList.add('dying');
    heartbeats();
    await sleep(300);
    await lids(0.5, 1000); await sleep(150);      // flutter 1: drooping...
    await lids(0.85, 450, 'out'); await sleep(350); // ...and forced back open
    await lids(0.2, 1000); await sleep(150);      // flutter 2: heavier...
    await lids(0.4, 500, 'out');                   // ...barely opens
    A.ambience(null);
    await lids(0, 1300, 'in');                     // eyes close for good
    await sleep(200);                              // the caption follows almost at once
    caption(`${nm()} lived a whole life.`, `LIFLE #${today.number}`, true);
    await sleep(1900);
    caption(null);
    await fade(whiteout, 1, 900);
    await sleep(100);
    setLids(1);
    scenesEl.classList.remove('dying');
    setScene(null);
    recordLife(life.answers.reduce((n, a) => n + a.points, 0));
    renderResults();
    show('results');
    A.sfx('chime', 4);
    await fade(whiteout, 0, 800);
    busy = false;
  }

  // Read and remember the name typed on the menu. Returns false if there is none.
  function takeName() {
    const input = $('#name'), n = cleanName(input.value);
    input.value = n;
    if (!n) {
      input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
      input.focus(); toast('Type your name first!');
      return false;
    }
    playerName = n;
    try { localStorage.setItem(NAME_KEY, n); } catch (e) { /* storage blocked */ }
    return true;
  }

  async function play() {
    if (busy) return;
    A.unlock();
    if (!takeName()) return;
    if (lifeDone()) { await quickFade(() => { renderResults(); show('results'); }); return; }
    busy = true;
    if (life.answers.length === 0) await birth();
    else { await quickFade(() => enterStage(life.answers.length)); blink(); }
  }
  async function quickFade(fn) {
    await fade(whiteout, 1, 200); fn(); await fade(whiteout, 0, 350);
  }

  $('#answer-form').addEventListener('submit', (e) => { e.preventDefault(); submitAnswer(); });

  /* ================= 7. Results, sharing, countdown, menu ================= */
  function renderResults() {
    const total = life.answers.reduce((n, a) => n + a.points, 0);
    $('#res-num').textContent = `LIFLE #${today.number}`;
    $('#res-name').textContent = `The life of ${nm()}`;
    $('#res-title').textContent = lifeTitle(total);
    $('#res-total').textContent = total;
    const pct = $('#res-pct');
    pct.textContent = 'You lived better than ';
    const b = document.createElement('b'); b.textContent = percentile(total, 'total') + '%';
    pct.append(b, ' of players today');

    const st = loadStats(), stats = $('#res-stats');
    stats.textContent = '';
    [[st.played, 'Lives lived'], [currentStreak(st), 'Day streak 🔥'], [st.best, 'Best life'], [st.played ? Math.round(st.sum / st.played) : 0, 'Average']]
      .forEach(([n, label]) => { const d = el('div'); d.append(el('b', '', String(n)), el('span', '', label)); stats.append(d); });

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
      // If the player's answer is the best one or one of the popular ones, mark it with a pill and "← you".
      const mine = (label) => (a.label && a.label === label ? [el('b', 'you-pill', label), el('span', 'you-tag', ' ← you')] : [el('b', '', label)]);
      const best = el('p', 'res-line', 'Best answer: '); best.append(...mine(bestAnswer(p)));
      // The other popular answers, so players learn what people really say.
      const top = p.groups.slice().sort((x, y) => y.pts - x.pts).filter((g) => g.label !== bestAnswer(p)).slice(0, 4);
      const tops = el('p', 'res-top', 'Also popular: ');
      top.forEach((g, k) => { tops.append(...mine(g.label), ` ${g.pts}` + (k < top.length - 1 ? ' · ' : '')); });
      card.append(head, el('p', 'res-q', p.q), yours, best, tops,
        el('p', 'res-sub', `Better than ${stagePct(a.points)}% of ${s.plural} today`));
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
    const streak = currentStreak(loadStats());
    return `LIFLE #${today.number} · ${total}/500${streak > 1 ? ` · 🔥${streak}` : ''}\n${rows.join('\n')}\nThe life of ${nm()}: ${lifeTitle(total)}${url}`;
  }
  async function share() {
    const text = shareText();
    // Phones get the native share sheet (Messages, WhatsApp...); computers copy to the clipboard.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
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
    t.classList.toggle('on-stage', $('#stage').classList.contains('active')); // stay clear of the answer box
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
      note.textContent = `${life.answers.length} of ${STAGES.length} stages lived. Keep going!`;
    } else {
      $('#play').textContent = "Live today's life";
      if (playerName) note.textContent = `Welcome back, ${playerName}! A new life is waiting.`;
    }
    $('#name').value = playerName;
    const st = loadStats(), streak = currentStreak(st), ms = $('#menu-stats');
    ms.textContent = '';
    if (st.played) {
      if (streak > 0) { ms.append('🔥 '); ms.append(el('b', '', `${streak}-day streak`)); ms.append(' · '); }
      ms.append(`${st.played} ${st.played === 1 ? 'life' : 'lives'} lived · best ${st.best}`);
    }
  }
  setInterval(() => {
    if (todayKey() !== today.key && !busy) { loadLife(); renderMenu(); if ($('#results').classList.contains('active')) show('menu'); }
    const t = countdownText();
    const mc = $('#menu-count'); if (mc) mc.textContent = t;
    $('#res-count').textContent = t;
  }, 1000);

  window.addEventListener('pagehide', () => { if (timerId) saveTimer(life.answers.length); });
  function toMenu() { if (timerId) saveTimer(life.answers.length); stopTimer(); A.sfx('click'); renderMenu(); show('menu'); setScene(null); }
  $('#play').addEventListener('click', play);
  $('#share').addEventListener('click', share);
  $('#name').addEventListener('change', () => { const n = cleanName($('#name').value); if (n) { playerName = n; try { localStorage.setItem(NAME_KEY, n); } catch (e) { /* ignore */ } } });
  const muteBtn = $('#mute');
  const drawMute = () => { muteBtn.textContent = A.muted ? '🔇' : '🔊'; muteBtn.setAttribute('aria-pressed', String(A.muted)); };
  muteBtn.addEventListener('click', () => { A.unlock(); A.setMuted(!A.muted); drawMute(); if (sceneNow) A.ambience(sceneNow.scene.sound); });
  drawMute();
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
  window.LIFLE = { scoreAnswer, prep, PROMPTS, today: () => today, dailyPrompt, dailyScene, percentile, setLids, lids };
})();
