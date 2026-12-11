-- MINED: party brackets (a group of friends playing together, live).
--
-- The host makes a party and gets a 4-letter room code to read out; anyone
-- signed in can join with it, and the host can also invite friends. When the
-- host presses Start, the players go into a knockout bracket of 2, 4, 8 or 16
-- places; spare places are byes (those players go straight to round 2). Every
-- match in a round is a live 1v1 run by the referee, all at once, each player
-- on their own device. When the last match of a round ends, the next round's
-- matches are made. The final crowns the champion.
--
-- Every game in the party checks in about every 2 seconds (mined_party_state),
-- which moves the bracket on. Bracket matches can't tie: the referee breaks a
-- tie by veins dug, then by who cashed out faster. If a match is stuck (someone
-- walked off), the host may hand it to a player after 2 minutes.
--
-- 2v2 (kind 'duo'): players join the lobby in teams of two (filled in as they
-- arrive; the host can shuffle them or swap two players), and the bracket is of
-- teams. Each match is a live 2v2: 'combined' (a tunnel each, the team scores
-- both, teammates can't dig the same answer) or 'relay' (one tunnel per team,
-- taking turns, both teammates agree to cash out), as the host picked.
--
-- The game only ever sees miner names, never account ids.
--
-- Run after setup.sql, referee.sql, live.sql and friends.sql:
-- SQL Editor -> New query -> Run. Safe to run again.

create table if not exists public.parties (
  id         uuid primary key default gen_random_uuid(),
  code       text not null,
  host       uuid not null references auth.users (id) on delete cascade,
  host_name  text not null,
  kind       text not null default 'solo',     -- 'solo' (1v1 bracket) or 'duo' (2v2 teams)
  team       text,                             -- 2v2: 'combined' or 'relay'
  mode       text not null,                    -- match settings, e.g. 'normal:8:mixed:dig'
  state      text not null default 'lobby',    -- lobby | playing | over | cancelled
  bracket    jsonb,                            -- {"entrants": [{id, name}], "rounds": [[{a, b, m, w, s, at}]]}
  round      int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists parties_code on public.parties (code) where state in ('lobby', 'playing');
alter table public.parties add column if not exists team text;   -- (for a parties table made before 2v2)

create table if not exists public.party_players (
  party     uuid not null references public.parties (id) on delete cascade,
  player    uuid not null references auth.users (id) on delete cascade,
  name      text not null,
  team      int,
  joined_at timestamptz not null default now(),
  seen_at   timestamptz not null default now(),
  primary key (party, player)
);
create index if not exists party_players_player on public.party_players (player);

create table if not exists public.party_invites (
  party      uuid not null references public.parties (id) on delete cascade,
  player     uuid not null references auth.users (id) on delete cascade,
  from_name  text not null,
  created_at timestamptz not null default now(),
  primary key (party, player)
);

-- A bracket match is a live match like any other, tagged with its party
-- (and for 2v2, four players: the first two are a team, and the team mode).
alter table public.live_matches add column if not exists party uuid;
alter table public.live_matches add column if not exists team text;

alter table public.parties enable row level security;          -- no policies: only the functions below
alter table public.party_players enable row level security;
alter table public.party_invites enable row level security;
revoke all on table public.parties from anon, authenticated;
revoke all on table public.party_players from anon, authenticated;
revoke all on table public.party_invites from anon, authenticated;
grant select on table public.parties to service_role;

-- The party you're in right now (lobby or playing), or null.
create or replace function public.mined_party_current(p_uid uuid) returns uuid
language sql stable set search_path = '' as $$
  select p.id from public.party_players pp join public.parties p on p.id = pp.party
  where pp.player = p_uid and p.state in ('lobby', 'playing') order by p.created_at desc limit 1;
$$;

-- Host a party. p_mode as in a friendly match; p_kind 'solo' or 'duo'; for duo,
-- p_team 'combined' or 'relay'. Returns {"id", "code"}.
create or replace function public.mined_party_host(p_mode text, p_kind text default 'solo', p_team text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); me public.profiles; pid uuid; c text; i int;
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into me from public.profiles where id = uid;
  if not found or me.name is null then raise exception 'Pick a miner name first'; end if;
  if p_mode is null or p_mode !~ '^normal:(8|12|20):[A-Za-z &]{1,30}:(dig|classic)$' then raise exception 'Unknown settings'; end if;
  if coalesce(p_kind, '') not in ('solo', 'duo') then raise exception 'Unknown settings'; end if;
  if p_kind = 'duo' and coalesce(p_team, '') not in ('combined', 'relay') then raise exception 'Pick Combined or Relay'; end if;
  if (select state from public.parties where id = public.mined_party_current(uid)) = 'playing' then
    raise exception 'You''re in a bracket that''s still going';
  end if;
  -- Leave any lobby you were in (and close your own).
  update public.parties set state = 'cancelled' where host = uid and state = 'lobby';
  delete from public.party_players where player = uid and party in (select id from public.parties where state = 'lobby');
  delete from public.parties where created_at < now() - interval '1 day';
  for i in 1..20 loop
    c := '';
    for j in 1..4 loop c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1); end loop;
    exit when not exists (select 1 from public.parties where code = c and state in ('lobby', 'playing'));
  end loop;
  insert into public.parties (code, host, host_name, kind, team, mode)
  values (c, uid, me.name, p_kind, case when p_kind = 'duo' then p_team end, p_mode) returning id into pid;
  insert into public.party_players (party, player, name, team) values (pid, uid, me.name, case when p_kind = 'duo' then 0 end);
  return jsonb_build_object('id', pid, 'code', c);
end $$;

-- Join a party by its room code (any capitals), or by an invite (p_party).
-- Returns {"id"}.
create or replace function public.mined_party_join(p_code text, p_party uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); me public.profiles; p public.parties; cur uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into me from public.profiles where id = uid;
  if not found or me.name is null then raise exception 'Pick a miner name first'; end if;
  if p_party is not null then select * into p from public.parties where id = p_party;
  else select * into p from public.parties where code = upper(trim(coalesce(p_code, ''))) and state in ('lobby', 'playing'); end if;
  if not found or p.state not in ('lobby', 'playing') then raise exception 'No party with that code'; end if;
  delete from public.party_invites where party = p.id and player = uid;
  if exists (select 1 from public.party_players where party = p.id and player = uid) then
    return jsonb_build_object('id', p.id);   -- already in (back after a match, or a second tab)
  end if;
  if p.state <> 'lobby' then raise exception 'That bracket has already started'; end if;
  cur := public.mined_party_current(uid);
  if cur is not null then
    if (select state from public.parties where id = cur) = 'playing' then raise exception 'You''re in a bracket that''s still going'; end if;
    update public.parties set state = 'cancelled' where id = cur and host = uid;
    delete from public.party_players where party = cur and player = uid;
  end if;
  if (select count(*) from public.party_players where party = p.id) >= 16 then raise exception 'That party is full (16 miners)'; end if;
  insert into public.party_players (party, player, name, team) values (p.id, uid, me.name, case when p.kind = 'duo' then
    coalesce((select t.team from public.party_players t where t.party = p.id group by t.team having count(*) = 1 order by t.team limit 1),
             (select coalesce(max(t.team), -1) + 1 from public.party_players t where t.party = p.id)) end);
  return jsonb_build_object('id', p.id);
end $$;

-- 2v2 lobby: the host swaps two players between teams (p_a, p_b), or shuffles everyone (p_a null).
create or replace function public.mined_party_teams(p_party uuid, p_a text default null, p_b text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.parties; ta int; tb int; ia uuid; ib uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.parties where id = p_party and host = uid and state = 'lobby' and kind = 'duo' for update;
  if not found then raise exception 'Only the host can change the teams, before it starts'; end if;
  if p_a is null then
    update public.party_players pp set team = s.t from (
      select player, ((row_number() over (order by random())) - 1) / 2 as t from public.party_players where party = p_party) s
    where pp.party = p_party and pp.player = s.player;
    return;
  end if;
  select player, team into ia, ta from public.party_players where party = p_party and lower(name) = lower(p_a);
  select player, team into ib, tb from public.party_players where party = p_party and lower(name) = lower(p_b);
  if ia is null or ib is null then return; end if;
  update public.party_players set team = tb where party = p_party and player = ia;
  update public.party_players set team = ta where party = p_party and player = ib;
end $$;

-- The host invites a friend (it shows on their menu).
create or replace function public.mined_party_invite(p_party uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); them uuid; p public.parties;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.parties where id = p_party and host = uid and state = 'lobby';
  if not found then raise exception 'Only the host can invite, before it starts'; end if;
  them := public.mined_player_id(p_name);
  if them is null or not exists (select 1 from public.friends
      where accepted and ((a = uid and b = them) or (a = them and b = uid))) then
    raise exception '% isn''t on your friends list', p_name;
  end if;
  insert into public.party_invites (party, player, from_name) values (p_party, them, p.host_name) on conflict do nothing;
end $$;

-- Leave a party's lobby (the host leaving closes it). Or the host takes someone out (p_name).
create or replace function public.mined_party_leave(p_party uuid, p_name text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.parties;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.parties where id = p_party;
  if not found then return; end if;
  if p_name is not null then
    if p.host <> uid or p.state <> 'lobby' then raise exception 'Only the host can do that, before it starts'; end if;
    delete from public.party_players where party = p_party and player = public.mined_player_id(p_name) and player <> uid;
    return;
  end if;
  if p.state = 'lobby' then
    if p.host = uid then update public.parties set state = 'cancelled' where id = p_party;
    else delete from public.party_players where party = p_party and player = uid; end if;
  elsif p.state in ('over', 'cancelled') then
    delete from public.party_players where party = p_party and player = uid;
  end if;
  -- (Mid-bracket you stay in it: your matches still need playing, or the host hands them on.)
end $$;

-- Make the live match for one bracket pairing (entrant a is seat 0; in 2v2, seats 0 and 1).
create or replace function public.mined_party_match(p public.parties, ea jsonb, eb jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare mid uuid; ra int; rb int; ids uuid[];
begin
  if p.kind = 'duo' then
    ids := array[(ea->'ids'->>0)::uuid, (ea->'ids'->>1)::uuid, (eb->'ids'->>0)::uuid, (eb->'ids'->>1)::uuid];
    insert into public.live_matches (mode, players, names, ratings, state, party, team)
    values (p.mode, ids,
            array(select coalesce((select name from public.party_players where party = p.id and player = x), 'Miner') from unnest(ids) with ordinality u(x, o) order by o),
            array(select coalesce((select (ranked->>'rating')::int from public.profiles where id = x), 1000) from unnest(ids) with ordinality u(x, o) order by o),
            'party', p.id, p.team)
    returning id into mid;
    return mid;
  end if;
  select coalesce((ranked->>'rating')::int, 1000) into ra from public.profiles where id = (ea->>'id')::uuid;
  select coalesce((ranked->>'rating')::int, 1000) into rb from public.profiles where id = (eb->>'id')::uuid;
  insert into public.live_matches (mode, players, names, ratings, state, party)
  values (p.mode, array[(ea->>'id')::uuid, (eb->>'id')::uuid], array[ea->>'name', eb->>'name'],
          array[coalesce(ra, 1000), coalesce(rb, 1000)], 'party', p.id)
  returning id into mid;
  return mid;
end $$;

-- Start: shuffle the players into a bracket (byes fill the spare places) and make round 1's matches.
create or replace function public.mined_party_start(p_party uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.parties; ents jsonb; n int; size int := 2;
  seeds int[] := array[1]; nxt int[]; s int; i int; r0 jsonb := '[]'::jsonb; a int; b int; m jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.parties where id = p_party and host = uid for update;
  if not found or p.state <> 'lobby' then raise exception 'Only the host can start it, once'; end if;
  if p.kind = 'duo' then
    -- Teams of two, as the lobby has them (anyone left on their own is paired up in order).
    select count(*) into n from public.party_players where party = p_party;
    if n < 4 then raise exception 'You need at least 4 miners for 2v2'; end if;
    if n % 2 = 1 then raise exception '2v2 needs an even number of miners'; end if;
    select jsonb_agg(jsonb_build_object('ids', jsonb_build_array(a_id, b_id), 'name', a_name || ' & ' || b_name) order by random())
      into ents
    from (select k, (array_agg(player order by o))[1] a_id, (array_agg(player order by o))[2] b_id,
                 (array_agg(name order by o))[1] a_name, (array_agg(name order by o))[2] b_name
          from (select player, name, row_number() over (order by team, joined_at) as o,
                       (row_number() over (order by team, joined_at) - 1) / 2 as k
                from public.party_players where party = p_party) x group by k) t;
    n := n / 2;
  else
    select jsonb_agg(jsonb_build_object('id', player, 'name', name) order by random()), count(*)
      into ents, n from public.party_players where party = p_party;
    if n < 2 then raise exception 'You need at least 2 miners'; end if;
  end if;
  while size < n loop size := size * 2; end loop;
  -- Bracket order for seeds 1..size (1 v size, 2 v size-1, ... spread out), so byes
  -- (seeds past n) always meet a player, never another bye.
  while cardinality(seeds) < size loop
    nxt := '{}';
    foreach s in array seeds loop nxt := nxt || s || (cardinality(seeds) * 2 + 1 - s); end loop;
    seeds := nxt;
  end loop;
  for i in 0 .. size / 2 - 1 loop
    a := seeds[2 * i + 1] - 1; b := seeds[2 * i + 2] - 1;   -- 0-based entrants; >= n is a bye
    m := jsonb_build_object('a', case when a < n then a end, 'b', case when b < n then b end, 'm', null, 'w', null, 's', null);
    if a < n and b < n then
      m := m || jsonb_build_object('m', public.mined_party_match(p, ents->a, ents->b), 'at', now());
    else
      m := m || jsonb_build_object('w', case when a < n then 0 else 1 end);
    end if;
    r0 := r0 || jsonb_build_array(m);
  end loop;
  update public.parties set state = 'playing', round = 0,
    bracket = jsonb_build_object('entrants', ents, 'rounds', jsonb_build_array(r0)) where id = p_party;
  delete from public.party_invites where party = p_party;
end $$;

-- Move the bracket on: finished matches get their winner; a finished round makes the next one.
create or replace function public.mined_party_step(p_party uuid) returns void
language plpgsql set search_path = '' as $$
declare p public.parties; rnd jsonb; m jsonb; lm public.live_matches; i int; changed boolean := false;
  nxt jsonb := '[]'::jsonb; wa int; wb int; ea int; eb int;
begin
  select * into p from public.parties where id = p_party and state = 'playing' for update skip locked;
  if not found then return; end if;
  rnd := p.bracket->'rounds'->p.round;
  for i in 0 .. jsonb_array_length(rnd) - 1 loop
    m := rnd->i;
    if m->>'m' is not null then
      select * into lm from public.live_matches where id = (m->>'m')::uuid;
      if found and lm.ref is not null then
        m := m || jsonb_build_object('s', lm.ref->'scores');
        if m->>'w' is null and lm.ref->>'phase' = 'over' and (lm.ref->>'winner')::int >= 0 then
          m := m || jsonb_build_object('w', (lm.ref->>'winner')::int);
        end if;
        if m is distinct from rnd->i then rnd := jsonb_set(rnd, array[i::text], m); changed := true; end if;
      end if;
    end if;
  end loop;
  if changed then p.bracket := jsonb_set(p.bracket, array['rounds', p.round::text], rnd); end if;
  if not exists (select 1 from jsonb_array_elements(rnd) x where x->>'w' is null) then
    if jsonb_array_length(rnd) = 1 then
      update public.parties set bracket = p.bracket, state = 'over' where id = p_party;
      return;
    end if;
    for i in 0 .. jsonb_array_length(rnd) / 2 - 1 loop
      wa := (rnd->(2 * i)->>'w')::int; wb := (rnd->(2 * i + 1)->>'w')::int;
      ea := (rnd->(2 * i)->>(case when wa = 0 then 'a' else 'b' end))::int;
      eb := (rnd->(2 * i + 1)->>(case when wb = 0 then 'a' else 'b' end))::int;
      nxt := nxt || jsonb_build_array(jsonb_build_object('a', ea, 'b', eb, 'w', null, 's', null, 'at', now(),
        'm', public.mined_party_match(p, p.bracket->'entrants'->ea, p.bracket->'entrants'->eb)));
    end loop;
    p.bracket := jsonb_set(p.bracket, '{rounds}', (p.bracket->'rounds') || jsonb_build_array(nxt));
    update public.parties set bracket = p.bracket, round = p.round + 1 where id = p_party;
  elsif changed then
    update public.parties set bracket = p.bracket where id = p_party;
  end if;
end $$;

-- The party as you may see it (call about every 2 seconds while you're in one; it
-- moves the bracket on). Null if you're not in it.
-- {"id", "code", "host", "mine" (you host), "mode", "state", "round",
--  "players": [{"name", "here", "me"}] (lobby), "friends_here": names,
--  "rounds": [[{"a", "b", "w", "s", "playing", "me", "stuck"}]] (names; null = bye),
--  "you": {"match", "seat", "rival": {"name", "rating"}, "mode"} when your match is on, "champion"}
create or replace function public.mined_party_state(p_party uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.parties; ents jsonb; me int; you jsonb := null; m jsonb;
  rounds jsonb := '[]'::jsonb; rj jsonb; r int; i int; lw jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.party_players set seen_at = now() where party = p_party and player = uid;
  if not found then return null; end if;
  perform public.mined_party_step(p_party);
  select * into p from public.parties where id = p_party;
  ents := coalesce(p.bracket->'entrants', '[]'::jsonb);
  select (x.ord - 1)::int into me from jsonb_array_elements(ents) with ordinality x(e, ord)
  where x.e->>'id' = uid::text or coalesce(x.e->'ids', '[]'::jsonb) ? uid::text;
  if p.bracket is not null then
    for r in 0 .. jsonb_array_length(p.bracket->'rounds') - 1 loop
      rj := '[]'::jsonb;
      for i in 0 .. jsonb_array_length(p.bracket->'rounds'->r) - 1 loop
        m := p.bracket->'rounds'->r->i;
        rj := rj || jsonb_build_array(jsonb_build_object(
          'a', ents->((m->>'a')::int)->>'name', 'b', ents->((m->>'b')::int)->>'name',
          'w', m->'w', 's', m->'s',
          'playing', m->>'m' is not null and m->>'w' is null,
          'me', me is not null and ((m->>'a')::int = me or (m->>'b')::int = me),
          'stuck', m->>'m' is not null and m->>'w' is null and (m->>'at')::timestamptz < now() - interval '2 minutes'));
        if p.state = 'playing' and r = p.round and m->>'w' is null and m->>'m' is not null and me is not null
           and ((m->>'a')::int = me or (m->>'b')::int = me) then
          if p.kind = 'duo' then   -- {"match", "seat" (0-3), "team", "mine": your team's name, "mate", "rival": {"name"}}
            select jsonb_build_object('match', lm.id, 'seat', s.k, 'team', lm.team, 'players', 4, 'mode', p.mode,
                     'mine', lm.names[(s.k / 2) * 2 + 1] || ' & ' || lm.names[(s.k / 2) * 2 + 2],
                     'mate', lm.names[(s.k # 1) + 1],
                     'rival', jsonb_build_object('name', lm.names[(1 - s.k / 2) * 2 + 1] || ' & ' || lm.names[(1 - s.k / 2) * 2 + 2], 'rating', 1000))
              into you
            from public.live_matches lm, lateral (select array_position(lm.players, uid) - 1 as k) s
            where lm.id = (m->>'m')::uuid;
          else
            you := public.mined_live_info((m->>'m')::uuid, uid) || jsonb_build_object('mode', p.mode);
          end if;
        end if;
      end loop;
      rounds := rounds || jsonb_build_array(rj);
    end loop;
  end if;
  if p.state = 'over' then
    lw := p.bracket->'rounds'->p.round->0;
    lw := ents->((lw->>(case when (lw->>'w')::int = 0 then 'a' else 'b' end))::int);
  end if;
  return jsonb_build_object(
    'id', p.id, 'code', p.code, 'host', p.host_name, 'mine', p.host = uid, 'mode', p.mode, 'state', p.state, 'round', p.round,
    'kind', p.kind, 'team', p.team,
    'players', coalesce((select jsonb_agg(jsonb_build_object('name', pp.name, 'here', pp.seen_at > now() - interval '10 seconds', 'me', pp.player = uid, 'team', pp.team) order by pp.team nulls first, pp.joined_at)
      from public.party_players pp where pp.party = p.id), '[]'::jsonb),
    'rounds', rounds, 'you', you, 'champion', lw->>'name');
end $$;

-- The host hands a stuck match (2 minutes and still not over) to one side: p_side 0 = a, 1 = b.
create or replace function public.mined_party_award(p_party uuid, p_slot int, p_side int) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.parties; m jsonb;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.parties where id = p_party and host = uid and state = 'playing' for update;
  if not found then raise exception 'Only the host can do that'; end if;
  m := p.bracket->'rounds'->p.round->p_slot;
  if m is null or m->>'w' is not null or m->>'m' is null or p_side not in (0, 1) then return; end if;
  if (m->>'at')::timestamptz > now() - interval '2 minutes' then raise exception 'Give them a couple of minutes first'; end if;
  update public.live_matches set state = 'cancelled' where id = (m->>'m')::uuid;
  update public.parties set bracket = jsonb_set(bracket, array['rounds', p.round::text, p_slot::text, 'w'], to_jsonb(p_side)) where id = p_party;
end $$;

-- What's waiting for you: the party you're in, and invites.
-- {"party": {"id", "code", "host", "state"} or null, "invites": [{"id", "from", "code"}]}
create or replace function public.mined_party_mine() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); cur uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.party_invites where created_at < now() - interval '2 hours';
  cur := public.mined_party_current(uid);
  return jsonb_build_object(
    'party', (select jsonb_build_object('id', p.id, 'code', p.code, 'host', p.host_name, 'state', p.state) from public.parties p where p.id = cur),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'from', i.from_name, 'code', p.code) order by i.created_at)
      from public.party_invites i join public.parties p on p.id = i.party
      where i.player = uid and p.state = 'lobby' and p.id is distinct from cur), '[]'::jsonb));
end $$;

revoke execute on function public.mined_party_current(uuid) from public, anon, authenticated;
revoke execute on function public.mined_party_match(public.parties, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.mined_party_step(uuid) from public, anon, authenticated;
revoke execute on function public.mined_party_host(text, text, text) from public, anon;
revoke execute on function public.mined_party_teams(uuid, text, text) from public, anon;
revoke execute on function public.mined_party_join(text, uuid) from public, anon;
revoke execute on function public.mined_party_invite(uuid, text) from public, anon;
revoke execute on function public.mined_party_leave(uuid, text) from public, anon;
revoke execute on function public.mined_party_start(uuid) from public, anon;
revoke execute on function public.mined_party_state(uuid) from public, anon;
revoke execute on function public.mined_party_award(uuid, int, int) from public, anon;
revoke execute on function public.mined_party_mine() from public, anon;
grant execute on function public.mined_party_host(text, text, text) to authenticated;
grant execute on function public.mined_party_teams(uuid, text, text) to authenticated;
grant execute on function public.mined_party_join(text, uuid) to authenticated;
grant execute on function public.mined_party_invite(uuid, text) to authenticated;
grant execute on function public.mined_party_leave(uuid, text) to authenticated;
grant execute on function public.mined_party_start(uuid) to authenticated;
grant execute on function public.mined_party_state(uuid) to authenticated;
grant execute on function public.mined_party_award(uuid, int, int) to authenticated;
grant execute on function public.mined_party_mine() to authenticated;
