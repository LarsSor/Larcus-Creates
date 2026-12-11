/*
  MINED - the Daily Mineshaft (the daily tournament).

  Signed in, the Daily 7 is the Daily Mineshaft: everyone digs the same 7
  prompts, one run a day, and the referee checks every answer (supabase/
  functions/referee). Today's leader digs beside you as a ghost. Finished
  runs go on today's leaderboard (supabase/daily.sql), which anyone can see.
  A new mineshaft opens at midnight Eastern time.

  This file: the note under the Match buttons and the leaderboard panel.
  Opening the panel from anywhere: document.dispatchEvent(new CustomEvent('mined:daily')).
*/
(function () {
  'use strict';
  var Cloud = window.MinedCloud;
  if (!Cloud || !Cloud.board) return;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function blip() { if (window.Chip) Chip.blip(); }

  var modal = $('#daily-modal'), box = modal.querySelector('.db-body'), note = $('#daily-note');
  var last = null;   // the last leaderboard we fetched

  // ---- The note under the Match buttons (when Daily 7 is picked) ----
  function dailyPicked() { var b = document.querySelector('.group[data-group="match"] .sel'); return b && b.getAttribute('data-value') === 'daily-7'; }
  function drawNote() {
    if (!note) return;
    note.classList.toggle('hidden', !dailyPicked());
    if (!Cloud.user()) {
      note.innerHTML = 'Today\'s 7 against an AI miner. <b>Sign in</b> to dig the Daily Mineshaft and get on the leaderboard.' +
        '<button class="small link" data-db="open" type="button">Leaderboard</button>';
      return;
    }
    var me = last && last.me;
    note.innerHTML = me
      ? 'You dug today\'s mineshaft: <b>' + me.score + ' pts, #' + me.rank + ' of ' + last.miners + '</b>. A new one opens at midnight Eastern.'
      : '<b>Daily Mineshaft:</b> everyone digs the same 7 prompts, one run a day, racing today\'s leader.';
    note.innerHTML += '<button class="small link" data-db="open" type="button">Leaderboard</button>';
  }
  function load() {
    return Cloud.board().then(function (b) { if (b) last = b; drawNote(); return b; });
  }

  // ---- The leaderboard panel ----
  function row(x, cls) {
    return '<div class="db-row' + (x.me ? ' me' : '') + (x.friend ? ' friend' : '') + (cls ? ' ' + cls : '') + '">' +
      '<span class="db-rank">#' + x.rank + '</span><span class="db-name">' + esc(x.name) + '</span>' +
      '<span class="db-pts">' + x.score + ' pts</span><span class="db-veins">' + x.veins + ' vein' + (x.veins === 1 ? '' : 's') + '</span></div>';
  }
  function draw(b) {
    var html = '<h3>Today\'s Mineshaft</h3>';
    if (!b) {
      box.innerHTML = html + '<p class="db-sub">Can\'t reach the leaderboard right now.</p><button class="small fr-close" data-db="close">Close</button>';
      return;
    }
    html += '<p class="db-sub">' + b.miners + ' miner' + (b.miners === 1 ? '' : 's') + ' so far · a new mineshaft at midnight Eastern' +
      (b.yesterday ? '<br>Yesterday\'s champion: <b>' + esc(b.yesterday.name) + '</b> (' + b.yesterday.score + ' pts)' : '') + '</p>';
    if (!b.top.length) html += '<div class="fr-empty">Nobody has finished today\'s run yet. Be the first!</div>';
    html += '<div class="fr-list">' + b.top.map(function (x) { return row(x); }).join('');
    var extra = (b.friends || []).slice();
    if (b.me && b.me.rank > 25) extra.push(Object.assign({ me: true }, b.me));
    extra.sort(function (x, y) { return x.rank - y.rank; });
    if (extra.length) html += '<div class="db-gap">⋮</div>' + extra.map(function (x) { return row(Object.assign({ friend: !x.me }, x)); }).join('');
    html += '</div>';
    if (!Cloud.user()) html += '<p class="db-sub" style="margin-top:12px">Sign in to dig the Daily Mineshaft and get on the board.</p>';
    else if (!b.me) {
      if (b.playing) html += '<p class="db-sub" style="margin-top:12px">You left today\'s run part-way. It goes on the board as it stood when you come back.</p>';
      html += '<button class="big db-go" data-db="play">' + (b.playing ? 'Close out my run' : 'Dig today\'s mineshaft') + '</button>';
    }
    html += '<button class="small fr-close" data-db="close">Close</button>';
    box.innerHTML = html;
  }
  function open() {
    box.innerHTML = '<h3>Today\'s Mineshaft</h3><p class="db-sub">Loading...</p>';
    modal.classList.remove('hidden');
    load().then(draw);
  }
  function close() { modal.classList.add('hidden'); }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-db]');
    if (!b) return;
    var a = b.getAttribute('data-db');
    blip();
    if (a === 'open') open();
    else if (a === 'close') close();
    else if (a === 'play') {
      close();
      if (window.MinedGame && MinedGame.startDaily) MinedGame.startDaily(); else location.reload();
    }
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
  document.addEventListener('mined:daily', open);
  // The note follows the Match buttons, your sign-in, and coming back to the menu after a run.
  var grp = document.querySelector('.group[data-group="match"]');
  if (grp) grp.addEventListener('click', function () { setTimeout(drawNote, 0); });
  document.addEventListener('mined:profile', load);
  document.addEventListener('mined:screen', function (e) { if (e.detail === 'menu') load(); });
  drawNote(); load();
})();
