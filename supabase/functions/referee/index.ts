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
//
// Deploy: npx.cmd supabase functions deploy referee --remote=hvqaqavqedzlbpyzdenb --no-verify-jwt --use-api
// (It checks sign-ins itself, below, so the gateway's older JWT check is off.)
import { makeCatalog } from './catalog.js';
import * as Live from './live.js';

const SITE = Deno.env.get('MINED_SITE') ?? 'https://minedgame.ca';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
// The public key (also in js/cloud.js), for asking Supabase Auth who a player is.
const PUBLIC_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? 'sb_publishable_gX572LIxtxmxJiJic5C1kw_kdSAyyv3';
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
async function player(req: Request): Promise<{ id: string } | null> {
  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer .+/.test(auth)) return null;
  const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { authorization: auth, apikey: PUBLIC_KEY } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? { id: u.id } : null;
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
    const rows = await db('live_matches?id=eq.' + id + '&select=id,mode,players,names,ratings,state,ref,ver');
    const m = rows[0];
    if (!m) return { status: 404, body: { error: 'No such match' } };
    const seat = m.players.indexOf(me);
    if (seat < 0) return { status: 403, body: { error: 'Not your match' } };
    if (m.state === 'cancelled') return { status: 410, body: { error: 'This match was cancelled' } };
    const now = Date.now();
    let st = m.ref, changed = false;
    if (!st) { await catalog.load(); st = Live.start(m.mode, catalog.prompts, now); changed = true; }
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
    return { status: 200, body: { ...r.reply, seat, names: m.names, ratings: m.ratings, match: Live.view(st, seat, now) } };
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
    if (!me) return reply(req, { error: 'Sign in first' }, 401);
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
    return reply(req, { error: 'Unknown action' }, 400);
  } catch (e) {
    console.error(e);
    return reply(req, { error: 'The referee had a problem' }, 500);
  }
});
