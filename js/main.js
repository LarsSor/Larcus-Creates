/*
  MAIN
  ----
  Screen switching and the frame loop. The game itself is not built yet:
  "Start" opens the empty #play screen, which is where the new game goes.
*/
(function () {
  'use strict';
  var T = window.THEME;
  var $ = function (s) { return document.querySelector(s); };

  document.title = T.gameTitle + ' - ' + T.subtitle;
  $('#title').textContent = T.gameTitle;
  $('#tagline').textContent = T.tagline;

  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('#' + id).classList.add('active');
  }
  function startGame() { window.Sfx.count(true); show('play'); }
  function toMenu() { window.Sfx.blip(); show('menu'); }

  $('#start').addEventListener('click', startGame);
  $('#quit').addEventListener('click', toMenu);
  document.addEventListener('keydown', function (e) {
    if (!$('#menu').classList.contains('active')) return;
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') startGame();
  });

  function loop(now) {
    if ($('#menu').classList.contains('active')) window.Title.draw(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
