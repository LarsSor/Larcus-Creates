/*
  MINED - the Trading Post: spend the ores you dig up on cosmetics.

  Left: a live preview of your miner in the cage (it pulls the lever and takes
  a little ride now and then). Right: the items by category. Click an item to
  try it on; buy it if you like it. The smelter turns 4 of an ore into 1 of the
  next one up. Everything is saved on this device (js/cosmetics.js).
*/
(function () {
  var Cos = window.Cosmetics, T = window.THEME, Chip = window.Sfx, Rig = window.MinedRig, Game = window.MinedGame;
  var oreChip = window.MinedOreChip;
  if (!Cos || !Rig || !Game) return;
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var cat = 'hat', picked = null, cameFrom = 'menu';
  var PW = 50, PH = 42, SC = 7;          // preview size in pixels, and how much it's blown up
  var cv = $('#rig-preview'), g = cv.getContext('2d');
  cv.width = PW; cv.height = PH; cv.style.width = PW * SC + 'px'; cv.style.height = PH * SC + 'px';

  // ---- Wallet (in the shop and on the menu) ----
  function walletHtml() { return Cos.profile.ores.map(function (n, t) { return oreChip(t, n); }).join(''); }
  function refreshWallets() {
    $('#shop-wallet').innerHTML = walletHtml();
    $('#menu-wallet').innerHTML = walletHtml();
    var sm = '';
    for (var t = 0; t < 4; t++) {
      var ok = Cos.profile.ores[t] >= Cos.SMELT;
      sm += '<button class="small smelt" data-tier="' + t + '"' + (ok ? '' : ' disabled') + '>' +
        Cos.SMELT + ' ' + T.rarity[t].name + ' → 1 ' + T.rarity[t + 1].name + '</button>';
    }
    $('#smelt').innerHTML = sm;
  }
  $('#smelt').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (Cos.smelt(+b.dataset.tier)) { Chip.coin(); smeltFx = 1; refreshAll(); }
  });

  // ---- Tabs and item cards ----
  $('#shop-tabs').innerHTML = Cos.CATS.map(function (c) {
    return '<button data-cat="' + c.id + '"' + (c.id === cat ? ' class="sel"' : '') + '>' + c.name + '</button>';
  }).join('');
  $('#shop-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    cat = b.dataset.cat; picked = null; Chip.blip();
    $('#shop-tabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('sel', x === b); });
    refreshAll();
  });

  function lookWith(it) {
    var e = JSON.parse(JSON.stringify(Cos.profile.equip));
    if (it) e[it.cat] = it.id;
    return Cos.lookOf(e);
  }
  function priceHtml(it) { return it.price ? oreChip(it.price[0], it.price[1]) : '<span class="free">Free</span>'; }

  function renderItems() {
    var list = Cos.ITEMS.filter(function (it) { return it.cat === cat; });
    $('#shop-items').innerHTML = list.map(function (it, k) {
      var own = Cos.owns(it), on = Cos.profile.equip[it.cat] === it.id, sel = picked === it;
      var tag = on ? '<span class="tag on">Wearing</span>' : own ? '<span class="tag">Owned</span>' : priceHtml(it);
      return '<button class="item' + (sel ? ' sel' : '') + (on ? ' on' : '') + (!own && !Cos.canAfford(it) ? ' poor' : '') + '" data-k="' + k + '">' +
        '<canvas class="thumb" width="26" height="30"></canvas><span class="iname">' + esc(it.name) + '</span>' + tag + '</button>';
    }).join('');
    // Each card shows a tiny miner wearing that item.
    $('#shop-items').querySelectorAll('.item').forEach(function (b) {
      var it = list[+b.dataset.k], c = b.querySelector('canvas'), x = c.getContext('2d');
      c.style.width = 26 * 3 + 'px'; c.style.height = 30 * 3 + 'px';
      Rig.draw(x, 12, 29, { face: 1, team: T.colors.players[0], look: lookWith(it), t: 0.3, now: 0, L: 0 });
    });
  }
  $('#shop-items').addEventListener('click', function (e) {
    var b = e.target.closest('.item'); if (!b) return;
    var list = Cos.ITEMS.filter(function (it) { return it.cat === cat; });
    var it = list[+b.dataset.k];
    if (Cos.owns(it)) { Cos.equip(it); picked = null; Chip.good(); }   // owned: put it on
    else { picked = it; Chip.blip(); }                                  // not yet: try it on
    refreshAll();
  });

  // ---- The selected item: try it on, then buy ----
  function renderPick() {
    var it = picked || Cos.item(cat, Cos.profile.equip[cat]);
    $('#pick-name').textContent = it.name;
    $('#pick-desc').textContent = it.desc || '';
    var btn = $('#pick-buy');
    if (picked && !Cos.owns(picked)) {
      btn.classList.remove('hidden');
      btn.disabled = !Cos.canAfford(picked);
      btn.innerHTML = (Cos.canAfford(picked) ? 'Buy for ' : 'Need ') + priceHtml(picked);
      $('#pick-note').textContent = Cos.canAfford(picked) ? 'Trying it on. Like it?' : 'Not enough ore yet. Dig more, or use the smelter.';
    } else {
      btn.classList.add('hidden');
      $('#pick-note').textContent = 'Wearing it. Click an item to try it on.';
    }
  }
  $('#pick-buy').addEventListener('click', function () {
    if (picked && Cos.buy(picked)) {
      Chip.coin(); Chip.good(); buyFx = 1;
      picked = null; refreshAll();
    } else Chip.bad();
  });

  function refreshAll() { refreshWallets(); renderItems(); renderPick(); }

  // ---- Opening and closing ----
  function open(from) {
    cameFrom = from; picked = null;
    Game.leave();
    $('#results').classList.add('hidden');
    Game.show('shop');
    refreshAll();
  }
  $('#open-shop').addEventListener('click', function () { open('menu'); });
  $('#results-shop').addEventListener('click', function () { open('results'); });
  $('#shop-back').addEventListener('click', function () { Game.show('menu'); });
  document.addEventListener('mined:screen', function (e) { if (e.detail === 'menu') refreshWallets(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('#shop').classList.contains('active')) Game.show('menu'); });
  refreshWallets();

  // ---- The live preview ----
  var fx = [], buyFx = 0, smeltFx = 0, last = performance.now();
  var CYCLE = 6;   // seconds: wait, pull the lever, ride, stop
  function frame() {
    var now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('#shop').classList.contains('active')) draw(now / 1000, now, dt);
    requestAnimationFrame(frame);
  }
  function draw(t, now, dt) {
    var look = lookWith(picked), k = t % CYCLE;
    // Lever at 1.2 s, ride from 1.8 s to 4.2 s (the rock rushes past), lever back up after.
    var lt = (k - 1.2) * 1000, L = k < 1.5 ? 0 : k < 4.4 ? 1 : Math.max(0, 1 - (k - 4.4) / 0.4);
    var ride = k > 1.8 && k < 4.2 ? Math.sin((k - 1.8) / 2.4 * Math.PI) : 0;
    scroll += ride * 90 * dt;
    // Shaft walls.
    g.fillStyle = '#1a120c'; g.fillRect(0, 0, PW, PH);
    for (var y = 0; y < PH; y++) {
      var wy = Math.floor(y + scroll), band = Math.floor(wy / 9);
      g.fillStyle = (band & 1) ? '#2a1d14' : '#33241a';
      g.fillRect(0, y, 8, 1); g.fillRect(PW - 8, y, 8, 1);
      if (wy % 9 === 0) { g.fillStyle = '#4a3322'; g.fillRect(8, y, PW - 16, 1); }
    }
    g.fillStyle = '#6b6f78'; g.fillRect(13, 0, 1, PH); g.fillRect(PW - 14, 0, 1, PH);
    g.fillStyle = '#c9b48a'; g.fillRect(25, 0, 1, 18);       // rope
    var sx = 25, fy = 38 + Math.round(Math.sin(t * 2) * 0.5 * (ride > 0.1 ? 1 : 0));
    // Trail while riding.
    if (ride > 0.15 && look.trail.id !== 'sparks') for (var n = 0; n < 2; n++) {
      var b = Rig.trailBit(look.trail, sx + (Math.random() * 18 - 9), fy - 19 - Math.random() * 4, t);
      b.vy -= 60 * ride; fx.push(b);
    } else if (ride > 0.5 && Math.random() < 0.5) {
      var side = Math.random() < 0.5 ? -1 : 1;
      fx.push({ x: sx + side * 8, y: fy - Math.random() * 14, vx: side * 20, vy: -40, g: 200, life: 0.25, c: Math.random() < 0.5 ? '#ffd23f' : '#ff8a3d', sz: 1 });
    }
    fx.forEach(function (q) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * dt; q.life -= dt; });
    fx = fx.filter(function (q) { return q.life > 0; });
    fx.forEach(function (q) { g.fillStyle = q.c; g.fillRect(Math.round(q.x), Math.round(q.y), q.sz, q.sz); });
    Rig.draw(g, sx, fy, { face: 1, team: T.colors.players[0], look: look, t: t, now: now, L: L,
      reaching: k > 1.2 && k < 2.7, lt: lt, moving: ride > 0.1 });
    // A sparkle burst when you buy or smelt something.
    if (buyFx > 0 || smeltFx > 0) {
      var a = Math.max(buyFx, smeltFx);
      for (var s = 0; s < 10; s++) {
        var an = s / 10 * Math.PI * 2 + t * 2, r = (1 - a) * 26 + 4;
        g.fillStyle = buyFx > 0 ? '#ffd23f' : '#9ff3ff';
        g.fillRect(Math.round(sx + Math.cos(an) * r), Math.round(fy - 10 + Math.sin(an) * r * 0.8), 1, 1);
      }
      buyFx = Math.max(0, buyFx - dt * 1.5); smeltFx = Math.max(0, smeltFx - dt * 1.5);
    }
  }
  var scroll = 0;
  requestAnimationFrame(frame);
})();
