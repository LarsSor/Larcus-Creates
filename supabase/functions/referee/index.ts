// MINED referee: the server's judge for live 1v1 matches (Stage 3).
//
// Push 1 (now): it knows the mine and can check answers.
//   POST {"action":"ping"}                 -> how many prompts it knows (anyone)
//   POST {"action":"check","q":..,"text":..} -> is it an answer, how rare (signed-in players)
// Later pushes add matchmaking and running the rounds of a live match.
//
// Deploy: npx.cmd supabase functions deploy referee --project-ref hvqaqavqedzlbpyzdenb --no-verify-jwt
// (It checks sign-ins itself, below, so the gateway's older JWT check is off.)
import { makeCatalog } from './catalog.js';

const SITE = Deno.env.get('MINED_SITE') ?? 'https://minedgame.ca';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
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
  const r = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { authorization: auth, apikey: ANON } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? { id: u.id } : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return reply(req, { error: 'POST only' }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply(req, { error: 'Bad request' }, 400); }
  try {
    if (body.action === 'ping') {
      await catalog.load();
      return reply(req, { ok: true, prompts: catalog.prompts.length });
    }
    const me = await player(req);
    if (!me) return reply(req, { error: 'Sign in first' }, 401);
    if (body.action === 'check') {
      const q = String(body.q ?? ''), text = String(body.text ?? '').slice(0, 60);
      const r = await catalog.check(q, text);
      return reply(req, r, r.error ? 400 : 200);
    }
    return reply(req, { error: 'Unknown action' }, 400);
  } catch (e) {
    console.error(e);
    return reply(req, { error: 'The referee had a problem' }, 500);
  }
});
