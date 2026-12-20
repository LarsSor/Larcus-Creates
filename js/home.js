/*
  HOME SCREEN MENU
  ----------------
  The menu that sits over the world at the surface. The world itself (weather,
  headframes, cages) is drawn by js/game.js; this file is only the menu on top:
  the gold logo with a glint now and then, Daily as the big main button, Ranked /
  Quick Match / With Friends under it, each mode's options shown in the same spot,
  the quiet links at the bottom, and arrow keys to move between the buttons.
  Hovering a button lights up the part of the world it leads to (MinedGame.highlight).
*/
(function () {
  'use strict';
  var T = window.THEME, PX = window.Pixel, G = window.MinedGame;
  if (!T || !PX || !G) return;
  function $(s) { return document.querySelector(s); }
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var menu = $('#menu'), main = $('.home-main'), steps = { options: $('#step-options'), friends: $('#step-friends') };

  // ---- Little pixel icons on the buttons: each letter is one pixel ----
  var ICONS = {
    gem:   ['........', '..WCCC..', '.WCCCCC.', 'CCCCCCCC', '.CCCCCD.', '..CCCD..', '...CD...', '........'],
    shaft: ['kkkkkkkk', 'k......k', 'k.kkkk.k', 'k.kWWk.k', 'k.kkkk.k', 'k......k', 'kkkkkkkk', 'k......k'],
    pick:  ['.SSSSS..', 'S.....S.', '.....BS.', '....B..S', '...B....', '..B.....', '.B......', 'B.......'],
    pals:  ['.YY..YY.', 'YYYYYYYY', '.KK..KK.', '.KK..KK.', 'GGG..GGG', 'GGG..GGG', '.G....G.', '........'],
    // The mode slabs' gems: amethyst (Ranked), sapphire (Quick Match), emerald (With Friends). W = the glint.
    amethyst: ['........', '..WAAA..', '.WAAAAA.', 'AAAAAAAA', '.AAAAAa.', '..AAAa..', '...Aa...', '........'],
    sapphire: ['........', '..WSSS..', '.WSSSSS.', 'SSSSSSSS', '.SSSSSs.', '..SSSs..', '...Ss...', '........'],
    emerald:  ['........', '..WEEE..', '.WEEEEE.', 'EEEEEEEE', '.EEEEEe.', '..EEEe..', '...Ee...', '........']
  };
  var ICOL = { W: '#fff3a0', C: '#c9a8ff', D: '#7a4fd0', B: '#a06a33', Y: '#ffd23f', S: '#c8d0da', K: '#f1c27d', G: '#9ad87a', k: '#2a1a0a' };
  var GEMCOL = { W: '#ffffff', A: '#b783ff', a: '#6a3fc0', S: '#5e9cff', s: '#2a55b8', E: '#46d68c', e: '#1c8a50' };
  document.querySelectorAll('#menu [data-icon]').forEach(function (el) {
    var rows = ICONS[el.getAttribute('data-icon')], out = '';
    var gem = /amethyst|sapphire|emerald/.test(el.getAttribute('data-icon')), pal = gem ? GEMCOL : ICOL;
    rows.forEach(function (r, y) { for (var x = 0; x < r.length; x++) if (r[x] !== '.') out += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + pal[r[x]] + '"/>'; });
    el.insertAdjacentHTML('afterbegin', '<svg class="ic" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">' + out + '</svg>');
  });

  // ---- The logo: gold bands, a thin dark outline (drawn at 3x so it can be thin), a glint ----
  var logo = $('#logo'), lg = logo.getContext('2d'), K = 3, base, fill, glint, gg;
  (function () {
    var word = T.gameTitle.toUpperCase(), w = PX.width(word, K, 'big'), h = PX.height('big', K), P = 2;
    logo.width = w + 2 * P; logo.height = h + 2 * P;
    function mk() { var c = document.createElement('canvas'); c.width = logo.width; c.height = logo.height; return c; }
    base = mk(); fill = mk(); glint = mk(); gg = glint.getContext('2d');
    var b = base.getContext('2d'), f = fill.getContext('2d');
    [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (o) { PX.text(b, word, P + o[0], P + o[1], '#2a1408', K, null, 'big'); });
    PX.text(f, word, P, P, '#fff', K, null, 'big');
    f.globalCompositeOperation = 'source-atop';
    ['#fff3a0', '#ffd23f', '#ffd23f', '#f0a020', '#f0a020', '#b0601a', '#b0601a'].forEach(function (col, i) { f.fillStyle = col; f.fillRect(0, P + i * K, fill.width, K); });
  })();
  var glintWas = true;
  function drawLogo(t) {
    var u = (t % 5) / 1.1, on = !REDUCED && u < 1;   // a sweep every 5 seconds
    if (!on && !glintWas) return;
    glintWas = on;
    lg.clearRect(0, 0, logo.width, logo.height); lg.drawImage(base, 0, 0);
    gg.clearRect(0, 0, glint.width, glint.height); gg.drawImage(fill, 0, 0);
    if (on) {
      var x = -8 * K + u * (glint.width + 16 * K);
      gg.globalCompositeOperation = 'source-atop';
      for (var y = 0; y < glint.height; y++) {
        var bx = Math.round(x - y * 0.6);
        gg.fillStyle = 'rgba(255,255,235,.55)'; gg.fillRect(bx, y, K, 1);
        gg.fillStyle = 'rgba(255,250,210,.2)'; gg.fillRect(bx - K, y, K, 1); gg.fillRect(bx + K, y, K, 1);
      }
      gg.globalCompositeOperation = 'source-over';
    }
    lg.drawImage(glint, 0, 0);
  }
  (function tick(ms) {
    if (menu.classList.contains('active')) drawLogo(ms / 1000);
    requestAnimationFrame(tick);
  })(0);

  // ---- Keep the logo in the sky: the world tells us where the grass and the hilltops are ----
  function layoutSky() {
    var k = G.skyline(), st = document.documentElement.style;
    st.setProperty('--sky', Math.round(k.grass) + 'px');
    st.setProperty('--hills', Math.round(k.hills) + 'px');
  }
  window.addEventListener('resize', layoutSky);
  layoutSky();

  // ---- Daily: the "new today" tag goes once you've dug today's run on this device ----
  function dailyState() { $('#daily-tag').classList.toggle('hidden', G.dailyDone()); }
  dailyState();

  // ---- The buttons ----
  var BTN = ['#daily-go', '#ranked', '#quick-go', '#friends-go'].map($);
  var lastBtn = null;
  BTN.forEach(function (b) {
    var k = b.getAttribute('data-k');
    b.addEventListener('mouseenter', function () { G.highlight(k); });
    b.addEventListener('mouseleave', function () { G.highlight(document.activeElement && document.activeElement.getAttribute('data-k')); });
    b.addEventListener('focus', function () { G.highlight(k); });
    b.addEventListener('blur', function () { G.highlight(null); });
  });
  $('#daily-go').addEventListener('click', function () { G.startDaily(); });
  // (Ranked's click is wired in js/game.js: it starts a ranked match.)
  $('#quick-go').addEventListener('click', function () { openOptions('bot', $('#quick-go')); });
  $('#friends-go').addEventListener('click', function () { openStep('friends', $('#friends-go')); });

  function pick(group, value) {
    var b = document.querySelector('.group[data-group="' + group + '"] [data-value="' + value + '"]');
    if (b && !b.classList.contains('sel')) b.click();   // js/game.js keeps its settings from these
  }
  function openStep(name, from) {
    lastBtn = from || lastBtn;
    main.hidden = true;
    for (var k in steps) steps[k].hidden = k !== name;
    G.highlight(null);
    var first = steps[name].querySelector('.back');
    if (first) first.focus();
  }
  function closeSteps() {
    for (var k in steps) steps[k].hidden = true;
    main.hidden = false;
    if (lastBtn && menu.classList.contains('active')) lastBtn.focus();
  }
  // Quick Match (online 1v1) or two players on one screen share the same options.
  function openOptions(opponent, from) {
    pick('opponent', opponent);
    var sel = document.querySelector('.group[data-group="match"] .sel');
    if (!sel || sel.getAttribute('data-value') === 'daily-7') pick('match', 'count-12');
    $('#opt-title').textContent = opponent === 'local' ? 'Same screen' : 'Quick Match';
    $('#start').textContent = opponent === 'local' ? 'Start' : 'Find a rival';
    openStep('options', from);
  }
  document.querySelectorAll('#menu [data-back]').forEach(function (b) {
    b.addEventListener('click', function () { if (!steps.options.hidden && $('#opt-title').textContent === 'Same screen') openStep('friends'); else closeSteps(); });
  });
  $('#step-friends .choices').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var f = b.getAttribute('data-f');
    if (f === 'local') openOptions('local');
    else document.dispatchEvent(new CustomEvent(f === 'friends' ? 'mined:friends' : f === 'cup' ? 'mined:cup' : 'mined:party'));
  });
  // Once a match takes over, put the menu back the way it was for when you come back up.
  document.addEventListener('mined:screen', function (e) {
    if (e.detail === 'menu') { dailyState(); layoutSky(); }
    else setTimeout(function () { for (var k in steps) steps[k].hidden = true; main.hidden = false; }, 520);
  });

  // ---- Something waiting in tournaments or a party: a dot on With Friends ----
  var strips = ['#cup-strip', '#party-strip'].map($).filter(Boolean);
  function dot() { $('#friends-dot').classList.toggle('hidden', !strips.some(function (s) { return !s.classList.contains('hidden'); })); }
  if (window.MutationObserver) strips.forEach(function (s) { new MutationObserver(dot).observe(s, { attributes: true, attributeFilter: ['class'] }); });
  dot();

  // ---- Links along the bottom ----
  var howto = $('#howto-modal');
  $('.home-links').addEventListener('click', function (e) {
    var b = e.target.closest('[data-link]'); if (!b) return;
    var k = b.getAttribute('data-link');
    if (k === 'board') document.dispatchEvent(new CustomEvent('mined:daily'));
    else if (k === 'friends') document.dispatchEvent(new CustomEvent('mined:friends'));
    else if (k === 'howto') { howto.classList.remove('hidden'); howto.querySelector('button').focus(); }
  });
  howto.addEventListener('click', function (e) { if (e.target === howto || e.target.getAttribute('data-howto') === 'close') howto.classList.add('hidden'); });

  // ---- Keyboard: arrows between the four buttons (Daily on top, three below), Esc steps back ----
  document.addEventListener('keydown', function (e) {
    if (!menu.classList.contains('active')) return;
    if (e.key === 'Escape') {
      if (!howto.classList.contains('hidden')) { howto.classList.add('hidden'); return; }
      if (main.hidden && !document.querySelector('.acct-modal:not(.hidden)')) closeSteps();
      return;
    }
    if (main.hidden || document.querySelector('.acct-modal:not(.hidden)')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) < 0) return;
    if (e.target.tagName === 'INPUT') return;
    var i = BTN.indexOf(document.activeElement), next;
    if (i < 0) next = 0;
    else if (e.key === 'ArrowUp') next = 0;
    else if (e.key === 'ArrowDown') next = i === 0 ? 1 : i;
    else if (e.key === 'ArrowLeft') next = i <= 1 ? (i === 0 ? 0 : 1) : i - 1;
    else next = i === 0 ? 1 : Math.min(3, i + 1);
    e.preventDefault();
    BTN[next].focus();
  });
})();
