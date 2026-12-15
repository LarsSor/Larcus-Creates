/*
  MINED - party brackets: a group of friends playing together, live (needs an
  account; the server side is supabase/parties.sql).

  The host opens a lobby and reads out its 4-letter room code (friends can be
  invited too). Start shuffles everyone into a knockout bracket; spare places
  are byes. Each round's matches are live 1v1s, all at once, each player on
  their own device; when your match is ready, Play starts it (the referee runs
  it like any live match). The bracket fills in as matches end, up to the
  champion.

  This file: the party strip on the menu, and the party panel (join with a
  code, the lobby, the bracket). Open it from anywhere:
  document.dispatchEvent(new CustomEvent('mined:party', { detail: 'join' | 'host' | undefined })).
*/
(function () {
  'use strict';
  var Cloud = window.MinedCloud;
  if (!Cloud || !Cloud.social) return;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function blip() { if (window.Chip) Chip.blip(); }
  function busy() { return window.MinedGame && MinedGame.busy && MinedGame.busy(); }

  var modal = $('#party-modal'), box = modal.querySelector('.party-body'), strip = $('#party-strip');
  var mine = null;        // {party, invites} from mined_party_mine
  var pid = null, st = null, view = 'party', note = '', code = '', picked = null;   // picked: a player the host tapped to swap
  var started = {};       // live matches this game has already started (Play again if it didn't happen)
  var dismissed = {};     // invites you said no to
  var pollT = null;

  function modeText(mode) {
    var p = String(mode).split(':');
    return p[1] + ' prompts · ' + (p[2] === 'mixed' ? 'Mixed' : esc(p[2])) + ' · ' + (p[3] === 'classic' ? 'Classic' : 'Dig deeper');
  }
  function duo() { return st && st.kind === 'duo'; }
  function kindText() { return duo() ? '2v2 ' + (st.team === 'relay' ? 'Relay' : 'Combined') + ' · knockout bracket of teams' : 'knockout bracket, live 1v1s'; }
  function roundName(r, total) {
    var left = total - r;
    return left === 1 ? 'Final' : left === 2 ? 'Semi-finals' : left === 3 ? 'Quarter-finals' : 'Round ' + (r + 1);
  }

  // ---- Checking in ----
  function loadMine() {
    if (!Cloud.user()) { mine = null; pid = null; st = null; drawStrip(); return Promise.resolve(); }
    return Cloud.social('mined_party_mine').then(function (r) {
      if (r.error || !r.data) return;
      mine = r.data;
      if (mine.party && !pid) pid = mine.party.id;
      if (!mine.party && pid && st && st.state !== 'over') { pid = null; st = null; }
      drawStrip();
    });
  }
  function loadState() {
    if (!pid) return Promise.resolve();
    var want = pid;
    return Cloud.social('mined_party_state', { p_party: pid }).then(function (r) {
      if (pid !== want) return;
      if (r.error) return;
      if (!r.data) { pid = null; st = null; if (view === 'party') view = 'join'; draw(); drawStrip(); return; }
      st = r.data;
      draw(); drawStrip();
    });
  }
  // While you're in a party: every 2 seconds (it moves the bracket on). Otherwise: every 10, for invites.
  function schedule() {
    clearTimeout(pollT);
    var inParty = !!pid && !(st && st.state === 'over' && modal.classList.contains('hidden'));
    pollT = setTimeout(function () {
      if (busy() || (document.hidden && modal.classList.contains('hidden'))) return schedule();
      (pid ? loadState() : loadMine()).then(schedule, schedule);
    }, inParty ? 2000 : 10000);
  }

  // ---- The strip on the menu ----
  function drawStrip() {
    if (!strip) return;
    var inv = mine && mine.invites.filter(function (i) { return !dismissed[i.id]; })[0], html = '';
    if (pid && st) {
      var line = st.state === 'lobby' ? 'Room code <b>' + esc(st.code) + '</b> · ' + st.players.length + ' in the lobby'
        : st.state === 'over' ? '🏆 Champion: <b>' + esc(st.champion) + '</b>'
        : st.you ? '<b>Your match is on!</b>' : roundName(st.round, st.rounds[0] ? Math.log2(st.rounds[0].length * 2) : 1) + ' under way';
      html = '<div class="ds-text"><div class="ds-title">🎉 Party bracket</div><div class="ds-line">' + line + '</div></div>' +
        '<div class="ds-btns"><button class="small ds-dig" data-pt="open" type="button">' + (st.you ? 'Play' : 'Open') + '</button></div>';
    } else if (inv) {
      html = '<div class="ds-text"><div class="ds-title">🎉 Party bracket</div><div class="ds-line"><b>' + esc(inv.from) + '</b> invited you to a party bracket</div></div>' +
        '<div class="ds-btns"><button class="small ds-dig" data-pt="accept" data-id="' + inv.id + '" type="button">Join</button>' +
        '<button class="small" data-pt="nothanks" data-id="' + inv.id + '" type="button">No thanks</button></div>';
    }
    strip.innerHTML = html;
    strip.classList.toggle('hidden', !html);
  }

  // ---- The panel ----
  function draw() {
    if (modal.classList.contains('hidden')) return;
    if (view === 'join' || !pid) return drawJoin();
    if (!st) { box.innerHTML = '<h3>Party bracket</h3><p class="db-sub">Loading...</p>'; return; }
    if (st.state === 'lobby') return drawLobby();
    return drawBracket();
  }
  function drawJoin() {
    var had = document.activeElement && document.activeElement.id === 'party-code';
    box.innerHTML = '<h3>Join a party</h3><p class="db-sub">Type the room code the host reads out.</p>' +
      '<form class="party-join"><input id="party-code" class="field party-code" maxlength="4" autocomplete="off" spellcheck="false" placeholder="CODE" value="' + esc(code) + '">' +
      '<button class="big" type="submit">Join</button></form><div class="fr-note">' + note + '</div>' +
      '<button class="small fr-close" data-pt="close" type="button">Close</button>';
    var i = $('#party-code');
    if (i) { i.focus(); if (had) i.setSelectionRange(code.length, code.length); }
  }
  function drawLobby() {
    var html = '<h3>' + (st.mine ? 'Your party' : esc(st.host) + '\'s party') + '</h3>' +
      '<div class="party-codebox">Room code<div class="party-bigcode">' + esc(st.code) + '</div></div>' +
      '<p class="db-sub">' + modeText(st.mode) + ' · ' + kindText() + '<br>Everyone taps <b>Join code</b> on their menu and types it in.</p>' +
      '<div class="fr-sec">In the lobby (' + st.players.length + ' of 16)</div>';
    var who = function (p) {
      return '<div class="fr-row' + (picked === p.name ? ' picked' : '') + '"><span class="fr-dot' + (p.here ? ' on' : '') + '"></span>' +
        (duo() && st.mine ? '<button class="small link fr-name pt-pick" data-pt="pick" data-name="' + esc(p.name) + '" type="button" title="Tap two players to swap them">' : '<span class="fr-name">') +
        esc(p.name) + (p.me ? ' (you)' : '') + (p.name === st.host ? ' · host' : '') + (duo() && st.mine ? '</button>' : '</span>') +
        (st.mine && !p.me ? '<button class="small link fr-x" data-pt="kick" data-name="' + esc(p.name) + '" title="Take out" type="button">✕</button>' : '') + '</div>';
    };
    if (duo()) {   // teams of two
      var teams = {}, order = [];
      st.players.forEach(function (p) { if (!teams[p.team]) { teams[p.team] = []; order.push(p.team); } teams[p.team].push(p); });
      html += order.map(function (t, i) {
        var ps = teams[t];
        return '<div class="pt-team"><div class="pt-tname">Team ' + (i + 1) + (ps.length < 2 ? ' · needs a teammate' : '') + '</div><div class="fr-list">' + ps.map(who).join('') + '</div></div>';
      }).join('');
      if (st.mine) html += '<p class="db-sub" style="margin-top:6px">Tap two players to swap them, or <button class="small link" data-pt="shuffle" type="button">shuffle the teams</button>.</p>';
    } else html += '<div class="fr-list">' + st.players.map(who).join('') + '</div>';
    if (st.mine) {
      var here = {}; st.players.forEach(function (p) { here[p.name] = true; });
      var fr = (window.MinedFriends && MinedFriends.list ? MinedFriends.list() : []).filter(function (f) { return !here[f.name]; });
      if (fr.length) html += '<div class="fr-sec">Invite friends</div><div class="fr-list cup-pick">' + fr.map(function (f) {
        return '<div class="fr-row"><span class="fr-dot' + (f.online ? ' on' : '') + '"></span><span class="fr-name">' + esc(f.name) + '</span>' +
          '<button class="small" data-pt="invite" data-name="' + esc(f.name) + '" type="button">Invite</button></div>';
      }).join('') + '</div>';
      var need = duo() ? (st.players.length < 4 ? 'Waiting for 4 miners...' : st.players.length % 2 ? 'Waiting for an even number...' : '') : st.players.length < 2 ? 'Waiting for miners...' : '';
      html += '<div class="fr-note">' + note + '</div><button class="big db-go" data-pt="start" type="button"' + (need ? ' disabled' : '') + '>' +
        (need || 'Start the bracket') + '</button>';
    } else html += '<p class="db-sub" style="margin-top:12px">Waiting for ' + esc(st.host) + ' to start the bracket...</p>';
    html += '<button class="small fr-close" data-pt="leave" type="button">' + (st.mine ? 'Close the party' : 'Leave') + '</button>' +
      '<button class="small fr-close" data-pt="close" type="button">Hide</button>';
    box.innerHTML = html;
  }
  function drawBracket() {
    var total = st.rounds.length ? Math.log2(st.rounds[0].length * 2) : 1, html = '<h3>' + (st.mine ? 'Your party' : esc(st.host) + '\'s party') + '</h3>';
    var meIn = st.rounds[st.rounds.length - 1].some(function (m) { return m.me; });
    var myName = (st.players.filter(function (p) { return p.me; })[0] || {}).name;
    var lost = st.rounds.some(function (rd) { return rd.some(function (m) { return m.me && m.w !== null && (m.w === 0 ? m.b : m.a) === myName; }); });
    if (st.state === 'over') html += '<div class="party-champ">🏆 ' + esc(st.champion) + ' is the champion!</div>';
    else if (st.you) html += '<div class="party-you">Your match: ' + (st.you.mate ? 'you &amp; ' + esc(st.you.mate) : 'you') + ' vs <b>' + esc(st.you.rival.name) + '</b><button class="big ds-dig" data-pt="play" type="button">' + (started[st.you.match] ? 'Play again' : 'Play my match') + '</button></div>';
    else if (lost) html += '<p class="db-sub">You\'re out. Watch the rest of the bracket!</p>';
    else if (meIn) html += '<p class="db-sub">You\'re through! Waiting for the other matches...</p>';
    html += '<div class="party-bracket">' + st.rounds.map(function (rd, r) {
      return '<div class="pb-round"><div class="pb-title">' + roundName(r, total) + '</div>' + rd.map(function (m, i) {
        return '<div class="pb-match' + (m.me ? ' me' : '') + (m.playing ? ' live' : '') + '">' + side(m, 0) + side(m, 1) +
          (m.playing ? '<div class="pb-tag">' + (m.stuck && st.mine ? 'Stuck? Give it to: <button class="small link" data-pt="award" data-slot="' + i + '" data-side="0" type="button">' + esc(m.a) + '</button> <button class="small link" data-pt="award" data-slot="' + i + '" data-side="1" type="button">' + esc(m.b) + '</button>' : 'live') + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('') + (st.state !== 'over' ? futureRounds(st.rounds.length, total) : '') + '</div>';
    html += '<div class="fr-note">' + note + '</div>';
    if (st.state === 'over') html += '<button class="small fr-close" data-pt="leave" type="button">Done</button>';
    html += '<button class="small fr-close" data-pt="close" type="button">Hide</button>';
    box.innerHTML = html;
  }
  function side(m, s) {
    var name = s === 0 ? m.a : m.b, sc = m.s ? m.s[s] : null, won = m.w === s, lostIt = m.w !== null && m.w !== s;
    if (!name) return '<div class="pb-side bye">bye</div>';
    return '<div class="pb-side' + (won ? ' won' : '') + (lostIt ? ' lost' : '') + '"><span class="pb-name">' + esc(name) + '</span><span class="pb-pts">' + (sc == null ? '' : sc) + '</span></div>';
  }
  function futureRounds(from, total) {
    var html = '';
    for (var r = from; r < total; r++) {
      var n = Math.pow(2, total - r - 1), boxes = '';
      for (var i = 0; i < n; i++) boxes += '<div class="pb-match tbd"><div class="pb-side">…</div><div class="pb-side">…</div></div>';
      html += '<div class="pb-round"><div class="pb-title">' + roundName(r, total) + '</div>' + boxes + '</div>';
    }
    return html;
  }

  function open(what) {
    note = '';
    if (!Cloud.user()) { if (window.Chip) Chip.bad(); return; }
    if (window.MinedStats) MinedStats.track('party_open');
    modal.classList.remove('hidden');
    if (what === 'join' && !(pid && st && st.state !== 'over')) { view = 'join'; draw(); return; }
    view = 'party';
    if (!pid) { view = 'join'; draw(); return; }
    draw(); loadState();
  }
  function close() { modal.classList.add('hidden'); }
  function enter(id) { pid = id; st = null; view = 'party'; note = ''; modal.classList.remove('hidden'); draw(); loadState().then(schedule); }

  function host(mode, kind, team) {   // from the host form (js/cups.js)
    return Cloud.social('mined_party_host', { p_mode: mode, p_kind: kind || 'solo', p_team: team || null }).then(function (r) {
      if (r.error || !r.data) return { error: r.error || 'Couldn\'t open the lobby' };
      enter(r.data.id);
      return { ok: true };
    });
  }
  function join(c, id) {
    note = 'Joining...'; draw();
    Cloud.social('mined_party_join', { p_code: c || null, p_party: id || null }).then(function (r) {
      if (r.error || !r.data) { note = '<span class="bad">' + esc(r.error || 'Couldn\'t join') + '</span>'; if (window.Chip) Chip.bad(); view = 'join'; modal.classList.remove('hidden'); return draw(); }
      if (window.Chip) Chip.good();
      enter(r.data.id);
    });
  }
  function play() {
    var y = st && st.you; if (!y) return;
    started[y.match] = true; close();
    if (!window.MinedGame || !MinedGame.startFriend) return location.reload();
    MinedGame.startFriend({ name: y.rival.name, mode: y.mode, party: pid, incoming: Object.assign({ patient: true }, y) });
  }
  function act(fn, args, after) {
    return Cloud.social(fn, args).then(function (r) {
      note = r.error ? '<span class="bad">' + esc(r.error) + '</span>' : (after || '');
      if (r.error && window.Chip) Chip.bad();
      return loadState();
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pt]');
    if (!b) return;
    var a = b.getAttribute('data-pt'), id = b.getAttribute('data-id'), name = b.getAttribute('data-name');
    blip();
    if (a === 'open') open();
    else if (a === 'close') close();
    else if (a === 'accept') join(null, id);
    else if (a === 'nothanks') { dismissed[id] = true; drawStrip(); }
    else if (a === 'play') play();
    else if (a === 'start') { b.disabled = true; act('mined_party_start', { p_party: pid }); }
    else if (a === 'kick') act('mined_party_leave', { p_party: pid, p_name: name });
    else if (a === 'shuffle') { picked = null; act('mined_party_teams', { p_party: pid }); }
    else if (a === 'pick') {
      if (!picked || picked === name) { picked = picked === name ? null : name; return draw(); }
      var other = picked; picked = null;
      act('mined_party_teams', { p_party: pid, p_a: other, p_b: name });
    }
    else if (a === 'invite') { b.disabled = true; act('mined_party_invite', { p_party: pid, p_name: name }, 'Invited ' + esc(name) + '!'); }
    else if (a === 'award') act('mined_party_award', { p_party: pid, p_slot: +b.getAttribute('data-slot'), p_side: +b.getAttribute('data-side') });
    else if (a === 'leave') {
      var was = pid;
      Cloud.social('mined_party_leave', { p_party: was }).then(function () { if (pid === was) { pid = null; st = null; } close(); loadMine(); });
    }
  });
  box.addEventListener('submit', function (e) {
    e.preventDefault();
    code = ($('#party-code').value || '').trim().toUpperCase();
    if (code.length === 4) join(code);
  });
  box.addEventListener('input', function (e) { if (e.target.id === 'party-code') { code = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); e.target.value = code; } });
  box.addEventListener('keydown', function (e) { e.stopPropagation(); });   // typing a code isn't the menu's Enter-to-play
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
  document.addEventListener('mined:party', function (e) { open(e.detail); });
  // The profile also changes after every match (ores, rating): only a different miner
  // signing in (or out) forgets the party, so a finished bracket still shows its champion.
  var who = Cloud.user() && Cloud.user().id;
  document.addEventListener('mined:profile', function () {
    var now = Cloud.user() && Cloud.user().id;
    if (now !== who) { who = now; pid = null; st = null; }
    (pid ? loadState() : loadMine().then(function () { if (pid) loadState(); }));
  });
  document.addEventListener('mined:screen', function (e) { if (e.detail === 'menu') { (pid ? loadState() : loadMine()); } });
  window.MinedParty = { host: host };
  loadMine().then(function () { if (pid) loadState(); schedule(); });
})();
