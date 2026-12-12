// MINED referee: the server's judge for live 1v1 matches (Stage 3).
//
//   POST {"action":"ping"}                    -> is it running, how many prompts it knows (anyone)
//   POST {"action":"check","q":..,"text":..}  -> is it an answer, how rare (signed-in players)
//   POST {"action":"live","match":..,"op":..} -> play a live match (the two players in it):
//        op "state"          the match as you may see it (and moves the clock on)
//        op "dig", "text"    dig an answer
//        op "cash"           cash out what you've banked
//        op "tick"           the clock ran out on your screen: end the round if it's over
//        op "ready", "round" your reveal of that round is over (the next starts when both are)
//   The rules are in live.js; the match is kept in the live_matches table (live.sql).
//   POST {"action":"daily","op":..}           -> today's Daily Mineshaft (signed-in players):
//        op "start" begins your one run of the day ({"error":"played"} if you've had it),
//        then "state", "dig", "cash", "tick" and "ready" as in a live match. Left part-way
//        (a reload, a closed tab)? "start" picks the run up where it stands: its clock kept
//        running, so prompts that timed out meanwhile score nothing.
//   The run is kept in the daily_runs table (daily.sql), with the leaderboard.
//   POST {"action":"cup","cup":..,"op":..}   -> a hosted tournament you were invited to:
//        op "start" begins (or picks up) your one run, then as above. Kept in cup_players (cups.sql).
//
// Deploy: npx.cmd supabase functions deploy referee --remote=hvqaqavqedzlbpyzdenb --no-verify-jwt --use-api
// (It checks sign-ins itself, below, so the gateway's older JWT check is off.)
import { makeCatalog } from './catalog.js';
import * as Live from './live.js';

const SITE = Deno.env.get('MINED_SITE') ?? 'https://minedgame.ca';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
// Public keys, for asking Supabase Auth who a player is: the game's own (also in js/cloud.js) first,
// then whatever Supabase provides (its old-style anon key stops working if old keys are switched off).
const PUBLIC_KEYS = [...new Set(['sb_publishable_gX572LIxtxmxJiJic5C1kw_kdSAyyv3', Deno.env.get('SUPABASE_ANON_KEY') ?? ''].filter(Boolean))];
// The server's own key, for the live_matches table (players can't touch it). Supabase provides it; never in code.
// It may offer a new-style secret key, an old-style service_role key, or both (and the old style can be
// switched off), so try each and keep the first the database accepts.
function secretKeys(): string[] {
  const keys: string[] = [];
  try { const all = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (all.default) keys.push(all.default); for (const k of Object.values(all)) keys.push(String(k)); }
  catch { /* none */ }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) keys.push(legacy);
  return [...new Set(keys.filter(Boolean))];
}
const KEYS = secretKeys();
const SECRET = KEYS.length > 0;
let goodKey: string | null = null, keyNote = '';
function keyHeaders(k: string): Record<string, string> {
  const h: Record<string, string> = { apikey: k };
  if (!k.startsWith('sb_secret_')) h.authorization = 'Bearer ' + k;
  return h;
}
async function serverKey(): Promise<string> {
  if (goodKey) return goodKey;
  const notes: string[] = [];
  for (const k of KEYS) {
    const r = await fetch(SUPABASE_URL + '/rest/v1/live_matches?select=id&limit=1', { headers: keyHeaders(k) });
    notes.push((k.startsWith('sb_secret_') ? 'new' : 'old') + ' ' + r.status);
    if (r.ok) { goodKey = k; keyNote = notes.join(', ') + ' (using it)'; return k; }
  }
  keyNote = notes.join(', ') || 'no keys';
  throw new Error('No server key works: ' + keyNote);
}
const catalog = makeCatalog(SITE);

const ORIGINS = ['https://minedgame.ca', 'https://www.minedgame.ca', 'http://127.0.0.1:8080', 'http://localhost:8080'];
function cors(req: Request) {
  const o = req.headers.get('origin') ?? '';
  return {
    'access-control-allow-origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
    'access-control-allow-methods': 'POST, OPTIONS',
    'vary': 'origin',
  };
}
function reply(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'content-type': 'application/json' } });
}

// Who is calling? Asks Supabase Auth about the player's sign-in token.
let authNote = '';
async function player(req: Request): Promise<{ id: string } | null> {
  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer .+/.test(auth)) return null;
  for (const key of PUBLIC_KEYS) {
    const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { authorization: auth, apikey: key } });
    if (r.ok) { const u = await r.json(); return u && u.id ? { id: u.id } : null; }
    if (r.status !== 401 && r.status !== 403) return null;
    authNote = key.slice(0, 3) + ' ' + r.status + ' ' + (await r.text()).slice(0, 80);   // a bad key or a bad sign-in: try the next key
  }
  return null;
}

// The live_matches table, with the server's key.
async function db(path: string, init: RequestInit = {}) {
  const h: Record<string, string> = { ...keyHeaders(await serverKey()), 'content-type': 'application/json', prefer: 'return=representation' };
  const r = await fetch(SUPABASE_URL + '/rest/v1/' + path, { ...init, headers: { ...h, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error('db ' + r.status + ' ' + (await r.text()).slice(0, 200));
  return r.json();
}

// One move in a live match: load it, apply the move, save it (if someone else
// moved at the same instant, start again with their move included).
async function live(me: string, body: Record<string, unknown>) {
  const id = String(body.match ?? '');
  if (!/^[0-9a-f-]{36}$/.test(id)) return { status: 400, body: { error: 'Bad match' } };
  const op = String(body.op ?? 'state');
  for (let attempt = 0; attempt < 6; attempt++) {
    const rows = await db('live_matches?id=eq.' + id + '&select=*');   // (with "party" once parties.sql has run)
    const m = rows[0];
    if (!m) return { status: 404, body: { error: 'No such match' } };
    const seat = m.players.indexOf(me);
    if (seat < 0) return { status: 403, body: { error: 'Not your match' } };
    if (m.state === 'cancelled') return { status: 410, body: { error: 'This match was cancelled' } };
    const now = Date.now();
    let st = m.ref, changed = false;
    if (!st) { await catalog.load(); st = Live.start(m.mode, catalog.prompts, now, Math.random, null, 0, !!m.party, m.team || null); changed = true; }   // a party bracket match can't tie
    const v0 = st.v, phase0 = st.phase, round0 = st.round;
    let r: { reply: Record<string, unknown> } = { reply: { ok: true } };
    if (op === 'dig' || op === 'cash' || op === 'tick' || op === 'ready') {
      r = await Live.act(st, seat, { type: op, text: body.text, round: Number(body.round) }, now, (q: string, t: string) => catalog.check(q, t));
    } else Live.tick(st, now);
    if (st.v !== v0 || st.phase !== phase0 || st.round !== round0) changed = true;
    if (changed) {
      const saved = await db('live_matches?id=eq.' + id + '&ver=eq.' + m.ver, {
        method: 'PATCH', body: JSON.stringify({ ref: st, ver: m.ver + 1, state: st.phase === 'over' ? 'over' : 'playing' }),
      });
      if (!saved.length) continue;   // someone moved first: try again on top of their move
    }
    // 2v2: the game sees the match from your side (you in seat 0); see Live.teamView.
    if (st.team) return { status: 200, body: { ...r.reply, seat: 0, names: m.names, match: Live.teamView(st, seat, now) } };
    return { status: 200, body: { ...r.reply, seat, names: m.names, ratings: m.ratings, match: Live.view(st, seat, now) } };
  }
  return { status: 409, body: { error: 'Busy, try again' } };
}

// ---- Solo runs: the Daily Mineshaft and hosted tournaments ----
// One seat against the clock, with the leader's finished run digging beside yours
// (a ghost): during a round you see how rare each of their veins is as they reach
// it; their words show at the reveal.
const ghosts = new Map<string, { name: string; history: any[] }>();   // finished runs never change
async function ghostRun(key: string, path: string | null) {
  if (!path) return null;
  if (ghosts.has(key)) return ghosts.get(key)!;
  const rows = await db(path + '&finished_at=not.is.null&select=name,ref');
  if (!rows[0]) return null;
  const g = { name: rows[0].name, history: rows[0].ref.history };
  if (ghosts.size > 500) ghosts.clear();
  ghosts.set(key, g);
  return g;
}
const veinsOf = (st: any) => st.history.reduce((t: number, h: any) => t + (h.results[0].tier >= 0 ? h.digs[0].length : 0), 0);
// One move in a run that has started: apply it, move the clock on, save.
// Returns null if a move landed at the same instant (try again on top of it).
async function stepRun(path: string, run: any, op: string, body: Record<string, unknown>, now: number) {
  const st = run.ref, v0 = st.v, phase0 = st.phase, round0 = st.round;
  let r: { reply: Record<string, unknown> } = { reply: { ok: true } };
  if (op === 'dig' || op === 'cash' || op === 'tick' || op === 'ready') {
    r = await Live.act(st, 0, { type: op, text: body.text, round: Number(body.round) }, now, (q: string, t: string) => catalog.check(q, t));
  } else Live.tick(st, now);
  // A player who comes back after a while: move the clock on as far as it goes.
  for (let i = 0; i < 100 && st.phase !== 'over'; i++) { const v1 = st.v; Live.tick(st, now); if (st.v === v1) break; }
  if (st.v !== v0 || st.phase !== phase0 || st.round !== round0) {
    const over = st.phase === 'over';
    const saved = await db(path + '&ver=eq.' + run.ver, {
      method: 'PATCH', body: JSON.stringify({ ref: st, ver: run.ver + 1, score: st.scores[0], veins: veinsOf(st),
        finished_at: over && !run.finished_at ? new Date(now).toISOString() : run.finished_at }),
    });
    if (!saved.length) return null;
  }
  return { st, reply: r.reply };
}
const isOver = (run: any) => !!(run.finished_at || (run.ref && run.ref.phase === 'over'));

// ---- The Daily Mineshaft ----
async function daily(me: string, body: Record<string, unknown>) {
  const op = String(body.op ?? 'state'), day = Live.easternDay();
  const path = 'daily_runs?day=eq.' + day + '&player=eq.' + me;
  for (let attempt = 0; attempt < 6; attempt++) {
    const now = Date.now();
    const run = (await db(path + '&select=day,name,ghost,ghost_name,ref,ver,finished_at'))[0];
    if (op === 'start' && run && isOver(run)) return { status: 200, body: { error: 'played' } };   // 200, so the game can read why
    if (op === 'start' && !run) {
      await catalog.load();
      const prof = await db('profiles?id=eq.' + me + '&select=name');
      const lead = await db('daily_runs?day=eq.' + day + '&finished_at=not.is.null&player=neq.' + me +
        '&select=player,name&order=score.desc,veins.desc,finished_at.asc&limit=1');
      const st = Live.start('daily', catalog.prompts, now, Math.random, Live.dailyPrompts(day, catalog.prompts));
      const made = await fetch(SUPABASE_URL + '/rest/v1/daily_runs', {
        method: 'POST',
        headers: { ...keyHeaders(await serverKey()), 'content-type': 'application/json', prefer: 'return=representation,resolution=ignore-duplicates' },
        body: JSON.stringify({ day, player: me, name: (prof[0] && prof[0].name) || 'Miner', ghost: lead[0] ? lead[0].player : null,
          ghost_name: lead[0] ? lead[0].name : null, ref: st, ver: 1 }),
      });
      if (!made.ok) throw new Error('db ' + made.status + ' ' + (await made.text()).slice(0, 200));
      // Old runs: keep a month of leaderboards.
      db('daily_runs?day=lt.' + (day - 31), { method: 'DELETE' }).catch(() => {});
      continue;   // read it back (if two starts raced, both get the same run)
    }
    if (!run) return { status: 200, body: { error: 'nostart' } };
    const r = await stepRun(path, run, op, body, now);
    if (!r) continue;
    const g = await ghostRun(day + ':' + run.ghost, run.ghost ? 'daily_runs?day=eq.' + day + '&player=eq.' + run.ghost : null);
    return { status: 200, body: { ...r.reply, seat: 0, day, names: [run.name, g ? g.name : null], match: Live.dailyView(r.st, now, g) } };
  }
  return { status: 409, body: { error: 'Busy, try again' } };
}

// ---- Hosted tournaments (cups.sql): a free-for-all on one mineshaft ----
// Everyone the host invited digs the same prompts, one run each, any time before
// it closes; the leader when you start digs beside you. Errors come back as 200
// {"error"}: "gone" (no such tournament), "notin" (you weren't invited),
// "closed" (time's up), "played" (you've had your run).
async function cup(me: string, body: Record<string, unknown>) {
  const id = String(body.cup ?? ''), op = String(body.op ?? 'state');
  if (!/^[0-9a-f-]{36}$/.test(id)) return { status: 400, body: { error: 'Bad tournament' } };
  const path = 'cup_players?cup=eq.' + id + '&player=eq.' + me;
  for (let attempt = 0; attempt < 6; attempt++) {
    const now = Date.now();
    const c = (await db('cups?id=eq.' + id + '&select=id,host_name,mode,prompts,state,ends_at'))[0];
    if (!c) return { status: 200, body: { error: 'gone' } };
    const run = (await db(path + '&select=name,ghost,ghost_name,ref,ver,finished_at'))[0];
    if (!run) return { status: 200, body: { error: 'notin' } };
    if (op === 'start' && isOver(run)) return { status: 200, body: { error: 'played' } };
    if (op === 'start' && !run.ref) {
      if (c.state !== 'open' || Date.parse(c.ends_at) <= now) return { status: 200, body: { error: 'closed' } };
      await catalog.load();
      if (!c.prompts) {   // the first miner in: pick the prompts everyone will dig
        await db('cups?id=eq.' + id + '&prompts=is.null', { method: 'PATCH', body: JSON.stringify({ prompts: Live.pickPrompts(c.mode, catalog.prompts) }) });
        continue;
      }
      const lead = await db('cup_players?cup=eq.' + id + '&finished_at=not.is.null&player=neq.' + me +
        '&select=player,name&order=score.desc,veins.desc,finished_at.asc&limit=1');
      const st = Live.start(c.mode, catalog.prompts, now, Math.random, c.prompts, 1);
      await db(path + '&ref=is.null', { method: 'PATCH', body: JSON.stringify({ ref: st, ver: run.ver + 1,
        ghost: lead[0] ? lead[0].player : null, ghost_name: lead[0] ? lead[0].name : null }) });
      continue;   // read it back
    }
    if (!run.ref) return { status: 200, body: { error: 'nostart' } };
    const r = await stepRun(path, run, op, body, now);
    if (!r) continue;
    const g = await ghostRun('cup:' + id + ':' + run.ghost, run.ghost ? 'cup_players?cup=eq.' + id + '&player=eq.' + run.ghost : null);
    return { status: 200, body: { ...r.reply, seat: 0, cup: id, names: [run.name, g ? g.name : null], match: Live.dailyView(r.st, now, g) } };
  }
  return { status: 409, body: { error: 'Busy, try again' } };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(req, { error: 'Bad request' }, 400); }
  try {
    if (body.action === 'ping') {
      await catalog.load();
      let db = 'ok';
      try { await serverKey(); } catch { db = 'refused'; }
      // Which kinds of server key were tried and what the database said (status codes only, never a key).
      return reply(req, { ok: true, prompts: catalog.prompts.length, live: SECRET, db, keys: keyNote });
    }
    const me = await player(req);
    if (!me) { console.warn('sign-in refused:', authNote); return reply(req, { error: 'Sign in first' }, 401); }
    if (body.action === 'check') {
      const q = String(body.q ?? ''), text = String(body.text ?? '').slice(0, 60);
      const r = await catalog.check(q, text);
      return reply(req, r, r.error ? 400 : 200);
    }
    if (body.action === 'live') {
      if (!SECRET) return reply(req, { error: 'Live play is not set up on the server' }, 503);
      const r = await live(me.id, body);
      return reply(req, r.body, r.status);
    }
    if (body.action === 'daily') {
      if (!SECRET) return reply(req, { error: 'The Daily Mineshaft is not set up on the server' }, 503);
      const r = await daily(me.id, body);
      return reply(req, r.body, r.status);
    }
    if (body.action === 'cup') {
      if (!SECRET) return reply(req, { error: 'Tournaments are not set up on the server' }, 503);
      const r = await cup(me.id, body);
      return reply(req, r.body, r.status);
    }
    return reply(req, { error: 'Unknown action' }, 400);
  } catch (e) {
    console.error(e);
    // What went wrong, briefly (a database or rules error: never a key), so a player can report it.
    return reply(req, { error: 'The referee had a problem', detail: String((e as Error)?.message ?? e).replace(/sb_[a-z]+_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9._-]+/g, '[key]').slice(0, 160) }, 500);
  }
});
