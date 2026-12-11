// The rules of a live 1v1 match, as the referee keeps them.
//
// The state is plain JSON, kept in live_matches.ref. Every change goes through
// act(), which returns the new state and what to tell the player who acted.
// Time is the server's clock in milliseconds. Plain JavaScript, so the referee
// (Deno) and the tests (Node) both use it.
//
// A round: both players get the same prompt at the same moment, with the same
// clock. Each digs answers, each rarer than the last (the same rarity again
// changes nothing; a repeat of your own answer, or a less rare one, caves in
// your tunnel), then cashes out what they've banked. Both players may give the
// same answer. Out of time with ore still in the tunnel: it's buried. The round
// ends when both are done, or the clock runs out; after the reveal, the next
// round starts for both at once: as soon as both games say their reveal is
// over (op "ready"), or after BREAK_MS at the most.
//
// The Daily Mineshaft (mode 'daily') uses the same rules with one seat: the
// day's 7 prompts (dailyPrompts, the same for everyone) against the clock.

export const ROUND_MS = 30000;   // the clock (js/theme.js round.seconds)
export const GRACE_MS = 1500;    // a little slack for the trip to the server
export const FIRST_MS = 4500;    // matchmaking to the first prompt: the 3-2-1 countdown
export const BREAK_MS = 9000;    // the longest break between rounds (if a game never says it's ready)
export const READY_MS = 800;     // both games are ready: the next prompt this long after
export const POINTS = [10, 30, 50, 75, 100];

function shuffle(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// What kind of match: 'ranked' (7 prompts, all topics, dig deeper), or a casual
// 'normal:<prompts>:<topic>:<dig|classic>' (the settings both players chose).
export function parseMode(mode) {
  if (mode === 'ranked' || mode === 'daily') return { count: 7, topic: 'mixed', rules: 'dig' };
  const m = /^normal:(7|8|12|20):(.+):(dig|classic)$/.exec(mode || '');
  if (!m) return null;
  return { count: +m[1], topic: m[2], rules: m[3] };
}

function seat() { return { dig: [], banked: -1, done: false, result: null, score: 0 }; }

// A new match: pick the prompts (the same for both players), first round soon.
// A daily run passes its prompts (picked) and has one seat.
export function start(mode, prompts, now, rnd = Math.random, picked = null) {
  const m = parseMode(mode);
  if (!m) throw new Error('Unknown mode');
  if (!picked) {
    let pool = prompts.filter(p => m.topic === 'mixed' || p.cat === m.topic);
    if (pool.length < m.count) pool = prompts;
    picked = shuffle(pool, rnd).slice(0, m.count).map(p => p.q);
  }
  const at = now + FIRST_MS, n = mode === 'daily' ? 1 : 2;
  return {
    v: 1, mode, rules: m.rules, prompts: picked, phase: 'round', round: 0,
    startAt: at, endAt: at + ROUND_MS, nextAt: null,
    seats: Array.from({ length: n }, seat), scores: Array(n).fill(0), history: [], winner: null,
  };
}

// ---- The Daily Mineshaft ----
// Today's number (days since 1970) in Eastern time: a new day at midnight in
// Toronto, the same as the game (js/weather.js).
export function easternDay(now = Date.now()) {
  const o = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', year: 'numeric', month: 'numeric', day: 'numeric' })
    .formatToParts(new Date(now)).forEach(p => { o[p.type] = +p.value; });
  return Math.round(Date.UTC(o.year, o.month - 1, o.day) / 864e5);
}
// The game's hash (js/game.js), so both pick the same prompts.
function hash(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
// The day's 7 prompts: exactly dailyDeck() in js/game.js. Days walk through a
// fixed shuffled order of all prompts, so every prompt comes up once before any repeats.
export function dailyPrompts(day, prompts) {
  const all = prompts.slice().sort((a, b) => (a.q < b.q ? -1 : 1)), n = all.length, orders = {};
  const order = c => {
    if (!orders[c]) {
      const a = all.slice();
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(hash(c, i, 777) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      orders[c] = a;
    }
    return orders[c];
  };
  const out = [];
  for (let i = 0; i < 7; i++) { const k = day * 7 + i; out.push(order(Math.floor(k / n))[k % n].q); }
  return out;
}

// The part of the state a player may see. While a round is on, the rival's
// answers are hidden (only how rare their vein is); everything shows at the reveal.
export function view(st, me, now) {
  const hide = st.phase === 'round';
  return {
    v: st.v, now, mode: st.mode, rules: st.rules, phase: st.phase, round: st.round, count: st.prompts.length,
    prompt: now >= st.startAt - 3500 || st.phase !== 'round' ? st.prompts[st.round] : null,   // a moment early, to load its answers
    next: st.phase === 'break' && st.ready && st.ready.every(Boolean) ? st.prompts[st.round + 1] : null,   // both ready: it's coming
    startAt: st.startAt, endAt: st.endAt, nextAt: st.nextAt, scores: st.scores, winner: st.winner,
    seats: st.seats.map((s, i) => ({
      dig: s.dig.map(a => (hide && i !== me ? { tier: a.tier } : a)),
      banked: s.banked, done: s.done, cashed: !!(s.result && s.result.tier >= 0),
      result: hide && i !== me && s.result ? { tier: s.result.tier, caved: s.result.caved || null } : s.result,
    })),
    history: st.history,
  };
}

// Move the clock on: a round past its time ends, a break that's over starts the next round.
export function tick(st, now) {
  if (st.phase === 'round' && now >= st.endAt + GRACE_MS) {
    st.seats.forEach(s => {
      if (s.done) return;
      s.done = true; st.v++;
      s.result = s.banked >= 0 ? { tier: -1, caved: 'caught', lost: s.banked } : { tier: -1, empty: true };
    });
  }
  if (st.phase === 'round' && st.seats.every(s => s.done)) reveal(st, now);
  if (st.phase === 'break' && now >= st.nextAt) {
    st.round++; st.phase = 'round'; st.v++;
    st.startAt = st.nextAt; st.endAt = st.startAt + ROUND_MS; st.nextAt = null;
    st.seats = st.seats.map(seat);
  }
  return st;
}

function reveal(st, now) {
  // Cashed out: every vein in the tunnel scores (Copper + Gold + Diamond...). Caved in: nothing.
  st.seats.forEach((s, i) => { if (s.result.tier >= 0) st.scores[i] += s.dig.reduce((t, a) => t + POINTS[a.tier], 0) || POINTS[s.result.tier]; });
  st.history.push({ prompt: st.prompts[st.round], results: st.seats.map(s => s.result), digs: st.seats.map(s => s.dig) });
  st.v++;
  if (st.round + 1 >= st.prompts.length) {
    st.phase = 'over';
    st.winner = st.scores.length < 2 ? 0 : st.scores[0] === st.scores[1] ? -1 : st.scores[0] > st.scores[1] ? 0 : 1;
  } else { st.phase = 'break'; st.nextAt = now + BREAK_MS; st.ready = st.seats.map(() => false); }
}

// A player acts. action: {type: 'dig', text} | {type: 'cash'} | {type: 'tick'}
// | {type: 'ready', round} (my reveal of that round is over: start the next one when both are).
// judge(q, text) -> {tier, name} or {tier: -1, near} (the shared answer checker).
// Returns { st, reply } with reply.ok false if nothing changed.
export async function act(st, me, action, now, judge) {
  tick(st, now);
  const s = st.seats[me];
  if (action.type === 'tick') return { st, reply: { ok: true } };
  if (action.type === 'ready') {
    if (st.phase !== 'break' || action.round !== st.round) return { st, reply: { ok: false, why: 'notnow' } };
    st.ready = st.ready || st.seats.map(() => false);
    if (st.ready[me]) return { st, reply: { ok: false, why: 'already' } };
    st.ready[me] = true; st.v++;
    if (st.ready.every(Boolean)) st.nextAt = Math.min(st.nextAt, now + READY_MS);
    return { st, reply: { ok: true } };
  }
  if (st.phase !== 'round' || now < st.startAt - GRACE_MS) return { st, reply: { ok: false, why: 'wait' } };
  if (s.done) return { st, reply: { ok: false, why: 'done' } };

  if (action.type === 'cash') {
    if (s.banked < 0) return { st, reply: { ok: false, why: 'nothing' } };
    const top = s.dig[s.dig.length - 1];
    s.done = true; s.result = { tier: top.tier, name: top.name, at: now - st.startAt };
    st.v++; tick(st, now);
    return { st, reply: { ok: true, did: 'cash', result: s.result } };
  }

  if (action.type === 'dig') {
    const text = String(action.text || '').slice(0, 60);
    const r = await judge(st.prompts[st.round], text);
    if (!(r.tier >= 0)) return { st, reply: { ok: false, why: 'notinmine', near: r.near || null } };
    if (r.tier === s.banked) return { st, reply: { ok: false, why: 'same', tier: r.tier, name: r.name } };
    if (s.dig.some(a => a.name === r.name) || r.tier < s.banked) {
      const why = s.dig.some(a => a.name === r.name) ? 'again' : 'notrarer';
      s.done = true; s.result = { tier: -1, caved: why, typed: text, name: r.name, was: r.tier, lost: s.banked, at: now - st.startAt };
      st.v++; tick(st, now);
      return { st, reply: { ok: true, did: 'cave', why, result: s.result } };
    }
    s.dig.push({ tier: r.tier, name: r.name, at: now - st.startAt }); s.banked = r.tier;
    // Nothing is rarer than Diamond, and in Classic your first answer is your answer: cash out at once.
    if (r.tier >= 4 || st.rules === 'classic') { s.done = true; s.result = { tier: r.tier, name: r.name, at: now - st.startAt }; }
    st.v++; tick(st, now);
    return { st, reply: { ok: true, did: 'dig', tier: r.tier, name: r.name, cashed: s.done } };
  }
  return { st, reply: { ok: false, why: 'unknown' } };
}

// End a run now: the round that's on and every one left score nothing. (A daily
// run you walked away from and came back to: it counts as it stood.)
export function finishNow(st, now) {
  for (let i = 0; i < 60 && st.phase !== 'over'; i++) {
    if (st.phase === 'break') st.nextAt = Math.min(st.nextAt, now);
    else { st.endAt = Math.min(st.endAt, now - GRACE_MS); st.startAt = Math.min(st.startAt, st.endAt - ROUND_MS); }
    tick(st, now);
  }
  return st;
}

// ---- The Daily Mineshaft: the leader's run as a ghost beside yours ----
// During a round you see how rare each of their veins is as they reach it; their words show at the reveal.
const EMPTY = { tier: -1, empty: true };
// What a daily run looks like to its player: their own seat, plus the ghost's
// (g = the leader's finished run, or null) in step with the clock.
export function dailyView(st, now, g) {
  const v = view(st, 0, now);
  const gh = g ? g.history : [];
  const res = (i) => (gh[i] ? gh[i].results[0] : EMPTY);
  const digs = (i) => (gh[i] ? gh[i].digs[0] : []);
  // The ghost's seat in the round that's on: only what they'd dug by now, and only how rare.
  const el = now - st.startAt, r = res(st.round);
  const seen = st.phase === 'round' ? digs(st.round).filter((a) => (a.at ?? 0) <= el) : digs(st.round);
  const done = st.phase !== 'round' || (r.at ?? ROUND_MS) <= el || !g;
  v.seats.push({
    dig: st.phase === 'round' ? seen.map((a) => ({ tier: a.tier })) : seen,
    banked: seen.length ? seen[seen.length - 1].tier : -1, done, cashed: done && r.tier >= 0,
    result: !done ? null : st.phase === 'round' ? { tier: r.tier, caved: r.caved || null } : r,
  });
  v.history = st.history.map((h, i) => ({ prompt: h.prompt, results: [h.results[0], res(i)], digs: [h.digs[0], digs(i)] }));
  let gs = 0;
  st.history.forEach((_h, i) => { const x = res(i); if (x.tier >= 0) gs += digs(i).reduce((t, a) => t + POINTS[a.tier], 0) || POINTS[x.tier]; });
  v.scores = [st.scores[0], gs];
  if (st.phase === 'over') v.winner = !g || st.scores[0] === gs ? (g ? -1 : 0) : st.scores[0] > gs ? 0 : 1;
  v.ghost = g ? { name: g.name } : null;
  return v;
}
