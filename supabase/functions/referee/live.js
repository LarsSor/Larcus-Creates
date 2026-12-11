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
// A hosted free-for-all tournament is the same: one seat, the tournament's
// prompts, the leader's finished run digging beside you as a ghost.
//
// 2v2 (team 'combined' or 'relay'), four players: 0 and 1 are a team, 2 and 3 the other.
//   Combined: a tunnel (seat) each, the same rules as 1v1; a team scores both its
//     tunnels, and you may not dig an answer your teammate has already dug this round.
//   Relay: one tunnel (seat) per team. Teammates take turns to dig (who starts swaps
//     each round), a cave-in buries the team's haul, and cashing out needs both
//     teammates to press it (a dig in between starts the vote again).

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
function freshSeats(st, n) {
  return Array.from({ length: n }, () => (st.team === 'relay' ? { ...seat(), turn: st.round % 2, votes: [false, false] } : seat()));
}
const seatOf = (st, me) => (st.team === 'relay' ? me >> 1 : me);                       // a player's tunnel
const sideOf = (st, i) => (st.team === 'combined' ? i >> 1 : i);                        // a tunnel's team (or player)
// Points by side: by team in 2v2, by player otherwise.
export function sideScores(st) {
  return st.team === 'combined' ? [st.scores[0] + st.scores[1], st.scores[2] + st.scores[3]] : st.scores.slice();
}

// A new match: pick the prompts (the same for both players), first round soon.
// A solo run (the Daily Mineshaft, a hosted tournament) passes its prompts (picked) and has one seat.
export function pickPrompts(mode, prompts, rnd = Math.random) {
  const m = parseMode(mode);
  if (!m) throw new Error('Unknown mode');
  let pool = prompts.filter(p => m.topic === 'mixed' || p.cat === m.topic);
  if (pool.length < m.count) pool = prompts;
  return shuffle(pool, rnd).slice(0, m.count).map(p => p.q);
}
// ko: a knockout (party bracket) match, which can't end in a tie (see reveal).
// team: 'combined' or 'relay' for 2v2 (four players), else null.
export function start(mode, prompts, now, rnd = Math.random, picked = null, seats = 0, ko = false, team = null) {
  const m = parseMode(mode);
  if (!m) throw new Error('Unknown mode');
  if (!picked) picked = pickPrompts(mode, prompts, rnd);
  const at = now + FIRST_MS, n = team === 'combined' ? 4 : team === 'relay' ? 2 : seats || (mode === 'daily' ? 1 : 2);
  const st = {
    v: 1, mode, rules: m.rules, prompts: picked, phase: 'round', round: 0,
    startAt: at, endAt: at + ROUND_MS, nextAt: null,
    seats: [], scores: Array(n).fill(0), history: [], winner: null,
    ...(ko ? { ko: true } : {}), ...(team ? { team, players: 4 } : {}),
  };
  st.seats = freshSeats(st, n);
  return st;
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
    st.seats = freshSeats(st, st.seats.length);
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
    const sc = sideScores(st);
    st.winner = sc.length < 2 ? 0 : sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
    if (st.winner < 0 && st.ko) st.winner = tiebreak(st);
  } else { st.phase = 'break'; st.nextAt = now + BREAK_MS; st.ready = Array(st.players || st.seats.length).fill(false); }
}

// A knockout match level on points: more veins dug (in tunnels that were cashed) wins,
// then whoever cashed out faster over the whole match, then seat 0 (the higher seed).
export function tiebreak(st) {
  const veins = [0, 0], time = [0, 0];
  st.history.forEach(h => h.results.forEach((r, i) => {
    const k = sideOf(st, i);
    if (r.tier >= 0) { veins[k] += h.digs[i].length; time[k] += r.at ?? ROUND_MS; } else time[k] += ROUND_MS;
  }));
  if (veins[0] !== veins[1]) return veins[0] > veins[1] ? 0 : 1;
  if (time[0] !== time[1]) return time[0] < time[1] ? 0 : 1;
  return 0;
}

// A player acts. action: {type: 'dig', text} | {type: 'cash'} | {type: 'tick'}
// | {type: 'ready', round} (my reveal of that round is over: start the next one when both are).
// judge(q, text) -> {tier, name} or {tier: -1, near} (the shared answer checker).
// Returns { st, reply } with reply.ok false if nothing changed.
export async function act(st, me, action, now, judge) {
  tick(st, now);
  const s = st.seats[seatOf(st, me)], member = me & 1;
  if (action.type === 'tick') return { st, reply: { ok: true } };
  if (action.type === 'ready') {
    if (st.phase !== 'break' || action.round !== st.round) return { st, reply: { ok: false, why: 'notnow' } };
    st.ready = st.ready || Array(st.players || st.seats.length).fill(false);
    if (st.ready[me]) return { st, reply: { ok: false, why: 'already' } };
    st.ready[me] = true; st.v++;
    if (st.ready.every(Boolean)) st.nextAt = Math.min(st.nextAt, now + READY_MS);
    return { st, reply: { ok: true } };
  }
  if (st.phase !== 'round' || now < st.startAt - GRACE_MS) return { st, reply: { ok: false, why: 'wait' } };
  if (s.done) return { st, reply: { ok: false, why: 'done' } };

  if (action.type === 'cash') {
    if (s.banked < 0) return { st, reply: { ok: false, why: 'nothing' } };
    if (st.team === 'relay') {   // both teammates have to agree
      if (!s.votes[member]) { s.votes[member] = true; st.v++; }
      if (!s.votes[1 - member]) return { st, reply: { ok: true, did: 'vote' } };
    }
    const top = s.dig[s.dig.length - 1];
    s.done = true; s.result = { tier: top.tier, name: top.name, at: now - st.startAt };
    st.v++; tick(st, now);
    return { st, reply: { ok: true, did: 'cash', result: s.result } };
  }

  if (action.type === 'dig') {
    const text = String(action.text || '').slice(0, 60);
    if (st.team === 'relay' && s.turn !== member) return { st, reply: { ok: false, why: 'notturn' } };
    const r = await judge(st.prompts[st.round], text);
    if (!(r.tier >= 0)) return { st, reply: { ok: false, why: 'notinmine', near: r.near || null } };
    if (st.team === 'combined' && st.seats[me ^ 1].dig.some(a => a.name === r.name)) {
      return { st, reply: { ok: false, why: 'teammate', tier: r.tier, name: r.name } };   // your teammate has it: try another
    }
    if (r.tier === s.banked) return { st, reply: { ok: false, why: 'same', tier: r.tier, name: r.name } };
    if (s.dig.some(a => a.name === r.name) || r.tier < s.banked) {
      const why = s.dig.some(a => a.name === r.name) ? 'again' : 'notrarer';
      s.done = true; s.result = { tier: -1, caved: why, typed: text, name: r.name, was: r.tier, lost: s.banked, at: now - st.startAt };
      st.v++; tick(st, now);
      return { st, reply: { ok: true, did: 'cave', why, result: s.result } };
    }
    s.dig.push({ tier: r.tier, name: r.name, at: now - st.startAt, ...(st.team === 'relay' ? { by: member } : {}) }); s.banked = r.tier;
    if (st.team === 'relay') { s.turn = 1 - member; s.votes = [false, false]; }   // over to your teammate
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

// ---- 2v2: the match as one player sees it ----
// The same shape as view() with you in seat 0, so the game can treat it like a 1v1:
//   Relay:    seat 0 = your team's tunnel, seat 1 = theirs (hidden mid-round, as a rival).
//             Seat 0 also says whose turn it is (mine) and the cash-out votes (me, mate).
//   Combined: seat 0 = your tunnel, seat 1 = your teammate's (shown in full);
//             "rivals" = the other team's two tunnels (hidden mid-round), "teams" = team points.
// The winner: 0 = your team, 1 = the other team, -1 = a tie.
export function teamView(st, me, now) {
  const hide = st.phase === 'round', t = me >> 1;
  const out = (s, hidden) => ({
    dig: s.dig.map(a => (hidden ? { tier: a.tier } : a)),
    banked: s.banked, done: s.done, cashed: !!(s.result && s.result.tier >= 0),
    result: hidden && s.result ? { tier: s.result.tier, caved: s.result.caved || null } : s.result,
  });
  const order = st.team === 'relay' ? [t, 1 - t] : [me, me ^ 1];
  const rivals = st.team === 'combined' ? [2 * (1 - t), 2 * (1 - t) + 1] : [];
  const v = {
    v: st.v, now, mode: st.mode, rules: st.rules, team: st.team, phase: st.phase, round: st.round, count: st.prompts.length,
    prompt: now >= st.startAt - 3500 || st.phase !== 'round' ? st.prompts[st.round] : null,
    next: st.phase === 'break' && st.ready && st.ready.every(Boolean) ? st.prompts[st.round + 1] : null,
    startAt: st.startAt, endAt: st.endAt, nextAt: st.nextAt,
    seats: order.map((i, k) => out(st.seats[i], hide && st.team === 'relay' && k === 1)),
    scores: order.map(i => st.scores[i]),
    winner: st.winner == null ? null : st.winner < 0 ? -1 : st.winner === t ? 0 : 1,
    history: st.history.map(h => ({
      prompt: h.prompt, results: order.map(i => h.results[i]), digs: order.map(i => h.digs[i]),
      ...(rivals.length ? { rivals: { results: rivals.map(i => h.results[i]), digs: rivals.map(i => h.digs[i]) } } : {}),
    })),
  };
  if (st.team === 'relay') {
    const s = st.seats[t];
    v.seats[0].mine = s.turn === (me & 1);
    v.seats[0].votes = { me: !!(s.votes && s.votes[me & 1]), mate: !!(s.votes && s.votes[1 - (me & 1)]) };
  } else {
    v.rivals = rivals.map(i => out(st.seats[i], hide));
    const sc = sideScores(st);
    v.teams = [sc[t], sc[1 - t]];
  }
  return v;
}
