/*
  GAME LOGIC
  ----------
  Sections, in order:
    1. Helpers
    2. Sound
    3. Menu
    4. Questions deck
    5. Players + match flow (answering, digging, bot, timer)
    6. Drawing the mine (canvas animation)
    7. Results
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
  // Same inputs always give the same "random" number 0..1 (keeps rocks in place).
  function hash(x, y, s) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function weighted(list, r) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].weight;
    r = (r === undefined ? Math.random() : r) * total;
    for (i = 0; i < list.length; i++) { r -= list[i].weight; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function layerIndexAt(depth) {
    var idx = 0;
    for (var i = 0; i < T.layers.length; i++) if (depth >= T.layers[i].from) idx = i;
    return idx;
  }
  function layerAt(depth) { return T.layers[layerIndexAt(depth)]; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ================= 2. Sound (tiny beeps, no files) ================= */
  var Sfx = {
    ctx: null, on: true,
    tone: function (freq, dur, type, vol, delay) {
      if (!this.on) return;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        var c = this.ctx, t = c.currentTime + (delay || 0);
        var o = c.createOscillator(), g = c.createGain();
        o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(vol || 0.04, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
      } catch (e) { /* sound is optional */ }
    },
    right: function () { this.tone(520, 0.1, 'square'); this.tone(780, 0.14, 'square', 0.04, 0.08); },
    wrong: function () { this.tone(140, 0.3, 'sawtooth', 0.05); },
    fight: function () { this.tone(220, 0.06, 'triangle', 0.06); this.tone(330, 0.06, 'triangle', 0.05, 0.07); },
    layer: function () { [392, 523, 659].forEach(function (f, i) { Sfx.tone(f, 0.18, 'triangle', 0.05, i * 0.1); }); },
    tick: function () { this.tone(880, 0.05, 'sine', 0.03); },
    end: function () { [523, 659, 784, 1046].forEach(function (f, i) { Sfx.tone(f, 0.25, 'square', 0.04, i * 0.13); }); }
  };

  /* ================= 3. Menu ================= */
  var settings = { opponent: 'bot', match: 'timed-90', category: 'mixed', difficulty: 'normal' };
  document.title = T.gameTitle + ' - quiz mining race';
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
      ? 'Player 1 answers with keys 1 2 3 4, Player 2 with 7 8 9 0 (or tap the buttons).'
      : 'Answer with keys 1 2 3 4, or click / tap.';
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

  /* ================= 5. Players + match flow ================= */
  var BOT = {
    easy:   { acc: 0.6,  min: 4.0, max: 8.0 },
    normal: { acc: 0.75, min: 2.8, max: 6.0 },
    hard:   { acc: 0.9,  min: 1.8, max: 3.8 }
  };
  var KEYS = [['1', '2', '3', '4'], ['7', '8', '9', '0']];
  var match = null;

  function startMatch() {
    var parts = settings.match.split('-');
    var local = settings.opponent === 'local';
    match = {
      id: Math.random(),
      timed: parts[0] === 'timed',
      seconds: parts[0] === 'timed' ? +parts[1] : 0,
      count: parts[0] === 'count' ? +parts[1] : 0,
      deck: makeDeck(settings.category),
      state: 'countdown',
      startAt: 0, endAt: 0,
      players: []
    };
    var n1 = $('#name1').value.trim() || 'Player 1';
    var n2 = local ? ($('#name2').value.trim() || 'Player 2') : ('Bot (' + settings.difficulty + ')');
    match.players.push(makePlayer(0, n1, false));
    match.players.push(makePlayer(1, n2, !local));
    buildArena();
    $('#results').classList.add('hidden');
    $('#clock').classList.remove('low');
    $('#clock').textContent = match.timed ? match.seconds : '';
    show('play');
    resizeAll();
    countdown();
  }

  function makePlayer(i, name, isBot) {
    return {
      i: i, name: name, isBot: isBot,
      score: 0, shownScore: 0, depth: 0, shown: 0,
      streak: 0, best: 0, answered: 0, correct: 0, qi: -1, q: null, qStart: 0,
      locked: true, done: false, botAt: 0,
      loot: {}, kills: 0,
      parts: [], pops: [], pending: [], foes: [],
      banner: null, layerIdx: 0, shake: 0, jamUntil: 0, t: 0
    };
  }

  function buildArena() {
    var arena = $('#arena'); arena.innerHTML = '';
    match.players.forEach(function (p) {
      var lane = document.createElement('div');
      lane.className = 'lane p' + p.i + (p.isBot ? ' bot' : '');
      var keys = settings.opponent === 'local' ? KEYS[p.i] : KEYS[0];
      lane.innerHTML =
        '<div class="lane-head"><span class="pname">' + esc(p.name) + '</span><span class="pscore">0</span></div>' +
        '<div class="stats"><span class="depth">0 ' + T.words.unit + '</span><span class="layer"></span><span class="streak"></span></div>' +
        '<canvas></canvas>' +
        '<div class="qpanel"><div class="qprog"></div><div class="qtext"></div><div class="choices">' +
        [0, 1, 2, 3].map(function (k) {
          return '<button data-k="' + k + '"' + (p.isBot ? ' disabled' : '') + '>' +
            (p.isBot ? '' : '<span class="key">' + keys[k] + '</span>') + '<span class="txt"></span></button>';
        }).join('') + '</div></div>';
      arena.appendChild(lane);
      p.el = {
        lane: lane, score: lane.querySelector('.pscore'), depth: lane.querySelector('.depth'),
        layer: lane.querySelector('.layer'), streak: lane.querySelector('.streak'),
        canvas: lane.querySelector('canvas'), qprog: lane.querySelector('.qprog'),
        qtext: lane.querySelector('.qtext'), choices: lane.querySelector('.choices'),
        btns: lane.querySelectorAll('.choices button')
      };
      p.ctx = p.el.canvas.getContext('2d');
      if (!p.isBot) {
        p.el.choices.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (b) answer(p, +b.dataset.k);
        });
      }
      p.el.layer.textContent = T.layers[0].name;
      p.el.qtext.textContent = 'Get ready...';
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

  function nextQuestion(p) {
    if (!match || match.state !== 'playing') return;
    if (match.count && p.answered >= match.count) {
      p.done = true; p.locked = true;
      p.el.qprog.textContent = 'All ' + match.count + ' questions answered';
      p.el.qtext.textContent = 'Done! Waiting for the other ' + 'explorer...';
      p.el.btns.forEach(function (b) { b.disabled = true; b.querySelector('.txt').textContent = ''; b.className = ''; });
      checkAllDone();
      return;
    }
    p.qi++;
    p.q = match.deck(p.qi);
    p.qStart = performance.now();
    p.locked = false;
    p.el.qprog.textContent = match.count ? ('Question ' + (p.answered + 1) + ' / ' + match.count) : ('Question ' + (p.qi + 1));
    p.el.qtext.textContent = p.q.text;
    p.el.btns.forEach(function (b, k) {
      b.className = ''; b.querySelector('.txt').textContent = p.q.choices[k];
      if (!p.isBot) b.disabled = false;
    });
    if (p.isBot) {
      var d = BOT[settings.difficulty];
      p.botAt = p.qStart + rand(d.min, d.max) * 1000;
    }
  }

  function answer(p, k) {
    if (!match || match.state !== 'playing' || p.locked || p.done) return;
    p.locked = true;
    var ok = k === p.q.correct, id = match.id;
    p.answered++;
    p.el.btns.forEach(function (b) { b.disabled = true; });
    if (k >= 0) p.el.btns[k].classList.add(ok ? 'right' : 'wrong', 'picked');
    p.el.btns[p.q.correct].classList.add('right');
    var secs = (performance.now() - p.qStart) / 1000;
    if (ok) {
      p.correct++; p.streak++; p.best = Math.max(p.best, p.streak);
      dig(p, secs <= T.dig.quickSeconds);
      if (!p.isBot || settings.opponent === 'local') Sfx.right();
    } else {
      p.streak = 0; p.shake = 8;
      p.jamUntil = performance.now() + (match.timed ? 1500 : 900);
      p.pops.push({ text: T.words.wrong, color: '#ff6a6a', d: p.shown, x: 0, t: 0, big: true });
      if (!p.isBot || settings.opponent === 'local') Sfx.wrong();
    }
    setTimeout(function () {
      if (!match || match.id !== id) return;
      nextQuestion(p);
    }, ok ? 450 : (match.timed ? 1500 : 1000));
  }

  function dig(p, quick) {
    var D = T.dig;
    var gain = D.base + Math.min(p.streak - 1, D.streakCap) * D.streakBonus + (quick ? D.quickBonus : 0);
    var from = p.depth;
    p.depth += gain;
    // Minerals found along the way (more if you're on a streak).
    var chunks = 1 + Math.min(3, Math.floor((p.streak - 1) / 2));
    for (var c = 0; c < chunks; c++) {
      var at = from + gain * (c + 1) / (chunks + 0.3);
      var m = weighted(layerAt(at).minerals);
      p.score += m.value;
      var key = m.name;
      if (!p.loot[key]) p.loot[key] = { count: 0, value: 0, color: m.color, sort: m.value };
      p.loot[key].count++; p.loot[key].value += m.value;
      p.pending.push({ d: at, text: '+' + m.value + ' ' + m.name, color: m.color, gem: true });
    }
    if (quick) p.pending.push({ d: from + 2, text: 'Quick! +' + D.quickBonus + T.words.unit, color: '#9cf' });
    // Maybe a creature is waiting below.
    if (Math.random() < T.creatureChance) {
      var cid = pick(layerAt(p.depth).creatures), cr = T.creatures[cid];
      p.score += cr.reward; p.kills++;
      p.foes.push({ type: cr, d: p.depth + 3, hp: 1, state: 'wait', t: 0, side: Math.random() < 0.5 ? -1 : 1 });
    }
  }

  function checkAllDone() {
    if (match.players.every(function (p) { return p.done; })) {
      match.state = 'ending';
      setTimeout(function () { finish(); }, 1800);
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
    var local = settings.opponent === 'local';
    for (var pi = 0; pi < (local ? 2 : 1); pi++) {
      var k = KEYS[pi].indexOf(e.key);
      if (k >= 0) answer(match.players[pi], k);
    }
  });

  /* ================= 6. Drawing the mine ================= */
  function resizeAll() {
    if (!match) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    match.players.forEach(function (p) {
      var c = p.el.canvas, w = c.clientWidth, h = c.clientHeight;
      if (!w || !h) return;
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      p.w = w; p.h = h; p.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
  }
  window.addEventListener('resize', resizeAll);

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (match) {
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
            match.players.forEach(function (p) { p.locked = true; p.el.btns.forEach(function (b) { b.disabled = true; }); });
            setTimeout(finish, 1200);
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
      match.players.forEach(function (p) { update(p, dt); draw(p, now / 1000); hud(p); });
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function update(p, dt) {
    p.t += dt;
    // The explorer stops to fight the next creature before passing it.
    var target = p.depth;
    var foe = p.foes.find(function (f) { return f.state !== 'dead'; });
    if (foe && target > foe.d - 4) target = foe.d - 4;
    var gap = target - p.shown;
    p.moving = gap > 0.05;
    if (p.moving) p.shown += Math.min(gap, Math.max(10, gap * 2.6) * dt);
    if (foe && p.shown >= foe.d - 4.5) {
      if (foe.state === 'wait') { foe.state = 'fight'; foe.t = 0; }
      foe.t += dt;
      if (Math.floor(foe.t * 6) !== Math.floor((foe.t - dt) * 6)) { p.shake = 3; if (!p.isBot || settings.opponent === 'local') Sfx.fight(); burst(p, foe.d, foe.side * 18, '#fff', 4); }
      foe.hp = 1 - foe.t / 1.1;
      if (foe.t > 1.1) {
        foe.state = 'dead';
        burst(p, foe.d, foe.side * 18, foe.type.color, 22);
        p.pops.push({ text: foe.type.name + ' defeated! +' + foe.type.reward, color: '#ffd23f', d: foe.d, x: 0, t: 0 });
      }
    }
    p.foes = p.foes.filter(function (f) { return f.state !== 'dead'; });
    // Show loot as the explorer reaches it.
    p.pending = p.pending.filter(function (it) {
      if (p.shown >= it.d) {
        p.pops.push({ text: it.text, color: it.color, d: it.d, x: rand(-30, 30), t: 0, gem: it.gem });
        if (it.gem) burst(p, it.d, rand(-14, 14), it.color, 8);
        return false;
      }
      return true;
    });
    // New layer banner.
    var li = layerIndexAt(p.shown);
    if (li !== p.layerIdx) {
      p.layerIdx = li;
      p.banner = { text: 'Entering ' + T.layers[li].name, t: 0 };
      if (!p.isBot || settings.opponent === 'local') Sfx.layer();
    }
    // Drill debris.
    if (p.moving && Math.random() < 0.9) {
      var L = layerAt(p.shown);
      p.parts.push({ d: p.shown + 1.6, x: rand(-6, 6), vx: rand(-90, 90), vy: rand(-160, -40), life: rand(0.4, 0.8), color: Math.random() < 0.5 ? L.speck : L.top, size: rand(2, 4) });
    }
    p.parts.forEach(function (q) { q.x += q.vx * dt; q.yOff = (q.yOff || 0) + q.vy * dt; q.vy += 420 * dt; q.life -= dt; });
    p.parts = p.parts.filter(function (q) { return q.life > 0; });
    p.pops.forEach(function (q) { q.t += dt; });
    p.pops = p.pops.filter(function (q) { return q.t < 1.6; });
    if (p.banner) { p.banner.t += dt; if (p.banner.t > 2.2) p.banner = null; }
    p.shake = Math.max(0, p.shake - dt * 30);
    p.shownScore += (p.score - p.shownScore) * Math.min(1, dt * 6);
    if (Math.abs(p.score - p.shownScore) < 0.5) p.shownScore = p.score;
  }

  function burst(p, d, x, color, n) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2), s = rand(60, 200);
      p.parts.push({ d: d, x: x, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rand(0.4, 0.9), color: color, size: rand(2, 4) });
    }
  }

  function hud(p) {
    var s = Math.round(p.shownScore);
    if (p.el.score.textContent !== String(s)) p.el.score.textContent = s;
    var d = Math.floor(p.shown) + ' ' + T.words.unit;
    if (p.el.depth.textContent !== d) p.el.depth.textContent = d;
    var ln = T.layers[p.layerIdx].name;
    if (p.el.layer.textContent !== ln) p.el.layer.textContent = ln;
    var st = p.streak >= 2 ? p.streak + ' in a row!' : '';
    if (p.el.streak.textContent !== st) p.el.streak.textContent = st;
  }

  function draw(p, time) {
    var c = p.ctx, W = p.w, H = p.h;
    if (!W || !H) return;
    var PPM = H / T.metersOnScreen;           // pixels per meter
    var camY = p.shown * PPM - H * 0.42;       // world y at the top of the screen
    var cx = W / 2;
    var sx = p.shake ? rand(-p.shake, p.shake) : 0, sy = p.shake ? rand(-p.shake, p.shake) : 0;
    c.save();
    c.clearRect(0, 0, W, H);
    c.translate(sx, sy);
    var Y = function (meters) { return meters * PPM - camY; };

    // Sky + surface.
    if (camY < 0) {
      var g = c.createLinearGradient(0, -camY - H, 0, -camY);
      g.addColorStop(0, T.colors.sky[0]); g.addColorStop(1, T.colors.sky[1]);
      c.fillStyle = g; c.fillRect(-10, -10, W + 20, -camY + 10);
      drawHeadframe(c, cx, -camY, PPM);
    }

    // Rock layers.
    for (var i = 0; i < T.layers.length; i++) {
      var L = T.layers[i], top = Y(L.from), bot = i + 1 < T.layers.length ? Y(T.layers[i + 1].from) : H + 50;
      if (bot < -10 || top > H + 10) continue;
      var gr = c.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, L.top); gr.addColorStop(1, L.bottom);
      c.fillStyle = gr; c.fillRect(-10, Math.max(-10, top), W + 20, Math.min(H + 10, bot) - Math.max(-10, top));
      // Wavy border between layers.
      if (i > 0 && top > -10 && top < H + 10) {
        c.fillStyle = L.top; c.beginPath(); c.moveTo(-10, top + 6);
        for (var bx = -10; bx <= W + 20; bx += 16) c.lineTo(bx, top - 6 + hash(bx, i, 3) * 12);
        c.lineTo(W + 20, top + 6); c.closePath(); c.fill();
      }
    }
    if (camY < 0) { c.fillStyle = T.colors.grass; c.fillRect(-10, -camY - 4, W + 20, 8); }

    // Rock specks.
    var cell = 18, r0 = Math.floor(camY / cell), r1 = Math.ceil((camY + H) / cell);
    for (var ry = Math.max(0, r0); ry <= r1; ry++) {
      var Ls = layerAt(ry * cell / PPM);
      c.fillStyle = Ls.speck;
      for (var rx = 0; rx * cell < W; rx++) {
        var h = hash(rx, ry, 1);
        if (h < 0.35) { c.globalAlpha = 0.25 + h; c.fillRect(rx * cell + h * 40 % cell, ry * cell - camY + (h * 97 % cell), 2 + h * 6, 2 + h * 4); }
      }
    }
    c.globalAlpha = 1;

    // Mineral veins glittering in the walls.
    var oc = 34, o0 = Math.floor(camY / oc), o1 = Math.ceil((camY + H) / oc), shaftW = Math.max(46, PPM * 6.5);
    for (var oy = Math.max(1, o0); oy <= o1; oy++) {
      for (var ox = 0; ox * oc < W; ox++) {
        var hh = hash(ox, oy, 7);
        var gx = ox * oc + oc / 2, gy = oy * oc - camY;
        if (hh > 0.11 || Math.abs(gx - cx) < shaftW) continue;
        var mm = weighted(layerAt(oy * oc / PPM).minerals, hash(ox, oy, 9));
        var tw = 0.6 + 0.4 * Math.sin(time * 3 + hh * 400);
        drawGem(c, gx, gy, 4 + hh * 30, mm.color, tw);
      }
    }

    // The shaft you've dug.
    var shaftBottom = Y(p.shown) + 14;
    if (shaftBottom > 0) {
      c.fillStyle = T.colors.shaft;
      c.fillRect(cx - shaftW / 2, Math.max(-10, Y(0)), shaftW, shaftBottom - Math.max(-10, Y(0)));
      // Support beams.
      c.fillStyle = T.colors.beam;
      for (var bm = 8; bm < p.shown - 2; bm += 10) {
        var by = Y(bm); if (by < -10 || by > H + 10) continue;
        c.fillRect(cx - shaftW / 2 - 4, by, shaftW + 8, 4);
        c.fillRect(cx - shaftW / 2 - 4, by, 5, PPM * 3);
        c.fillRect(cx + shaftW / 2 - 1, by, 5, PPM * 3);
        // Little lanterns on some beams.
        if (hash(bm, 0, 5) < 0.4) {
          var lx = cx + (hash(bm, 1, 5) < 0.5 ? -1 : 1) * (shaftW / 2 - 8);
          var lg = c.createRadialGradient(lx, by + 10, 1, lx, by + 10, 26);
          lg.addColorStop(0, 'rgba(255,210,120,.55)'); lg.addColorStop(1, 'rgba(255,210,120,0)');
          c.fillStyle = lg; c.fillRect(lx - 26, by - 16, 52, 52);
          c.fillStyle = '#ffd88a'; c.fillRect(lx - 3, by + 6, 6, 8);
          c.fillStyle = T.colors.beam;
        }
      }
      // Rope from the surface.
      c.strokeStyle = T.colors.rope; c.lineWidth = 1.5; c.beginPath();
      c.moveTo(cx, Y(0) - PPM * 7); c.lineTo(cx, Y(p.shown) - 14); c.stroke();
    }

    // Creatures.
    p.foes.forEach(function (f) { drawFoe(c, cx + f.side * 22, Y(f.d), f, time, PPM); });

    // The explorer.
    drawExplorer(c, cx, Y(p.shown), p, time);

    // Particles.
    p.parts.forEach(function (q) {
      c.globalAlpha = Math.max(0, Math.min(1, q.life * 2));
      c.fillStyle = q.color;
      c.fillRect(cx + q.x, Y(q.d) + (q.yOff || 0), q.size, q.size);
    });
    c.globalAlpha = 1;

    // Darkness grows the deeper you go; your helmet lamp lights the way.
    var dark = Math.min(0.82, Math.max(0, p.shown - 8) / 300);
    if (dark > 0) {
      var ey = Y(p.shown);
      var dg = c.createRadialGradient(cx, ey + 10, 30, cx, ey + 10, Math.max(W, H) * 0.75);
      dg.addColorStop(0, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(0,0,0,' + dark + ')');
      c.fillStyle = dg; c.fillRect(-20, -20, W + 40, H + 40);
    }

    // Floating loot text.
    c.textAlign = 'center'; c.font = 'bold 14px system-ui, sans-serif';
    p.pops.forEach(function (q) {
      var a = 1 - q.t / 1.6, y = Y(q.d) - 26 - q.t * 40;
      c.globalAlpha = Math.max(0, a);
      c.font = q.big ? 'bold 18px system-ui, sans-serif' : 'bold 14px system-ui, sans-serif';
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(q.text, cx + 60 + q.x, y);
      c.fillStyle = q.color; c.fillText(q.text, cx + 60 + q.x, y);
    });
    c.globalAlpha = 1;

    // Jammed drill sparks.
    if (performance.now() < p.jamUntil && Math.random() < 0.5) burst(p, p.shown + 1.5, 0, '#ffcc55', 2);

    c.restore();

    // Layer banner.
    if (p.banner) {
      var bt = p.banner.t, ba = bt < 0.3 ? bt / 0.3 : bt > 1.7 ? Math.max(0, (2.2 - bt) / 0.5) : 1;
      c.globalAlpha = ba;
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 14, W, 40);
      c.fillStyle = T.layers[p.layerIdx].speck; c.font = 'bold 20px system-ui, sans-serif'; c.textAlign = 'center';
      c.fillText(p.banner.text, W / 2, 41);
      c.globalAlpha = 1;
    }
  }

  function drawHeadframe(c, x, groundY, PPM) {
    var h = PPM * 9;
    c.strokeStyle = '#5a3b1f'; c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x - 30, groundY); c.lineTo(x - 6, groundY - h);
    c.moveTo(x + 30, groundY); c.lineTo(x + 6, groundY - h);
    c.moveTo(x - 22, groundY - h * 0.35); c.lineTo(x + 22, groundY - h * 0.35);
    c.moveTo(x - 14, groundY - h * 0.7); c.lineTo(x + 14, groundY - h * 0.7);
    c.stroke();
    c.beginPath(); c.arc(x, groundY - h, 10, 0, Math.PI * 2);
    c.strokeStyle = '#3a2614'; c.lineWidth = 4; c.stroke();
    // A tiny mine cart.
    c.fillStyle = '#6d6f73'; c.fillRect(x + 50, groundY - 16, 28, 14);
    c.fillStyle = '#2b2b2b';
    c.beginPath(); c.arc(x + 56, groundY - 2, 4, 0, 7); c.arc(x + 72, groundY - 2, 4, 0, 7); c.fill();
  }

  function drawGem(c, x, y, s, color, tw) {
    s = Math.min(s, 9);
    c.save(); c.translate(x, y);
    c.globalAlpha = 0.75 * tw + 0.25;
    c.fillStyle = color;
    c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.8, 0); c.lineTo(0, s); c.lineTo(-s * 0.8, 0); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-1, -s * 0.6, 2, 2);
    if (tw > 0.95) { c.fillStyle = '#fff'; c.fillRect(-s, -1, s * 2, 1); c.fillRect(-1, -s, 1, s * 2); }
    c.restore(); c.globalAlpha = 1;
  }

  function drawExplorer(c, x, y, p, time) {
    var C = T.colors, moving = p.moving, jam = performance.now() < p.jamUntil;
    var bob = moving ? Math.sin(time * 40) * 1.5 : Math.sin(time * 3) * 1;
    var jx = jam ? rand(-2, 2) : 0;
    c.save(); c.translate(x + jx, y + bob - 16);
    // Lamp beam pointing down.
    var lg = c.createRadialGradient(0, 18, 4, 0, 40, 70);
    lg.addColorStop(0, C.lamp); lg.addColorStop(1, 'rgba(255,236,170,0)');
    c.fillStyle = lg; c.beginPath(); c.moveTo(-6, -8); c.lineTo(-50, 80); c.lineTo(50, 80); c.lineTo(6, -8); c.fill();
    // Drill (spinning stripes).
    c.fillStyle = jam ? '#b55' : C.drill;
    c.beginPath(); c.moveTo(-9, 14); c.lineTo(9, 14); c.lineTo(0, 34); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
    var off = moving ? (time * 60) % 6 : 0;
    for (var s = 16 + off; s < 32; s += 6) { var w = 9 * (1 - (s - 14) / 20); c.beginPath(); c.moveTo(-w, s); c.lineTo(w, s + 3); c.stroke(); }
    // Body.
    c.fillStyle = C.explorerSuit; c.fillRect(-8, -2, 16, 16);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-8, 6, 16, 2);
    // Arms holding the drill.
    c.fillStyle = C.explorerSuit; c.fillRect(-12, 2, 4, 10); c.fillRect(8, 2, 4, 10);
    // Head + helmet + lamp.
    c.fillStyle = C.explorerSkin; c.beginPath(); c.arc(0, -8, 7, 0, Math.PI * 2); c.fill();
    c.fillStyle = C.explorerHelmet; c.beginPath(); c.arc(0, -10, 8, Math.PI, 0); c.fill(); c.fillRect(-10, -11, 20, 3);
    c.fillStyle = '#fffbe0'; c.beginPath(); c.arc(0, -15, 3, 0, Math.PI * 2); c.fill();
    // Player colour scarf so you can tell explorers apart.
    c.fillStyle = p.i === 0 ? '#3d8bff' : '#ff4d6d'; c.fillRect(-8, -2, 16, 3);
    c.restore();
  }

  function drawFoe(c, x, y, f, time, PPM) {
    var col = f.type.color, fight = f.state === 'fight';
    var hit = fight && Math.floor(f.t * 6) % 2 === 0;
    var wob = Math.sin(time * 6) * 2;
    c.save(); c.translate(x, y + wob);
    if (hit) c.globalAlpha = 0.6;
    c.fillStyle = col;
    switch (f.type.shape) {
      case 'bat':
        var flap = Math.sin(time * 18) * 6;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(-20, -6 + flap); c.lineTo(-12, 6); c.lineTo(0, 4);
        c.lineTo(12, 6); c.lineTo(20, -6 + flap); c.closePath(); c.fill();
        c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); break;
      case 'bug':
      case 'spider':
        c.strokeStyle = col; c.lineWidth = 2;
        var legs = f.type.shape === 'spider' ? 4 : 3;
        for (var l = 0; l < legs; l++) {
          var ly = -5 + l * (10 / (legs - 1)), lw = Math.sin(time * 14 + l) * 3;
          c.beginPath(); c.moveTo(-6, ly); c.lineTo(-15, ly + lw + 3); c.moveTo(6, ly); c.lineTo(15, ly - lw + 3); c.stroke();
        }
        c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, 7); c.fill();
        if (f.type.shape === 'spider') { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-2, -6, 4, 4); c.fillStyle = col; }
        break;
      case 'golem':
        c.fillRect(-12, -14, 24, 24); c.fillRect(-18, -8, 6, 14); c.fillRect(12, -8, 6, 14);
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-12, 2, 24, 3); c.fillRect(-4, -14, 3, 10);
        break;
      case 'worm':
        for (var sgi = 4; sgi >= 0; sgi--) {
          c.beginPath(); c.arc(-f.side * sgi * 7, Math.sin(time * 8 + sgi) * 4, 8 - sgi, 0, 7);
          c.fillStyle = sgi % 2 ? col : '#ffb15a'; c.fill();
        }
        break;
      default: // blob
        c.beginPath(); c.ellipse(0, 0, 12, 9, 0, 0, 7); c.fill();
        c.beginPath(); c.arc(-f.side * 10, -4, 4, 0, 7); c.fill();
    }
    // Angry eyes.
    c.globalAlpha = 1;
    c.fillStyle = '#fff'; c.fillRect(-6, -4, 4, 4); c.fillRect(2, -4, 4, 4);
    c.fillStyle = '#e22'; c.fillRect(-5, -3, 2, 2); c.fillRect(3, -3, 2, 2);
    // Health bar while fighting.
    if (fight) {
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(-14, -24, 28, 5);
      c.fillStyle = '#ff4d4d'; c.fillRect(-13, -23, 26 * Math.max(0, f.hp), 3);
      // Slash effects.
      var a = time * 20;
      c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath();
      c.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); c.lineTo(-Math.cos(a) * 16, -Math.sin(a) * 16); c.stroke();
    }
    c.restore();
  }

  /* ================= 7. Results ================= */
  function finish() {
    if (!match || match.state === 'results') return;
    match.state = 'results';
    Sfx.end();
    var ps = match.players, a = ps[0], b = ps[1];
    var win = a.score === b.score ? (a.depth === b.depth ? null : (a.depth > b.depth ? a : b)) : (a.score > b.score ? a : b);
    $('#winner').textContent = win ? win.name + ' wins!' : "It's a tie!";
    $('#result-cols').innerHTML = ps.map(function (p) {
      var items = Object.keys(p.loot).map(function (k) { return [k, p.loot[k]]; })
        .sort(function (x, y) { return y[1].sort - x[1].sort; })
        .map(function (e) {
          return '<li><span class="gem" style="background:' + e[1].color + '"></span>' + esc(e[0]) + ' x' + e[1].count + ' <span style="margin-left:auto;opacity:.7">' + e[1].value + '</span></li>';
        }).join('');
      return '<div class="rcol"><h3 style="color:' + (p.i === 0 ? '#7fb2ff' : '#ff8aa0') + '">' + esc(p.name) + (p === win ? ' 🏆' : '') + '</h3>' +
        '<div class="big-num">' + p.score + ' ' + T.words.scoreName.toLowerCase() + '</div>' +
        '<div>' + T.words.depthName + ': ' + Math.floor(p.depth) + ' ' + T.words.unit + ' (' + esc(layerAt(p.depth).name) + ')</div>' +
        '<div>Correct: ' + p.correct + ' / ' + p.answered + ' · Best streak: ' + p.best + '</div>' +
        '<div>Creatures defeated: ' + p.kills + '</div>' +
        '<ul>' + (items || '<li>No minerals... yet!</li>') + '</ul></div>';
    }).join('');
    $('#results').classList.remove('hidden');
  }
})();
