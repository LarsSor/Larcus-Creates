/*
  PIXEL HELPERS
  -------------
  Everything in MINED is drawn from code, no image files:
    - Pixel.text(): crisp bitmap text on a canvas, using the fonts in js/font.js
      ('small' 3x5 or 'big' 5x7).
    - Pixel.sprite(): turns rows of characters into a small image,
      e.g. ['.YY.', 'YLLY'] with { Y: '#ffd23f', L: '#fff' }. '.' = see-through.
*/
(function () {
  'use strict';
  var FONTS = window.PIXEL_FONT;
  var cache = {}, cacheSize = 0;

  // Draws text with its top-left at (x, y). `shadow` adds a 1-pixel drop shadow.
  function text(ctx, str, x, y, color, scale, shadow, font) {
    scale = scale || 1; font = font || 'small';
    var key = font + '|' + str + '|' + color + '|' + scale + '|' + (shadow || '');
    var img = cache[key];
    if (!img) {
      if (cacheSize > 500) { cache = {}; cacheSize = 0; }
      img = cache[key] = render(String(str).toUpperCase(), color, scale, shadow, FONTS[font]);
      cacheSize++;
    }
    ctx.drawImage(img, Math.round(x), Math.round(y));
  }
  function render(s, color, scale, shadow, F) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, width(s, scale, F) + (shadow ? scale : 0));
    c.height = F.h * scale + (shadow ? scale : 0);
    var g = c.getContext('2d');
    if (shadow) glyphs(g, s, scale, scale, shadow, scale, F);
    glyphs(g, s, 0, 0, color, scale, F);
    return c;
  }
  function glyphs(g, s, x, y, color, scale, F) {
    g.fillStyle = color;
    for (var i = 0; i < s.length; i++) {
      var rows = F.glyphs[s[i]] || F.glyphs['?'];
      for (var r = 0; r < rows.length; r++) {
        for (var c = 0; c < rows[r].length; c++) {
          if (rows[r][c] === '#') g.fillRect(x + i * (F.w + 1) * scale + c * scale, y + r * scale, scale, scale);
        }
      }
    }
  }
  function width(str, scale, F) {
    if (typeof F === 'string' || !F) F = FONTS[F || 'small'];
    return Math.max(0, String(str).length * (F.w + 1) - 1) * (scale || 1);
  }
  function height(font, scale) { return FONTS[font || 'small'].h * (scale || 1); }

  function sprite(rows, pal) {
    var c = document.createElement('canvas');
    c.width = rows[0].length; c.height = rows.length;
    var g = c.getContext('2d');
    rows.forEach(function (row, y) {
      for (var x = 0; x < row.length; x++) {
        var col = pal[row[x]];
        if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
      }
    });
    return c;
  }
  // Mirror image (for walking left).
  function flip(img) {
    var c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    var g = c.getContext('2d');
    g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0);
    return c;
  }

  window.Pixel = { text: text, width: width, height: height, sprite: sprite, flip: flip };
})();
