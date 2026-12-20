/*
  MINED - friends (needs an account; the server side is supabase/friends.sql).

  The Friends button (in the account bar, js/cloud.js) opens a panel:
  find miners by name and send requests, answer requests, and see your
  friends, who's online, and a Challenge button for each. A challenge
  uses your menu settings (match length, topic, rules) and is never ranked.

  While the game is open it checks in every few seconds, which keeps you
  "online" for your friends and brings new requests and challenges. A
  challenge pops up at the top of the screen (unless you're mid-match).
*/
(function () {
  'use strict';
  var Cloud = window.MinedCloud;
  if (!Cloud) return;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function blip() { if (window.Chip) Chip.blip(); }
  // Start a friendly match. Just after an update a browser may still have the old game
  // cached (without friendly matches): then load the page fresh.
  function play(f) {
    if (!window.MinedGame || !MinedGame.startFriend) { location.reload(); return; }
    MinedGame.startFriend(f);
  }

  var modal = $('#friends-modal'), box = modal.querySelector('.fr-body'), pop = $('#challenge-pop');
  var state = { friends: [], incoming: [], outgoing: [], challenges: [] };
  var found = [], query = '', note = '', seen = {}, timer = null;

  // ---- Your menu settings, as a match mode: 'normal:12:mixed:dig' ----
  function sel(group, dflt) { var b = document.querySelector('.group[data-group="' + group + '"] .sel'); return b ? b.getAttribute('data-value') : dflt; }
  function myMode() {
    var m = sel('match', 'count-12'), n = m.indexOf('count-') === 0 ? +m.slice(6) : 8;   // the Daily 7 is solo: 8 prompts instead
    return ['normal', n, sel('category', 'mixed'), sel('rules', 'dig')].join(':');
  }
  function modeText(mode) {
    var p = String(mode).split(':');
    return p[1] + ' prompts · ' + (p[2] === 'mixed' ? 'Mixed topics' : esc(p[2])) + ' · ' + (p[3] === 'classic' ? 'Classic' : 'Dig deeper');
  }

  // ---- Checking in ----
  function refresh() {
    if (!Cloud.user()) { state = { friends: [], incoming: [], outgoing: [], challenges: [] }; badge(); hidePop(); return Promise.resolve(); }
    return Cloud.social('mined_social').then(function (r) {
      if (r.error || !r.data) return;
      state = r.data;
      badge();
      if (!modal.classList.contains('hidden')) draw();
      showChallenge();
    });
  }
  function schedule() {
    clearTimeout(timer);
    var open = !modal.classList.contains('hidden');
    timer = setTimeout(function () {
      if (document.hidden && !open) return schedule();   // tab in the background: don't keep checking in
      refresh().then(schedule, schedule);
    }, open ? 3000 : 8000);
  }

  function badge() {
    // On Friends in the profile menu, and on the profile button so you see it with the menu shut.
    var n = state.incoming.length + state.challenges.length;
    document.querySelectorAll('#account .fr-badge').forEach(function (b) { b.textContent = n; b.classList.toggle('hidden', !n); });
  }

  // ---- The panel ----
  function open() {
    if (!Cloud.user()) return;
    if (window.MinedStats) MinedStats.track('friends_open');
    note = ''; modal.classList.remove('hidden');
    draw(); refresh(); schedule();
    var i = box.querySelector('.fr-search'); if (i) i.focus();
  }
  function close() { modal.classList.add('hidden'); schedule(); }

  function row(name, extra, buttons) {
    return '<div class="fr-row">' + extra + '<span class="fr-name">' + esc(name) + '</span><span class="fr-btns">' + buttons + '</span></div>';
  }
  function btn(act, name, label, cls) {
    return '<button class="small ' + (cls || '') + '" data-act="' + act + '" data-name="' + esc(name) + '">' + label + '</button>';
  }
  function draw() {
    var h = '<h3>Friends</h3>';
    h += '<div class="fr-find"><input class="field fr-search" maxlength="14" placeholder="Find a miner by name..." value="' + esc(query) + '" spellcheck="false"></div>';
    if (query.length >= 2) {
      h += '<div class="fr-list">' + (found.length ? found.map(function (f) {
        var b = f.status === 'friend' ? '<span class="fr-tag">Friends</span>' : f.status === 'sent' ? '<span class="fr-tag">Request sent</span>'
          : f.status === 'received' ? btn('accept', f.name, 'Accept') : btn('add', f.name, 'Add friend');
        return row(f.name, '', b);
      }).join('') : '<div class="fr-empty">No miner by that name yet.</div>') + '</div>';
    }
    if (note) h += '<div class="fr-note">' + note + '</div>';
    if (state.incoming.length) {
      h += '<div class="fr-sec">Friend requests</div><div class="fr-list">' + state.incoming.map(function (n) {
        return row(n, '', btn('accept', n, 'Accept') + btn('decline', n, 'Decline', 'link'));
      }).join('') + '</div>';
    }
    var on = state.friends.filter(function (f) { return f.online; }).length;
    h += '<div class="fr-sec">Your friends' + (state.friends.length ? ' · ' + on + ' online' : '') + '</div>';
    h += '<div class="fr-list">' + (state.friends.length ? state.friends.map(function (f) {
      return row(f.name, '<i class="fr-dot' + (f.online ? ' on' : '') + '" title="' + (f.online ? 'Online' : 'Offline') + '"></i>',
        btn('challenge', f.name, 'Challenge', f.online ? '' : 'dim') + btn('remove', f.name, '×', 'link fr-x'));
    }).join('') : '<div class="fr-empty">No friends yet. Find someone by their miner name above.</div>') + '</div>';
    if (state.outgoing.length) {
      h += '<div class="fr-sec">Waiting for an answer</div><div class="fr-list">' + state.outgoing.map(function (n) {
        return row(n, '', btn('remove', n, 'Cancel', 'link'));
      }).join('') + '</div>';
    }
    h += '<div class="fr-foot">Challenges use your menu settings: ' + modeText(myMode()) + '. Friendly matches are never ranked.</div>';
    h += '<button class="small fr-close">Close</button>';
    var had = document.activeElement && document.activeElement.classList.contains('fr-search'), pos = had ? document.activeElement.selectionStart : 0;
    box.innerHTML = h;
    if (had) { var i = box.querySelector('.fr-search'); i.focus(); i.setSelectionRange(pos, pos); }
  }

  var searchT = null;
  function search() {
    var q = query;
    if (q.length < 2) { found = []; return draw(); }
    Cloud.social('mined_find_players', { p_q: q }).then(function (r) {
      if (q !== query) return;
      found = r.data || []; draw();
    });
  }

  function act(a, name) {
    var done = function (r, ok) {
      note = r.error ? '<span class="bad">' + esc(r.error) + '</span>' : (ok || '');
      return refresh().then(function () { if (query.length >= 2) search(); else draw(); });
    };
    if (a === 'add') return Cloud.social('mined_friend_request', { p_name: name }).then(function (r) {
      return done(r, r.data && r.data.status === 'friend' ? 'You and ' + esc(name) + ' are now friends!' : 'Request sent to ' + esc(name) + '.');
    });
    if (a === 'accept') return Cloud.social('mined_friend_answer', { p_name: name, p_accept: true }).then(function (r) { return done(r, 'You and ' + esc(name) + ' are now friends!'); });
    if (a === 'decline') return Cloud.social('mined_friend_answer', { p_name: name, p_accept: false }).then(function (r) { return done(r); });
    if (a === 'remove') {
      var isFriend = state.friends.some(function (f) { return f.name === name; });
      if (isFriend && !confirm('Remove ' + name + ' from your friends?')) return;
      return Cloud.social('mined_friend_remove', { p_name: name }).then(function (r) { return done(r); });
    }
    if (a === 'challenge') {
      var mode = myMode();
      return Cloud.social('mined_challenge', { p_name: name, p_mode: mode }).then(function (r) {
        if (r.error || !r.data) return done(r);
        close();
        play({ name: name, mode: mode, id: r.data.id });
      });
    }
  }

  box.addEventListener('click', function (e) {
    if (e.target.closest('.fr-close')) { blip(); return close(); }
    var b = e.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    blip(); b.disabled = true;
    act(b.getAttribute('data-act'), b.getAttribute('data-name'));
  });
  box.addEventListener('input', function (e) {
    if (!e.target.classList.contains('fr-search')) return;
    query = e.target.value.trim(); note = '';
    clearTimeout(searchT); searchT = setTimeout(search, 250);
  });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.classList.contains('fr-search') && query.length >= 2) {
      e.preventDefault();
      var exact = found.filter(function (f) { return f.name.toLowerCase() === query.toLowerCase() && !f.status; })[0];
      if (exact) act('add', exact.name);
    }
    e.stopPropagation();   // typing here never starts a match
  });
  modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.classList.contains('hidden')) close(); });
  document.addEventListener('mined:friends', open);

  // ---- A friend challenges you ----
  function hidePop() { pop.classList.add('hidden'); pop.innerHTML = ''; pop.removeAttribute('data-id'); }
  function showChallenge() {
    var busy = window.MinedGame && MinedGame.busy();
    var c = state.challenges.filter(function (x) { return !seen[x.id]; })[0];
    if (!c || busy) { if (!c || busy && pop.getAttribute('data-id')) hidePop(); return; }
    if (pop.getAttribute('data-id') === c.id) return;
    pop.setAttribute('data-id', c.id);
    pop.innerHTML = '<div class="cp-title">⛏ <b>' + esc(c.from) + '</b> challenges you!</div>' +
      '<div class="cp-sub">' + modeText(c.mode) + ' · friendly</div>' +
      '<div class="cp-btns"><button class="small" data-cp="yes">Accept</button><button class="small link" data-cp="no">Decline</button></div>';
    pop.classList.remove('hidden');
    if (window.Chip) Chip.good();
  }
  pop.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-cp]'), id = pop.getAttribute('data-id');
    if (!b || !id) return;
    var c = state.challenges.filter(function (x) { return x.id === id; })[0];
    seen[id] = true; hidePop(); blip();
    var yes = b.getAttribute('data-cp') === 'yes';
    Cloud.social('mined_challenge_answer', { p_id: id, p_accept: yes }).then(function (r) {
      if (!yes || !c) return;
      if (r.data && r.data.match) {
        close();
        play({ name: c.from, mode: c.mode, incoming: r.data });
      } else if (window.Chip) Chip.bad();   // too late: it expired or they gave up
    });
  });

  // A rematch after a friendly match (js/game.js). If your friend already asked for one,
  // accept theirs; otherwise challenge them. Resolves { friend } to start, or { error }.
  window.MinedFriends = {
    // Your friends, [{ name, online }] (for inviting them to a tournament: js/cups.js).
    list: function () { return state.friends.slice(); },
    rematch: function (name, mode) {
      return refresh().then(function () {
        var c = state.challenges.filter(function (x) { return x.from === name; })[0];
        if (c) {
          seen[c.id] = true; hidePop();
          return Cloud.social('mined_challenge_answer', { p_id: c.id, p_accept: true }).then(function (r) {
            return r.data && r.data.match ? { friend: { name: name, mode: c.mode, incoming: r.data } } : { error: 'That rematch ran out. Try again!' };
          });
        }
        return Cloud.social('mined_challenge', { p_name: name, p_mode: mode }).then(function (r) {
          return r.error || !r.data ? { error: r.error || 'Couldn\'t send the rematch' } : { friend: { name: name, mode: mode, id: r.data.id } };
        });
      });
    }
  };

  document.addEventListener('mined:profile', function () { seen = {}; refresh(); });
  refresh(); schedule();
})();
