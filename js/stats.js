/*
  MINED - play statistics: which parts of the game get used (supabase/stats.sql).

  MinedStats.track('shop_open', { ... }) notes that something happened. Events
  go to our database in small batches, with a random visit number that this tab
  forgets when it closes. Never names, emails, accounts or typed answers: the
  request doesn't even carry your sign-in. See privacy.html.

  It only counts on the real site, and the game never waits for it: if it can't
  send, the events are simply lost.
*/
(function () {
  var URL = 'https://hvqaqavqedzlbpyzdenb.supabase.co/rest/v1/rpc/mined_track';
  var KEY = 'sb_publishable_gX572LIxtxmxJiJic5C1kw_kdSAyyv3';   // the public key, as in js/cloud.js
  var on = /^(www\.)?minedgame\.ca$/.test(location.hostname) && !!window.fetch && !!(window.crypto && crypto.getRandomValues);
  var queue = [], timer = null, visit = '', fresh = true;

  function uuid() {
    var b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  }
  // The same number after a reload, so one visit counts once.
  if (on) {
    try { visit = sessionStorage.getItem('mined-visit') || ''; } catch (e) { /* private mode */ }
    if (visit) fresh = false;
    else { visit = uuid(); try { sessionStorage.setItem('mined-visit', visit); } catch (e) { /* this page only, then */ } }
  }

  function flush() {
    clearTimeout(timer); timer = null;
    while (on && queue.length) {
      try {
        fetch(URL, {
          method: 'POST', keepalive: true, credentials: 'omit',   // keepalive: still sent when the tab is closing
          headers: { apikey: KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_visit: visit, p_events: queue.splice(0, 40) })
        }).then(function (r) { if (r.status === 404) on = false; }, function () {});   // not set up on the server: stop asking
      } catch (e) { return; }
    }
  }
  function track(event, props) {
    if (!on) return;
    try {
      var e = { event: event }, k;
      for (k in props || {}) if (props[k] !== null && props[k] !== undefined) e[k] = props[k];
      queue.push(e);
      if (queue.length >= 20) flush(); else if (!timer) timer = setTimeout(flush, 5000);
    } catch (err) { /* never in the game's way */ }
  }

  window.MinedStats = { track: track, flush: flush };
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.addEventListener('pagehide', flush);
  if (fresh) track('open');
})();
