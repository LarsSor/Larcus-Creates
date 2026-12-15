/*
  MINED - hosted tournaments (needs an account; the server side is supabase/cups.sql
  and the referee's "cup" action).

  A free-for-all on one mineshaft: the host picks the settings and invites
  friends. Everyone digs the same prompts, one run each, any time before it
  closes, with the leader's run digging beside theirs as a ghost.
  (Brackets and 2v2 come later.)

  This file: the Tournaments strip on the menu, and a panel with your
  tournaments, their standings, and the form to host one.
  Opening a tournament's standings from anywhere:
  document.dispatchEvent(new CustomEvent('mined:cup', { detail: id })).
*/
(function () {
  'use strict';
  var Cloud = window.MinedCloud;
  if (!Cloud || !Cloud.social) return;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function blip() { if (window.Chip) Chip.blip(); }

  var modal = $('#cup-modal'), box = modal.querySelector('.cup-body'), strip = $('#cup-strip');
  var last = null;          // {left, cups} from mined_cups
  var view = 'list';        // what the panel shows: 'list', 'host', or a tournament's id
  var form = { format: 'ffa', team: 'combined', count: 8, topic: 'mixed', rules: 'dig', hours: 24, names: {} }, note = '';

  function modeText(mode) {
    var p = String(mode).split(':');
    return p[1] + ' prompts · ' + (p[2] === 'mixed' ? 'Mixed' : esc(p[2])) + ' · ' + (p[3] === 'classic' ? 'Classic' : 'Dig deeper');
  }
  function left(at) {   // "ends in 4h"
    var ms = Date.parse(at) - Date.now();
    if (ms <= 0) return 'ended';
    var m = Math.ceil(ms / 60000);
    return m < 60 ? m + ' min left' : m < 48 * 60 ? Math.round(m / 60) + 'h left' : Math.round(m / 1440) + ' days left';
  }
  function whose(c) { return c.mine ? 'Your tournament' : esc(c.host) + '\'s tournament'; }

  function load() {
    if (!Cloud.user()) { last = null; drawStrip(); return Promise.resolve(null); }
    return Cloud.social('mined_cups').then(function (r) {
      if (!r.error && r.data) last = r.data;
      drawStrip();
      if (!modal.classList.contains('hidden') && view === 'list') draw();
      return last;
    });
  }
  setInterval(function () { if (!document.hidden && $('#menu').classList.contains('active')) load(); }, 60000);

  // ---- The strip on the menu ----
  function toDig() {   // an open tournament you haven't dug yet
    return last ? last.cups.filter(function (c) { return c.open && c.me.state !== 'done'; })[0] : null;
  }
  function drawStrip() {
    if (!strip) return;
    if (!Cloud.user() || !last) { strip.classList.add('hidden'); return; }
    var c = toDig(), open = last.cups.filter(function (x) { return x.open; }), line;
    if (c) line = (c.mine ? 'Your tournament' : '<b>' + esc(c.host) + '</b> invited you') + ': ' + modeText(c.mode) + ' · ' + left(c.ends_at);
    else if (open.length) {
      var o = open[0];
      line = whose(o) + ': you\'re <b>#' + o.me.rank + '</b> of ' + o.done + (o.members > o.done ? ' · ' + (o.members - o.done) + ' still to dig' : '') + ' · ' + left(o.ends_at);
    } else line = 'Host a tournament for your friends: any-time mineshaft, or a live bracket together.';
    strip.innerHTML = '<div class="ds-text"><div class="ds-title">🏆 Tournaments</div><div class="ds-line">' + line + '</div></div>' +
      '<div class="ds-btns">' + (c ? '<button class="small ds-dig" data-cup="play" data-id="' + c.id + '" type="button">' + (c.me.state === 'playing' ? 'Continue my run' : 'Dig in') + '</button>' : '') +
      (last.cups.length ? '<button class="small" data-cup="open" type="button">Tournaments</button>' : '') +
      '<button class="small" data-cup="host" type="button">Host</button>' +
      '<button class="small" data-cup="join" type="button">Join code</button></div>';
    strip.classList.remove('hidden');
  }

  // ---- The panel ----
  function draw() {
    if (view === 'list') return drawList();
    if (view === 'host') return drawHost();
    return drawBoard(view);
  }
  function drawList() {
    var html = '<h3>Tournaments</h3>';
    if (!last) { box.innerHTML = html + '<p class="db-sub">Can\'t reach the server right now.</p><button class="small fr-close" data-cup="close">Close</button>'; return; }
    html += '<p class="db-sub">You and your friends dig the same prompts, one run each, any time before it closes. Best score wins.</p>';
    html += '<button class="big db-go" data-cup="host" type="button">Host a tournament</button>' +
      '<button class="small fr-close" data-cup="join" type="button">Join a party with a code</button>' +
      '<p class="db-sub" style="margin-top:6px">' + last.left + ' of 3 left to host this week</p>';
    if (!last.cups.length) html += '<div class="fr-empty">No tournaments yet. Host one, or ask a friend to invite you!</div>';
    else html += '<div class="fr-list">' + last.cups.map(function (c) {
      var st = c.me.state === 'done' ? '#' + c.me.rank + ' · ' + c.me.score + ' pts' : !c.open ? 'missed it' : c.me.state === 'playing' ? 'still digging' : 'not dug yet';
      var sub = modeText(c.mode) + ' · ' + c.done + ' of ' + c.members + ' dug · ' + (c.open ? left(c.ends_at) : 'over') +
        (c.leader ? ' · leader ' + esc(c.leader.name) + ' ' + c.leader.score : '');
      return '<div class="cup-row' + (c.open ? '' : ' over') + '"><div class="cup-info"><div class="cup-name">' + whose(c) + ' <span class="cup-me">' + st + '</span></div>' +
        '<div class="cup-sub">' + sub + '</div></div><div class="fr-btns">' +
        (c.open && c.me.state !== 'done' ? '<button class="small ds-dig" data-cup="play" data-id="' + c.id + '" type="button">' + (c.me.state === 'playing' ? 'Continue' : 'Dig') + '</button>' : '') +
        '<button class="small" data-cup="board" data-id="' + c.id + '" type="button">Standings</button></div></div>';
    }).join('') + '</div>';
    html += '<button class="small fr-close" data-cup="close">Close</button>';
    box.innerHTML = html;
  }

  function opt(group, value, label, on) {
    return '<button type="button" class="' + (on ? 'sel' : '') + '" data-cf="' + group + '" data-v="' + esc(value) + '">' + label + '</button>';
  }
  function drawHost() {
    var friends = window.MinedFriends && MinedFriends.list ? MinedFriends.list() : [];
    var topics = [].map.call(document.querySelectorAll('.group[data-group="category"] button'), function (b) { return [b.getAttribute('data-value'), b.textContent]; });
    var html = '<h3>Host a tournament</h3>';
    var br = form.format !== 'ffa', duo = form.format === 'duo';
    if (!br && last && last.left <= 0) html += '<p class="db-sub"><b>You\'ve hosted 3 tournaments this week.</b> More soon!</p>';
    html += '<div class="fr-sec">Format</div><div class="group cup-group">' + opt('format', 'ffa', 'Mineshaft (any time)', !br) + opt('format', 'bracket', 'Bracket (live, together)', form.format === 'bracket') +
      opt('format', 'duo', '2v2 bracket (live)', duo) + '</div>' +
      (duo ? '<div class="fr-sec">2v2 mode</div><div class="group cup-group">' + opt('team', 'combined', 'Combined', form.team === 'combined') + opt('team', 'relay', 'Relay', form.team === 'relay') + '</div>' : '') +
      '<p class="db-sub cup-about">' + (duo ? (form.team === 'relay'
          ? 'Relay: you and your teammate share one tunnel and take turns, each answer rarer than the last. A cave-in buries it for both, and you both have to press Cash out to bank it.'
          : 'Combined: you and your teammate dig a tunnel each and your points add up, but you can\'t both use the same answer.') +
          ' Teams are made in the lobby (you can shuffle or swap them); an odd number of teams gets byes.'
        : br ? 'Everyone plays at the same time, each on their own phone: knockout 1v1s, byes for odd numbers, up to the champion. You\'ll get a room code to read out.'
        : 'Everyone digs the same prompts, one run each, any time before it closes. The leader so far digs beside you. Best score wins.') + '</p>' +
      '<div class="fr-sec">Prompts</div><div class="group cup-group">' + [8, 12, 20].map(function (n) { return opt('count', n, n + ' prompts', form.count === n); }).join('') + '</div>' +
      '<div class="fr-sec">Rules</div><div class="group cup-group">' + opt('rules', 'dig', 'Dig deeper', form.rules === 'dig') + opt('rules', 'classic', 'Classic (one answer)', form.rules === 'classic') + '</div>' +
      '<div class="fr-sec">Topic</div><div class="group cup-group">' + topics.map(function (t) { return opt('topic', t[0], esc(t[1]), form.topic === t[0]); }).join('') + '</div>' +
      '';
    if (br) {
      box.innerHTML = html + '<div class="fr-note">' + note + '</div><button class="big db-go" data-cup="party" type="button">Open the lobby</button>' +
        '<button class="small fr-close" data-cup="back">Back</button>';
      return;
    }
    html += '<div class="fr-sec">Open for</div><div class="group cup-group">' + opt('hours', 1, '1 hour', form.hours === 1) + opt('hours', 24, '1 day', form.hours === 24) + opt('hours', 72, '3 days', form.hours === 72) + '</div>' +
      '<div class="fr-sec">Invite friends (up to 15)</div>';
    if (!friends.length) html += '<div class="fr-empty">Add some friends first (the Friends button, top right).</div>';
    else html += '<div class="fr-list cup-pick">' + friends.map(function (f) {
      return '<label class="fr-row"><input type="checkbox" data-cf="name" value="' + esc(f.name) + '"' + (form.names[f.name] ? ' checked' : '') + '>' +
        '<span class="fr-dot' + (f.online ? ' on' : '') + '"></span><span class="fr-name">' + esc(f.name) + '</span></label>';
    }).join('') + '</div>';
    var n = Object.keys(form.names).filter(function (k) { return form.names[k]; }).length;
    html += '<div class="fr-note">' + note + '</div>' +
      '<button class="big db-go" data-cup="make" type="button"' + (n && !(last && last.left <= 0) ? '' : ' disabled') + '>Start it' + (n ? ' with ' + n + ' friend' + (n === 1 ? '' : 's') : '') + '</button>' +
      '<button class="small fr-close" data-cup="back">Back</button>';
    box.innerHTML = html;
  }

  function row(x) {
    return '<div class="db-row' + (x.me ? ' me' : '') + '"><span class="db-rank">#' + x.rank + '</span><span class="db-name">' + esc(x.name) + '</span>' +
      '<span class="db-pts">' + x.score + ' pts</span><span class="db-veins">' + x.veins + ' vein' + (x.veins === 1 ? '' : 's') + '</span></div>';
  }
  function drawBoard(id) {
    box.innerHTML = '<h3>Standings</h3><p class="db-sub">Loading...</p>';
    Cloud.social('mined_cup_board', { p_cup: id }).then(function (r) {
      if (view !== id || modal.classList.contains('hidden')) return;
      var b = r.data;
      if (!b) { box.innerHTML = '<h3>Standings</h3><p class="db-sub">Can\'t find that tournament.</p><button class="small fr-close" data-cup="back">Back</button>'; return; }
      var me = b.waiting.filter(function (w) { return w.me; })[0];
      var html = '<h3>' + whose(b) + '</h3><p class="db-sub">' + modeText(b.mode) + ' · ' + (b.open ? left(b.ends_at) : 'over') + '</p>';
      if (!b.open && b.top[0]) html += '<p class="db-sub cup-champ">🏆 Champion: <b>' + esc(b.top[0].name) + '</b> (' + b.top[0].score + ' pts)</p>';
      html += b.top.length ? '<div class="fr-list">' + b.top.map(row).join('') + '</div>' : '<div class="fr-empty">Nobody has finished a run yet.</div>';
      if (b.waiting.length) html += '<div class="fr-sec">' + (b.open ? 'Still to dig' : 'Didn\'t dig') + '</div><div class="fr-list">' + b.waiting.map(function (w) {
        return '<div class="fr-row"><span class="fr-name">' + esc(w.name) + (w.me ? ' (you)' : '') + '</span><span class="fr-tag">' + (w.playing ? 'digging' : '') + '</span></div>';
      }).join('') + '</div>';
      if (b.open && me) html += '<button class="big db-go" data-cup="play" data-id="' + b.id + '" type="button">' + (me.playing ? 'Continue my run' : 'Dig my run') + '</button>';
      if (b.open && b.mine) html += '<button class="small fr-close" data-cup="end" data-id="' + b.id + '" type="button">End it now</button>';
      html += '<button class="small fr-close" data-cup="back">Back</button>';
      box.innerHTML = html;
    });
  }

  function open(v) {
    if (window.MinedStats) MinedStats.track('cups_open');
    view = v || 'list'; note = '';
    modal.classList.remove('hidden');
    if (view === 'list') box.innerHTML = '<h3>Tournaments</h3><p class="db-sub">Loading...</p>';
    else draw();
    load().then(function () { if (view === 'list') draw(); });
  }
  function close() { modal.classList.add('hidden'); }

  function make() {
    var names = Object.keys(form.names).filter(function (k) { return form.names[k]; });
    var mode = ['normal', form.count, form.topic, form.rules].join(':');
    note = 'Setting it up...'; drawHost();
    Cloud.social('mined_cup_host', { p_mode: mode, p_names: names, p_hours: form.hours }).then(function (r) {
      if (r.error || !r.data) { note = '<span class="bad">' + esc(r.error || 'Couldn\'t start it') + '</span>'; if (window.Chip) Chip.bad(); return drawHost(); }
      form.names = {}; note = '';
      if (window.Chip) Chip.good();
      load().then(function () { open(r.data.id); });
    });
  }
  function play(id) {
    var c = last && last.cups.filter(function (x) { return x.id === id; })[0];
    close();
    if (!c) return;
    if (window.MinedGame && MinedGame.startCup) MinedGame.startCup({ id: c.id, mode: c.mode, host: c.host, mine: c.mine });
    else location.reload();   // an old copy of the game: load it fresh
  }

  document.addEventListener('click', function (e) {
    var f = e.target.closest('[data-cf]');
    if (f && modal.contains(f)) {
      var g = f.getAttribute('data-cf');
      if (g === 'name') { form.names[f.value] = f.checked; note = ''; return drawHost(); }
      blip();
      var v = f.getAttribute('data-v');
      if (g === 'count' || g === 'hours') form[g] = +v; else if (g === 'topic' || g === 'rules' || g === 'format' || g === 'team') form[g] = v;
      note = '';
      return drawHost();
    }
    var b = e.target.closest('[data-cup]');
    if (!b) return;
    var a = b.getAttribute('data-cup'), id = b.getAttribute('data-id');
    blip();
    if (a === 'open') open('list');
    else if (a === 'host') open('host');
    else if (a === 'close') close();
    else if (a === 'back') { view = 'list'; draw(); }
    else if (a === 'board') { view = id; draw(); }
    else if (a === 'make') make();
    else if (a === 'join') { close(); document.dispatchEvent(new CustomEvent('mined:party', { detail: 'join' })); }
    else if (a === 'party') {
      if (!window.MinedParty) return location.reload();
      b.disabled = true; note = 'Opening the lobby...';
      MinedParty.host(['normal', form.count, form.topic, form.rules].join(':'), form.format === 'duo' ? 'duo' : 'solo', form.format === 'duo' ? form.team : null).then(function (r) {
        b.disabled = false;
        if (r.error) { note = '<span class="bad">' + esc(r.error) + '</span>'; return drawHost(); }
        note = ''; close();
      });
    }
    else if (a === 'play') { if (last) play(id); else load().then(function () { play(id); }); }
    else if (a === 'end') {
      b.disabled = true;
      Cloud.social('mined_cup_close', { p_cup: id }).then(function () { load(); if (view === id) draw(); });
    }
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
  document.addEventListener('mined:cup', function (e) { open(e.detail || 'list'); });
  document.addEventListener('mined:profile', load);
  document.addEventListener('mined:screen', function (e) { if (e.detail === 'menu') load(); });
  load();
})();
