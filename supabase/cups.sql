-- MINED: hosted tournaments (for friends).
--
-- A free-for-all on one mineshaft: a host picks the settings and invites up to
-- 15 friends. Everyone digs the same prompts, one run each, any time before the
-- tournament closes (1 hour, 1 day or 3 days after it's made). The referee
-- (supabase/functions/referee, action "cup") runs every run and keeps it here,
-- with the leader's finished run digging beside yours as a ghost. Standings
-- rank finished runs by score, then veins, then who finished first.
--
-- Free miners may host 3 tournaments a week.
-- The game only ever sees miner names, never account ids.
--
-- Run after setup.sql, referee.sql, live.sql and friends.sql:
-- SQL Editor -> New query -> Run. Safe to run again.

create table if not exists public.cups (
  id         uuid primary key default gen_random_uuid(),
  host       uuid not null references auth.users (id) on delete cascade,
  host_name  text not null,
  format     text not null default 'ffa',      -- 'ffa' (brackets and 2v2 to come)
  mode       text not null,                    -- the settings, e.g. 'normal:8:mixed:dig'
  prompts    jsonb,                            -- picked by the referee when the first miner starts
  state      text not null default 'open',     -- open | closed (the host ended it early)
  created_at timestamptz not null default now(),
  ends_at    timestamptz not null
);
create index if not exists cups_host on public.cups (host, created_at);

create table if not exists public.cup_players (
  cup         uuid not null references public.cups (id) on delete cascade,
  player      uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  ghost       uuid,                            -- whose run digs beside yours (the leader when you started)
  ghost_name  text,
  ref         jsonb,                           -- the referee's state of your run (null until you start)
  ver         int not null default 0,
  score       int not null default 0,
  veins       int not null default 0,
  finished_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (cup, player)
);
create index if not exists cup_players_player on public.cup_players (player);

alter table public.cups enable row level security;           -- no policies: only the referee and the functions below
alter table public.cup_players enable row level security;
revoke all on table public.cups from anon, authenticated;
revoke all on table public.cup_players from anon, authenticated;
grant select, insert, update, delete on table public.cups to service_role;
grant select, insert, update, delete on table public.cup_players to service_role;

-- Host a free-for-all. p_mode as in a friendly match ('normal:8:mixed:dig'),
-- p_names your friends' miner names (1 to 15), p_hours 1, 24 or 72.
-- Returns {"id"}.
create or replace function public.mined_cup_host(p_mode text, p_names text[], p_hours int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); me public.profiles; cid uuid; n text; them uuid; ids uuid[] := '{}';
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into me from public.profiles where id = uid;
  if not found or me.name is null then raise exception 'Pick a miner name first'; end if;
  if p_mode is null or p_mode !~ '^normal:(8|12|20):[A-Za-z &]{1,30}:(dig|classic)$' then raise exception 'Unknown settings'; end if;
  if p_hours is null or p_hours not in (1, 24, 72) then raise exception 'Pick how long it stays open'; end if;
  if p_names is null or cardinality(p_names) < 1 then raise exception 'Invite at least one friend'; end if;
  if cardinality(p_names) > 15 then raise exception 'Up to 15 friends'; end if;
  if (select count(*) from public.cups where host = uid and created_at > now() - interval '7 days') >= 3 then
    raise exception 'You''ve hosted 3 tournaments this week. More soon!';
  end if;
  foreach n in array p_names loop
    them := public.mined_player_id(n);
    if them is null or not exists (select 1 from public.friends
        where accepted and ((a = uid and b = them) or (a = them and b = uid))) then
      raise exception '% isn''t on your friends list', n;
    end if;
    if not them = any (ids) then ids := ids || them; end if;
  end loop;
  insert into public.cups (host, host_name, mode, ends_at)
  values (uid, me.name, p_mode, now() + make_interval(hours => p_hours)) returning id into cid;
  insert into public.cup_players (cup, player, name) values (cid, uid, me.name);
  insert into public.cup_players (cup, player, name)
  select cid, p.id, p.name from public.profiles p where p.id = any (ids) and p.name is not null;
  return jsonb_build_object('id', cid);
end $$;

-- Your tournaments: open ones, and ones that ended in the last 3 days.
-- {"left": hosts left this week, "cups": [{"id", "host", "mine", "mode", "ends_at", "open",
--   "members", "done", "leader": {"name", "score"} or null, "me": {"state": new|playing|done, "score", "rank"}}]}
create or replace function public.mined_cups() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.cups where ends_at < now() - interval '14 days';
  return jsonb_build_object(
    'left', greatest(0, 3 - (select count(*) from public.cups where host = uid and created_at > now() - interval '7 days')),
    'cups', coalesce((
      select jsonb_agg(x.j order by x.open desc, x.ends_at) from (
        select c.ends_at, (c.state = 'open' and c.ends_at > now()) as open, jsonb_build_object(
          'id', c.id, 'host', c.host_name, 'mine', c.host = uid, 'mode', c.mode, 'ends_at', c.ends_at,
          'open', c.state = 'open' and c.ends_at > now(),
          'members', (select count(*) from public.cup_players where cup = c.id),
          'done', (select count(*) from public.cup_players where cup = c.id and finished_at is not null),
          'leader', (select jsonb_build_object('name', l.name, 'score', l.score) from public.cup_players l
                     where l.cup = c.id and l.finished_at is not null order by l.score desc, l.veins desc, l.finished_at limit 1),
          'me', jsonb_build_object(
            'state', case when mp.finished_at is not null then 'done' when mp.ref is not null then 'playing' else 'new' end,
            'score', mp.score,
            'rank', case when mp.finished_at is not null then (select count(*) + 1 from public.cup_players o
                     where o.cup = c.id and o.finished_at is not null and (o.score > mp.score
                       or (o.score = mp.score and o.veins > mp.veins)
                       or (o.score = mp.score and o.veins = mp.veins and o.finished_at < mp.finished_at))) end)) as j
        from public.cup_players mp join public.cups c on c.id = mp.cup
        where mp.player = uid and c.ends_at > now() - interval '3 days'
      ) x), '[]'::jsonb));
end $$;

-- One tournament's standings (you must be in it).
-- {"id", "host", "mine", "mode", "ends_at", "open", "top": [{"rank", "name", "score", "veins", "me"}],
--  "waiting": [{"name", "playing", "me"}]}
create or replace function public.mined_cup_board(p_cup uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); c public.cups;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into c from public.cups where id = p_cup;
  if not found or not exists (select 1 from public.cup_players where cup = p_cup and player = uid) then
    return null;
  end if;
  return jsonb_build_object(
    'id', c.id, 'host', c.host_name, 'mine', c.host = uid, 'mode', c.mode, 'ends_at', c.ends_at,
    'open', c.state = 'open' and c.ends_at > now(),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'score', score, 'veins', veins, 'me', player = uid) order by rk)
      from (select p.player, p.name, p.score, p.veins, rank() over (order by p.score desc, p.veins desc, p.finished_at) as rk
            from public.cup_players p where p.cup = p_cup and p.finished_at is not null) t), '[]'::jsonb),
    'waiting', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'playing', p.ref is not null, 'me', p.player = uid) order by p.name)
      from public.cup_players p where p.cup = p_cup and p.finished_at is null), '[]'::jsonb));
end $$;

-- The host ends a tournament now: nobody new can start (runs already on can finish).
create or replace function public.mined_cup_close(p_cup uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.cups set state = 'closed' where id = p_cup and host = uid and state = 'open';
end $$;

revoke execute on function public.mined_cup_host(text, text[], int) from public, anon;
revoke execute on function public.mined_cups() from public, anon;
revoke execute on function public.mined_cup_board(uuid) from public, anon;
revoke execute on function public.mined_cup_close(uuid) from public, anon;
grant execute on function public.mined_cup_host(text, text[], int) to authenticated;
grant execute on function public.mined_cups() to authenticated;
grant execute on function public.mined_cup_board(uuid) to authenticated;
grant execute on function public.mined_cup_close(uuid) to authenticated;
