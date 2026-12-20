/*
  MINED - accounts and cloud saves (Supabase).

  Without signing in you play as a guest, and your progress is saved on this
  device only, as before. Sign in with your email (we send you a link, no
  password) and your ores, items, title and rank are saved to your account,
  so they follow you to any computer or phone.

  The server keeps the books (supabase/referee.sql): your ores, items and rank
  can only be changed by its functions, which check every purchase, smelt and
  match payout. The game shows the result straight away, then takes the
  server's word for it. You can change your name and what you're wearing.

  A brand-new account may bring what you earned as a guest on this device, up
  to about 3 matches' worth (so a faked guest save can't buy an account a
  fortune). Signing out leaves this device as a fresh guest.

  The key below is the public one: it's meant to sit in website code.
*/
(function () {
  var URL = 'https://hvqaqavqedzlbpyzdenb.supabase.co';
  var KEY = 'sb_publishable_gX572LIxtxmxJiJic5C1kw_kdSAyyv3';
  // Google sign-in (public ID, meant for website code). Google's own button signs you in on this page,
  // so Google's screen says "minedgame.ca", not the database's address.
  var GOOGLE_ID = '54103110528-ecmgnbras26efml0boehovbc9u2pvk4s.apps.googleusercontent.com';
  var Cos = window.Cosmetics, Chip = window.Sfx || { blip: function () {}, good: function () {}, bad: function () {} };
  function $(s) { return document.querySelector(s); }
  var bar = $('#account');
  if (!Cos || !bar) return;

  var sb = null;
  try { sb = window.supabase && window.supabase.createClient(URL, KEY); } catch (e) { sb = null; }

  var user = null, name = '', status = 'guest', busy = false;

  // ---- The account bar on the menu ----
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var STATUS = { saving: 'Saving…', saved: 'Saved to your account', offline: 'Can\'t reach the server right now: what you earn may not be saved', error: 'Couldn\'t reach the server' };
  function render() {
    if (!sb) { bar.innerHTML = '<span class="acct-note">Playing as guest · cloud saves unavailable right now</span>'; return; }
    if (!user) {
      bar.innerHTML = '<span class="acct-note">Playing as guest · progress saved on this device only</span>' +
        '<button class="small" id="acct-signin">Sign in to save</button>';
    } else {
      // One profile button with your name; it opens a small menu (keyboard: arrows, Esc).
      var wasOpen = menuOpen(), focusIn = bar.contains(document.activeElement) && document.activeElement.id;
      bar.innerHTML = '<div class="profile">' +
          '<button class="chip profile-btn" id="acct-menu-btn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="acct-menu">' +
            '<span class="acct-name">' + esc(name || 'Miner') + '</span><span class="fr-badge hidden"></span><i class="caret" aria-hidden="true"></i></button>' +
          '<div class="profile-menu" id="acct-menu" role="menu" aria-labelledby="acct-menu-btn" hidden>' +
            '<button role="menuitem" type="button" tabindex="-1" id="acct-friends">Friends<span class="fr-badge hidden"></span></button>' +
            '<button role="menuitem" type="button" tabindex="-1" id="acct-rename">Change name</button>' +
            '<button role="menuitem" type="button" tabindex="-1" id="acct-signout">Sign out</button>' +
          '</div></div>' +
        '<span class="acct-note ' + status + '">' + (STATUS[status] || '') + '</span>';
      if (wasOpen) setMenu(true);
      if (focusIn && document.getElementById(focusIn)) document.getElementById(focusIn).focus();
    }
    var n1 = $('#name1');
    if (n1) {
      n1.readOnly = !!user;
      n1.title = user ? 'Your account name. Change it with "Change name" above.' : '';
      if (user && name) n1.value = name;
    }
  }
  // ---- The profile menu ----
  function menuEl() { return $('#acct-menu'); }
  function menuOpen() { var m = menuEl(); return !!m && !m.hidden; }
  function menuItems() { var m = menuEl(); return m ? Array.prototype.slice.call(m.querySelectorAll('[role="menuitem"]')) : []; }
  function setMenu(open, focus) {
    var m = menuEl(), btn = $('#acct-menu-btn'); if (!m || !btn) return;
    m.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open && focus === 'first') menuItems()[0].focus();
    if (open && focus === 'last') menuItems().slice(-1)[0].focus();
    if (!open && focus === 'button') btn.focus();
  }
  bar.addEventListener('keydown', function (e) {
    var m = menuEl(); if (!m) return;
    var onBtn = e.target.id === 'acct-menu-btn', items = menuItems(), i = items.indexOf(e.target);
    if (onBtn && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { setMenu(true, e.key === 'ArrowDown' ? 'first' : 'last'); }
    else if (i >= 0 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    else if (i >= 0 && (e.key === 'Home' || e.key === 'End')) items[e.key === 'Home' ? 0 : items.length - 1].focus();
    else if (e.key === 'Escape' && menuOpen()) setMenu(false, 'button');
    else if (e.key === 'Tab' && i >= 0) { setMenu(false); return; }   // let Tab move on, closing the menu
    else return;
    e.preventDefault(); e.stopPropagation();   // (keeps the home screen's arrow keys out of the menu)
  });
  document.addEventListener('pointerdown', function (e) { if (menuOpen() && !e.target.closest('.profile')) setMenu(false); });
  bar.addEventListener('focusout', function (e) { if (menuOpen() && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.profile'))) setTimeout(function () { if (!bar.contains(document.activeElement)) setMenu(false); }, 0); });

  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    Chip.blip();
    if (b.id === 'acct-menu-btn') { setMenu(!menuOpen(), e.detail === 0 ? 'first' : null); return; }   // opened by keyboard: focus the first item
    if (b.getAttribute('role') === 'menuitem') setMenu(false, 'button');
    if (b.id === 'acct-signin') openModal('signin');
    else if (b.id === 'acct-rename') openModal('name');
    else if (b.id === 'acct-signout') signOut();
    else if (b.id === 'acct-friends') document.dispatchEvent(new CustomEvent('mined:friends'));
  });

  // ---- Pop-up boxes: sign in, pick a name ----
  var modal = $('#acct-modal');
  function openModal(kind) {
    var body = modal.querySelector('.acct-body');
    if (kind === 'signin') {
      body.innerHTML = '<h3>Save your progress</h3>' +
        '<div id="gsi-btn" class="gsi-btn"></div>' +
        '<button class="google-btn hidden" id="acct-google"><svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span>Continue with Google</span></button>' +
        '<div class="or"><span>or use your email</span></div>' +
        '<p>Enter your email and we\'ll send you a sign-in link. No password needed.</p>' +
        '<input id="acct-email" class="field" type="email" autocomplete="email" placeholder="you@example.com">' +
        '<div class="acct-msg"></div>' +
        '<div class="row"><button class="big" id="acct-send">Send link</button><button class="big alt" id="acct-close">Not now</button></div>' +
        '<p class="hint">Your email is only used to sign you in. <a href="privacy.html" target="_blank">Privacy</a></p>';
      if (pendingError) { msg(pendingError, true); pendingError = ''; }
      renderGoogle();
      setTimeout(function () { $('#acct-email').focus(); }, 30);
    } else {
      body.innerHTML = '<h3>' + (name ? 'Change your name' : 'Pick a miner name') + '</h3>' +
        '<p>This is what rivals see in matches. 2 to 14 letters, numbers, spaces, _ or -.</p>' +
        '<input id="acct-newname" class="field" maxlength="14" value="' + esc(name || ($('#name1') && $('#name1').value !== 'Player 1' ? $('#name1').value : '')) + '">' +
        '<div class="acct-msg"></div>' +
        '<div class="row"><button class="big" id="acct-savename">Save</button>' + (name ? '<button class="big alt" id="acct-close">Cancel</button>' : '') + '</div>';
      setTimeout(function () { var f = $('#acct-newname'); f.focus(); f.select(); }, 30);
    }
    modal.dataset.kind = kind;
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }
  function msg(t, bad) { var m = modal.querySelector('.acct-msg'); m.textContent = t; m.classList.toggle('bad', !!bad); }
  modal.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || busy) return;
    if (b.id === 'acct-close') { Chip.blip(); closeModal(); }
    else if (b.id === 'acct-send') sendLink();
    else if (b.id === 'acct-google') googleRedirect();
    else if (b.id === 'acct-savename') saveName();
  });
  modal.addEventListener('keydown', function (e) {
    e.stopPropagation();   // keep Enter from starting a match behind the box
    if (e.key === 'Enter') { if (modal.dataset.kind === 'signin') sendLink(); else saveName(); }
    if (e.key === 'Escape' && (modal.dataset.kind === 'signin' || name)) closeModal();
  });

  function sendLink() {
    var email = $('#acct-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { Chip.bad(); msg('That doesn\'t look like an email address.', true); return; }
    busy = true; msg('Sending…');
    sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.href.split('#')[0] } }).then(function (r) {
      busy = false;
      if (r.error) {
        Chip.bad();
        var m = r.error.message || '';
        // Two different limits: one per person (a minute between links), one for the whole game (emails per hour).
        msg(/seconds/i.test(m) ? 'You just asked for a link. Wait a minute, then try again.' :
          /rate limit/i.test(m) ? 'Lots of miners are signing in right now. Please try again a bit later.' : m, true);
        return;
      }
      Chip.good();
      modal.querySelector('.acct-body').innerHTML = '<h3>Check your inbox</h3>' +
        '<p>We sent a sign-in link to <b>' + esc(email) + '</b>. Open it on this device and you\'re in.</p>' +
        '<p class="hint">Nothing there? Check spam, or try again in a minute.</p>' +
        '<div class="row"><button class="big alt" id="acct-close">OK</button></div>';
    });
  }

  // Google: off to Google's account picker, then back here signed in (Supabase handles the handshake).
  function googleRedirect() {   // backup: the redirect way, if Google's button can't load
    busy = true; msg('Opening Google…');
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0] } }).then(function (r) {
      if (r.error) { busy = false; Chip.bad(); msg('Google sign-in isn\'t available right now. Use your email instead.', true); }
    });
  }
  // Google's own button: load Google's script once, then draw the button in the sign-in box.
  // A fresh "nonce" each time ties Google's answer to this one sign-in, so it can't be replayed.
  var gsi = null, gsiNonce = '';
  function loadGsi() {
    if (!gsi) gsi = new Promise(function (ok, fail) {
      var sc = document.createElement('script');
      sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
      var ready = function () { return window.google && window.google.accounts && window.google.accounts.id; };
      window.onGoogleLibraryLoad = function () { ok(); };          // Google calls this once it's set up
      sc.onload = function () {                                    // (and in case it already was)
        var tries = 0, iv = setInterval(function () {
          if (ready()) { clearInterval(iv); ok(); } else if (++tries > 30) { clearInterval(iv); fail('no google.accounts'); }
        }, 100);
      };
      sc.onerror = function () { fail('script blocked'); };
      document.head.appendChild(sc);
      setTimeout(function () { fail('timed out'); }, 6000);
    });
    return gsi;
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function renderGoogle() {
    var box = $('#gsi-btn'), fallback = $('#acct-google');
    if (!box) return;
    var showFallback = function () { box.classList.add('hidden'); fallback.classList.remove('hidden'); };
    if (!window.crypto || !crypto.subtle) { showFallback(); return; }
    var raw = hex(crypto.getRandomValues(new Uint8Array(32)));
    Promise.all([loadGsi(), crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))]).then(function (res) {
      gsiNonce = raw;
      window.google.accounts.id.initialize({ client_id: GOOGLE_ID, callback: onGoogle, nonce: hex(res[1]),
        auto_select: false, cancel_on_tap_outside: true, itp_support: true });
      window.google.accounts.id.renderButton(box, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with',
        shape: 'rectangular', logo_alignment: 'center', width: Math.min(400, box.clientWidth || 320) });
    }).catch(function (e) { if (window.console) console.warn('Google button unavailable:', e); showFallback(); });
  }
  function onGoogle(resp) {
    if (!resp || !resp.credential) return;
    busy = true; msg('Signing you in…');
    sb.auth.signInWithIdToken({ provider: 'google', token: resp.credential, nonce: gsiNonce }).then(function (r) {
      busy = false;
      if (r.error) { Chip.bad(); msg('Google sign-in didn\'t work. Try again, or use your email.', true); renderGoogle(); return; }
      Chip.good(); closeModal();     // signed in: the account bar updates by itself
    });
  }

  // Came back from a sign-in that didn't work (an expired link, or you cancelled at Google)?
  var pendingError = '';
  (function () {
    var q = new URLSearchParams(location.hash.slice(1) + '&' + location.search.slice(1));
    var err = q.get('error_description') || q.get('error');
    if (!err) return;
    pendingError = /expired|invalid/i.test(err) ? 'That sign-in link has expired or was already used. Ask for a new one.' :
      /access_denied|cancel|denied/i.test(err + ' ' + (q.get('error') || '')) ? 'Sign-in was cancelled. Try again whenever you like.' : 'Sign-in didn\'t work: ' + err.replace(/\+/g, ' ');
    history.replaceState(null, '', location.pathname);
    setTimeout(function () { if (sb && !user) openModal('signin'); }, 300);
  })();

  // Names: short, plain, and nothing rude.
  var RUDE = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fag', 'retard', 'whore', 'slut', 'rape', 'nazi', 'hitler', 'penis', 'vagina', 'cock', 'dick', 'pussy', 'porn', 'sex', 'kys'];
  function nameProblem(n) {
    if (!/^[A-Za-z0-9 _-]{2,14}$/.test(n)) return 'Use 2 to 14 letters, numbers, spaces, _ or -.';
    var flat = n.toLowerCase().replace(/[^a-z]/g, '').replace(/0/g, 'o');
    var leet = n.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/[^a-z]/g, '');
    for (var i = 0; i < RUDE.length; i++) if (flat.indexOf(RUDE[i]) >= 0 || leet.indexOf(RUDE[i]) >= 0) return 'Please pick a different name.';
    if (/^player ?\d*$/i.test(n)) return 'Pick something of your own!';
    return '';
  }
  function saveName() {
    var n = $('#acct-newname').value.trim().replace(/\s+/g, ' ');
    var bad = nameProblem(n);
    if (bad) { Chip.bad(); msg(bad, true); return; }
    busy = true; msg('Saving…');
    sb.from('profiles').update({ name: n }).eq('id', user.id).then(function (r) {
      busy = false;
      if (r.error) {
        Chip.bad();
        msg(r.error.code === '23505' ? 'That name is taken. Try another.' : 'Couldn\'t save the name. Try again.', true);
        return;
      }
      name = n; Chip.good(); closeModal(); render();
    });
  }

  // ---- Keeping your progress in step with your account ----
  // What you're wearing is yours to save: it goes up a moment after you change it.
  var timer = 0, lastEquip = '';
  function push() {
    if (!user) return;
    var eq = JSON.stringify(Cos.profile.equip);
    if (eq === lastEquip) return;
    clearTimeout(timer);
    status = 'saving'; render();
    timer = setTimeout(function () {
      var sent = JSON.stringify(Cos.profile.equip);
      sb.from('profiles').update({ data: { equip: Cos.profile.equip, savedAt: Date.now() }, updated_at: new Date().toISOString() }).eq('id', user.id).then(function (r) {
        if (!r.error) lastEquip = sent;
        status = r.error ? 'offline' : 'saved'; render();
      });
    }, 1200);
  }
  Cos.onSave(function () { if (user) push(); });
  window.addEventListener('online', function () { if (user && status === 'offline') { push(); refresh(); } });

  // Everything else goes through the server, one request at a time, and its answer wins.
  var queue = Promise.resolve();
  function call(fn, args) {
    var u = user;
    var job = queue.then(function () {
      if (!user || user !== u) return null;
      status = 'saving'; render();
      return sb.rpc(fn, args || {}).then(function (r) {
        if (user !== u) return null;
        if (r.error) {
          if (window.console) console.warn('MINED server:', fn, r.error.message);
          status = 'offline'; render();
          refresh();                         // put back the server's numbers
          return null;
        }
        apply(r.data);
        status = 'saved'; render();
        return r.data;
      });
    });
    queue = job.catch(function () { return null; });
    return job;
  }
  function apply(d) {
    if (!d || !d.ores) return;
    Cos.sync(d);
    document.dispatchEvent(new CustomEvent('mined:profile'));
  }
  function refresh() {
    if (!user) return;
    sb.rpc('mined_join', { guest: null }).then(function (r) { if (!r.error) apply(r.data); });
  }

  // The shop and the smelter: do it here at once, then ask the server.
  var buyHere = Cos.buy, smeltHere = Cos.smelt;
  Cos.buy = function (it) { var ok = buyHere(it); if (ok && user) call('mined_buy', { p_cat: it.cat, p_id: it.id }); return ok; };
  Cos.smelt = function (t) { var ok = smeltHere(t); if (ok && user) call('mined_smelt', { p_tier: t }); return ok; };

  // Matches: the server hands out a ticket at the start (and picks your rival's
  // rating), and pays the ticket once at the end.
  function startMatch(mode, prompts, local) {
    if (!user) return null;
    return call('mined_start_match', { p_mode: mode, p_prompts: prompts, p_local: !!local });
  }
  function finishMatch(ticket, info) {
    if (!ticket) return;
    ticket.then(function (t) {
      if (!t || !t.ticket) return;
      call('mined_finish_match', { p_ticket: t.ticket, p_result: info.result, p_margin: Math.round(info.margin || 0),
        p_answers: info.answers, p_daily: info.daily || null });
    });
  }

  // ---- Live 1v1: find a real rival (supabase/live.sql) ----
  // On for every signed-in player. Opening the game once with ?live=0 switches it off
  // in that browser (always an AI miner), and ?live=1 switches it back on.
  (function () {
    var m = /[?&]live=([01])/.exec(location.search);
    if (!m) return;
    try { if (m[1] === '0') localStorage.setItem('mined.live', '0'); else localStorage.removeItem('mined.live'); } catch (e) { /* ignore */ }
    history.replaceState(null, '', location.pathname + location.hash);
  })();
  function liveOn() { try { return !!user && localStorage.getItem('mined.live') !== '0'; } catch (e) { return !!user; } }

  // Look for someone waiting for the same kind of match, for up to `secs` seconds.
  // Then both games meet on a live channel and wait to see each other. Resolves
  // with { match, seat, rival: {name, rating}, channel }, or null: play an AI miner.
  // onTick(secondsLeft) shows the countdown (return false if the player has left); cancel() stops early.
  function findRival(mode, secs, onTick) {
    var done = false, stop = false, gone = false, finish, t0 = Date.now(), u = user;
    var result = new Promise(function (ok) { finish = function (v) { if (!done) { done = true; ok(v); } }; });
    function poll() {
      if (done) return;
      if (user !== u) return finish(null);
      var left = secs - (Date.now() - t0) / 1000;
      if (onTick && onTick(Math.max(0, Math.ceil(left))) === false) gone = stop = true;
      if (stop || left <= 0) {
        // Time's up: leave the list (unless someone paired with us at the last moment).
        sb.rpc('mined_queue_leave').then(function (r) {
          var m = r.data && r.data.match ? r.data : null;
          if (m && gone) sb.rpc('mined_live_cancel', { p_match: m.match });
          if (m && !gone) meet(m); else finish(null);
        }, function () { finish(null); });
        return;
      }
      sb.rpc('mined_queue', { p_mode: mode }).then(function (r) {
        if (r.error) { if (window.console) console.warn('MINED matchmaking:', r.error.message); return finish(null); }
        if (r.data && r.data.match) meet(r.data); else setTimeout(poll, 1000);
      }, function () { finish(null); });
    }
    function meet(m) { if (!done) meetLive(m).then(finish); }
    poll();
    return { result: result, cancel: function () { stop = true; } };
  }
  // Both players join the match's channel; it starts once each can see the other.
  // Resolves with the match (now with its channel), or null if the rival never shows.
  function meetLive(m) {
    return new Promise(function (ok) {
      var ch = sb.channel('live:' + m.match, { config: { presence: { key: 'seat' + m.seat } } });
      // A party bracket match (m.patient) waits longer for the rival to arrive, and is never
      // cancelled here: the bracket keeps it until it's played (or the host hands it on).
      var give = setTimeout(function () {
        sb.removeChannel(ch); if (!m.patient) sb.rpc('mined_live_cancel', { p_match: m.match });
        ok(null);
      }, m.patient ? 45000 : 8000);
      ch.on('presence', { event: 'sync' }, function () {
        // Everyone else in the match is here (one rival, or three players in a 2v2).
        var ps = ch.presenceState(), all = true;
        for (var k = 0; k < (m.players || 2); k++) if (k !== m.seat && !ps['seat' + k]) all = false;
        if (all) { clearTimeout(give); m.channel = ch; ok(m); }
      });
      ch.subscribe(function (st) { if (st === 'SUBSCRIBED') ch.track({ seat: m.seat }); });
    });
  }

  // ---- Friends (supabase/friends.sql). js/friends.js draws the panel. ----
  // Any of the friends functions: resolves with { data } or { error: 'message' }.
  function social(fn, args) {
    if (!sb || !user) return Promise.resolve({ error: 'Sign in to play with friends' });
    return sb.rpc(fn, args || {}).then(function (r) {
      return r.error ? { error: r.error.message || 'Something went wrong' } : { data: r.data };
    }, function () { return { error: 'Can\'t reach the server' }; });
  }
  // You challenged a friend: wait (up to a minute) for them to accept. Same shape as
  // findRival: result resolves with the live match, or null (declined, gone, too slow);
  // onState(state) hears 'tick' each second (return false to give up), then 'declined' /
  // 'expired' / 'gone' if it ends without a match. cancel() gives up too.
  function awaitChallenge(id, onState) {
    var done = false, stop = false, finish, t0 = Date.now(), u = user;
    var result = new Promise(function (ok) { finish = function (v) { if (!done) { done = true; ok(v); } }; });
    function poll() {
      if (done) return;
      if (user !== u) return finish(null);
      if (onState && onState('tick') === false) stop = true;   // the player left: stop waiting
      if (stop || Date.now() - t0 > 65000) { sb.rpc('mined_challenge_cancel', { p_id: id }); if (onState) onState('expired'); return finish(null); }
      sb.rpc('mined_challenge_status', { p_id: id }).then(function (r) {
        var d = r.data || {};
        if (d.match) return meetLive(d).then(finish);
        if (d.state && d.state !== 'waiting') { if (onState) onState(d.state); return finish(null); }
        setTimeout(poll, 1000);
      }, function () { setTimeout(poll, 2000); });
    }
    poll();
    return { result: result, cancel: function () { stop = true; } };
  }
  // You accepted a friend's challenge: { match, seat, rival } from mined_challenge_answer.
  function joinChallenge(m) { return m && m.match ? meetLive(m) : Promise.resolve(null); }

  // The Daily Mineshaft leaderboard (supabase/daily.sql): anyone may look. Resolves with it, or null.
  function board(day) {
    if (!sb) return Promise.resolve(null);
    return sb.rpc('mined_daily_board', { p_day: day == null ? null : day }).then(function (r) { return r.error ? null : r.data; }, function () { return null; });
  }
  function leaveLive(m) { if (m && m.channel) sb.removeChannel(m.channel); }
  // Ask the referee (the "referee" Edge Function). Resolves with its answer, or null if it couldn't be reached.
  // Why the last call failed (shown when the Daily can't start), or ''.
  var refErr = '';
  function referee(body) {
    if (!user) { refErr = 'not signed in'; return Promise.resolve(null); }
    return sb.functions.invoke('referee', { body: body }).then(function (r) {
      if (!r.error) { refErr = ''; return r.data; }
      refErr = r.error.message || String(r.error);
      if (window.console) console.warn('MINED referee:', refErr);
      var res = r.error.context;   // the referee's own answer, when it gave one
      if (!res || typeof res.json !== 'function') return null;
      return res.json().then(function (j) { if (j && j.error) refErr = (res.status ? res.status + ' ' : '') + j.error + (j.detail ? ': ' + j.detail : ''); return null; }, function () { return null; });
    }, function (e) { refErr = (e && e.message) || 'no connection'; return null; });
  }

  function link(u) {
    if (user && user.id === u.id) return;
    user = u; status = 'saving'; render();
    // A guest's progress here may come along into a brand-new account (the server decides how much).
    var guest = !Cos.profile.owner && Cos.hasProgress() ? Cos.snapshot() : null;
    sb.rpc('mined_join', { guest: guest }).then(function (r) {
      if (user !== u) return;
      if (r.error) { status = 'offline'; render(); return; }
      var d = r.data;
      name = d.name || '';
      Cos.adopt({ ores: d.ores, owned: d.owned, daily: d.daily, ranked: d.ranked,
        equip: d.equip && Object.keys(d.equip).length ? d.equip : null }, u.id);
      lastEquip = JSON.stringify(Cos.profile.equip);
      document.dispatchEvent(new CustomEvent('mined:profile'));
      status = 'saved'; render();
      if (!name) openModal('name');
    });
  }

  function signOut() {
    sb.auth.signOut().then(function () {
      user = null; name = ''; status = 'guest'; lastEquip = '';
      Cos.adopt(null, null);                      // this device goes back to a fresh guest
      var n1 = $('#name1'); if (n1) n1.value = 'Player 1';
      document.dispatchEvent(new CustomEvent('mined:profile'));
      render();
    });
  }

  if (sb) sb.auth.onAuthStateChange(function (ev, session) {
    // Supabase calls back inside its own lock: do the work just after.
    setTimeout(function () {
      if (session && session.user) link(session.user);
      else if (user) { user = null; name = ''; status = 'guest'; render(); }
    }, 0);
  });
  render();

  window.MinedCloud = { user: function () { return user; }, name: function () { return name; }, board: board,
    startMatch: startMatch, finishMatch: finishMatch, liveOn: liveOn, findRival: findRival, leaveLive: leaveLive, referee: referee, refErr: function () { return refErr; },
    social: social, awaitChallenge: awaitChallenge, joinChallenge: joinChallenge };
})();
