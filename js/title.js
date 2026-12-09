/*
  TITLE SCREEN
  ------------
  The animated background behind the menu: a slow drop through every cave
  biome in js/theme.js, an explorer walking with a helmet lamp, rising dust,
  and the gold pixel "MINED" logo with a hopping sparkle.
  Call Title.draw(seconds) once per frame while the menu is showing.
*/
(function () {
  'use strict';
  var T = window.THEME, PX = window.Pixel;

  // ---- Helpers ----
  // Same inputs always give the same "random" number 0..1.
  function hash(x, y, s) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function shadeHex(h, f) {
    var n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.min(255, Math.round(v * f)); });
    return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function layerIndexAt(depth) {
    var idx = 0;
    for (var i = 0; i < T.layers.length; i++) if (depth >= T.layers[i].from) idx = i;
    return idx;
  }

  // ---- The explorer (drawn from code; see js/pixel.js) ----
  var EXPLORER = {
    idle: [
      '..YYYY..', '.YYYYLY.', 'YYYYYYYY', '..SSSk..', '..SSSS..', '.cCCCCc.',
      'S.CCCC.S', '..CCCC..', '..BBBB..', '..C..C..', '..C..C..', '.kk..kk.'
    ],
    walk: [
      '..YYYY..', '.YYYYLY.', 'YYYYYYYY', '..SSSk..', '..SSSS..', '.cCCCCc.',
      '.SCCCCS.', '..CCCC..', '..BBBB..', '.C...C..', 'C.....C.', 'kk....kk'
    ]
  };
  var explorer = null;
  function explorerSprites(suit) {
    var pal = {
      Y: T.colors.explorerHelmet, L: '#fffbe0', S: T.colors.explorerSkin, k: '#2a1a0a',
      C: suit, c: shadeHex(suit, 0.65), B: '#5a3b1f'
    };
    return { idle: PX.sprite(EXPLORER.idle, pal), walk: PX.sprite(EXPLORER.walk, pal) };
  }

  // ---- Parallax cave walls: a far and a near layer per biome ----
  var bgCache = {};
  function bgLayers(li) {
    if (bgCache[li]) return bgCache[li];
    var L = T.layers[li], sd = li * 101 + 7, i, k;
    var far = document.createElement('canvas'); far.width = 64; far.height = 64;
    var g = far.getContext('2d');
    g.fillStyle = L.cave[1]; g.fillRect(0, 0, 64, 64);
    for (i = 0; i < 16; i++) {
      var x = hash(i, 1, sd) * 64 | 0, y = hash(i, 2, sd) * 64 | 0, w = 4 + (hash(i, 3, sd) * 12 | 0), h = 2 + (hash(i, 4, sd) * 7 | 0);
      g.fillStyle = i % 3 ? L.cave[2] : L.cave[0];
      [0, -64].forEach(function (dx) { [0, -64].forEach(function (dy) { g.fillRect(x + dx, y + dy, w, h); }); });
    }
    var near = document.createElement('canvas'); near.width = 128; near.height = 128;
    g = near.getContext('2d');
    g.fillStyle = L.cave[0]; g.fillRect(0, 0, 128, 3); g.fillRect(0, 125, 128, 3);
    for (k = 0; k < 7; k++) {
      var sx = hash(k, 5, sd) * 128 | 0, len = 10 + (hash(k, 6, sd) * 34 | 0), sw = 4 + (hash(k, 7, sd) * 9 | 0), down = k % 2 === 0;
      for (var j = 0; j < len; j++) {
        var ww = Math.max(1, Math.round(sw * (1 - j / len))), yy = down ? 3 + j : 124 - j;
        g.fillStyle = L.cave[0]; g.fillRect(sx - (ww >> 1), yy, ww, 1);
        g.fillStyle = L.cave[2]; g.fillRect(sx - (ww >> 1), yy, 1, 1);
      }
    }
    return (bgCache[li] = { far: far, near: near });
  }
  function tileFill(g, img, offX, offY, w, h) {
    var iw = img.width, ih = img.height, x0 = -(((offX % iw) + iw) % iw), y0 = -(((offY % ih) + ih) % ih);
    for (var y = y0; y < h; y += ih) for (var x = x0; x < w; x += iw) g.drawImage(img, x, y);
  }
  // Draws biome `li`, fading into biome `next` by `fade` (0..1).
  function drawParallax(g, camX, camY, w, h, li, next, fade) {
    [[li, 1], [next, fade]].forEach(function (lay) {
      if (lay[0] === undefined || lay[1] <= 0) return;
      var B = bgLayers(lay[0]);
      g.globalAlpha = lay[1];
      tileFill(g, B.far, Math.round(camX * 0.3), Math.round(camY * 0.3), w, h);
      tileFill(g, B.near, Math.round(camX * 0.55), Math.round(camY * 0.55), w, h);
    });
    g.globalAlpha = 1;
  }

  // ---- Lamp light: a dithered, banded disc (pixel style instead of a smooth gradient) ----
  var lightCv = document.createElement('canvas'), lctx = lightCv.getContext('2d'), lamp = null;
  function lightSprite(r) {
    var c = document.createElement('canvas'), d = r * 2 + 1;
    c.width = c.height = d;
    var g = c.getContext('2d'), bands = [[0.45, 1], [0.72, 0.72], [1, 0.4]];
    g.fillStyle = '#000';
    for (var y = 0; y < d; y++) for (var x = 0; x < d; x++) {
      var dist = Math.sqrt((x - r) * (x - r) + (y - r) * (y - r)) / r + (((x + y) & 1) ? 0.035 : -0.035);
      for (var k = 0; k < bands.length; k++) if (dist <= bands[k][0]) { g.globalAlpha = bands[k][1]; g.fillRect(x, y, 1, 1); break; }
    }
    return c;
  }

  // ---- Background canvas, scaled up by a whole number so pixels stay crisp ----
  var cv = document.getElementById('title-bg'), ctx = cv && cv.getContext('2d'), TW = 240, TH = 135, dust = [];
  function resize() {
    if (!cv) return;
    var w = window.innerWidth, h = window.innerHeight, sc = Math.max(1, Math.ceil(Math.max(w / 400, h / 225)));
    TW = Math.ceil(w / sc); TH = Math.ceil(h / sc);
    cv.width = TW; cv.height = TH;
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(t) {
    if (!ctx) return;
    if (!explorer) { explorer = explorerSprites(T.colors.players[0]); lamp = lightSprite(54); }
    // Camera sinks through the layers and loops back to the top.
    var total = T.layers[T.layers.length - 1].from + 120, m = (t * 9) % total;
    var li = layerIndexAt(m), next = T.layers[li + 1], fade = 0;
    if (next && m > next.from - 20) fade = (m - (next.from - 20)) / 20;
    drawParallax(ctx, Math.round(t * 6), Math.round(m * 2), TW, TH, li, next ? li + 1 : undefined, Math.min(1, fade));
    // Ground strip with a walking explorer.
    var L = T.layers[li], gy = TH - 14;
    ctx.fillStyle = L.rock[1]; ctx.fillRect(0, gy, TW, 14);
    ctx.fillStyle = L.rock[3]; ctx.fillRect(0, gy, TW, 1);
    ctx.fillStyle = L.rock[0];
    for (var x = ((-Math.round(t * 20)) % 12 + 12) % 12 - 12; x < TW; x += 12) ctx.fillRect(x, gy + 5 + (x & 4 ? 2 : 0), 3, 2);
    var ex = Math.round(TW * 0.3), img = Math.floor(t * 8) % 2 ? explorer.walk : explorer.idle;
    // Darkness with the explorer's lamp punched out of it.
    var r = 54, lx = ex + 6, ly = gy - 9;
    lightCv.width = TW; lightCv.height = TH;
    lctx.fillStyle = 'rgba(4,2,10,' + (L.darkness * 0.8).toFixed(3) + ')';
    lctx.fillRect(0, 0, TW, TH);
    lctx.globalCompositeOperation = 'destination-out';
    lctx.drawImage(lamp, lx - r, ly - r);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCv, 0, 0);
    ctx.drawImage(img, ex, gy - 12);
    // Dust and twinkles.
    if (Math.random() < 0.3) dust.push({ x: Math.random() * TW, y: TH + 2, v: 4 + Math.random() * 10, c: Math.random() < 0.2 ? L.speck : 'rgba(255,255,255,.35)' });
    dust = dust.filter(function (d) { d.y -= d.v / 60; return d.y > -2; });
    dust.forEach(function (d) { ctx.fillStyle = d.c; ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1); });
    drawLogo(t);
  }

  // ---- The logo: the title in the big pixel font with gold bands, an outline and a sparkle ----
  var logoCv = document.getElementById('logo'), logoBase = null;
  function buildLogo() {
    var word = T.gameTitle.toUpperCase(), w = PX.width(word, 1, 'big'), h = PX.height('big', 1);
    var c = document.createElement('canvas'); c.width = w + 4; c.height = h + 5;
    var g = c.getContext('2d'), bands = ['#fff3a0', '#ffd23f', '#ffd23f', '#f0a020', '#f0a020', '#b0601a', '#b0601a'];
    // Shadow, outline, then gold rows.
    PX.text(g, word, 3, 4, '#2a1406', 1, null, 'big');
    [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (o) { PX.text(g, word, 2 + o[0], 2 + o[1], '#1a0d05', 1, null, 'big'); });
    var fill = document.createElement('canvas'); fill.width = c.width; fill.height = c.height;
    var f = fill.getContext('2d');
    PX.text(f, word, 2, 2, '#ffffff', 1, null, 'big');
    f.globalCompositeOperation = 'source-atop';
    bands.forEach(function (col, i) { f.fillStyle = col; f.fillRect(0, 2 + i, fill.width, 1); });
    g.drawImage(fill, 0, 0);
    return c;
  }
  function drawLogo(t) {
    if (!logoCv) return;
    if (!logoBase) {
      logoBase = buildLogo();
      logoCv.width = logoBase.width; logoCv.height = logoBase.height;
    }
    var g = logoCv.getContext('2d');
    g.clearRect(0, 0, logoCv.width, logoCv.height);
    g.drawImage(logoBase, 0, 0);
    // A sparkle that hops between letters.
    var k = Math.floor(t * 1.5), ph = (t * 1.5) % 1;
    if (ph < 0.5) {
      var sx = 3 + (hash(k, 1, 9) * (logoCv.width - 6) | 0), sy = 2 + (hash(k, 2, 9) * 4 | 0);
      g.fillStyle = '#ffffff';
      g.fillRect(sx, sy, 1, 1);
      if (ph > 0.15 && ph < 0.35) { g.fillRect(sx - 1, sy, 3, 1); g.fillRect(sx, sy - 1, 1, 3); }
    }
  }

  window.Title = { draw: draw };
})();
