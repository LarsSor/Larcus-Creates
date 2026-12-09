/*
  NEW GAME - starter
  ------------------
  A canvas, a 60fps loop with update(dt) + draw(), and keyboard input.
  The moving square is just a demo so you can see it running; replace it.
*/
(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;

  // ---- Input: keys currently held down ----
  var keys = {};
  window.addEventListener('keydown', function (e) { keys[e.key.toLowerCase()] = true; });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });
  function held(a, b) { return keys[a] || keys[b]; }

  // ---- Game state ----
  var player = { x: W / 2 - 8, y: H / 2 - 8, size: 16, speed: 90 };

  function update(dt) {
    if (held('arrowleft', 'a')) player.x -= player.speed * dt;
    if (held('arrowright', 'd')) player.x += player.speed * dt;
    if (held('arrowup', 'w')) player.y -= player.speed * dt;
    if (held('arrowdown', 's')) player.y += player.speed * dt;
    player.x = Math.max(0, Math.min(W - player.size, player.x));
    player.y = Math.max(0, Math.min(H - player.size, player.y));
  }

  function draw() {
    ctx.fillStyle = '#1b2530';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4fd1a5';
    ctx.fillRect(Math.round(player.x), Math.round(player.y), player.size, player.size);
  }

  // ---- Loop ----
  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000); // seconds, capped so a hidden tab doesn't jump
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
