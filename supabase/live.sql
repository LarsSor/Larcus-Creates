-- MINED: live 1v1 (Stage 3): matchmaking, and where the referee keeps each match.
--
-- A waiting list. While you search, the game checks in about once a second
-- (mined_queue). The server pairs you with someone waiting for the same kind of
-- match near your rating; the longer you wait, the wider the rating gap it
-- allows. If nobody turns up in 15 seconds, the game gives you an AI miner and
-- leaves the list (mined_queue_leave).
--
-- Run after setup.sql, shop_items.sql and referee.sql: SQL Editor -> New query -> Run.
-- Safe to run again.

create table if not exists public.queue (
  player    uuid primary key references auth.users (id) on delete cascade,
  mode      text not null,                       -- 'ranked', or the match settings for a casual match
  rating    int not null,
  joined_at timestamptz not null default now(),
  seen_at   timestamptz not null default now(),  -- last check-in: people who stop checking in drop off
  match_id  uuid                                 -- set when someone pairs with you
);
create index if not exists queue_mode on public.queue (mode, joined_at);

create table if not exists public.live_matches (
  id         uuid primary key default gen_random_uuid(),
  mode       text not null,
  players    uuid[] not null,    -- seat 0 waited first, seat 1 found them
  names      text[] not null,
  ratings    int[] not null,
  state      text not null default 'starting',
  created_at timestamptz not null default now()
);
create index if not exists live_matches_created on public.live_matches (created_at);
-- The referee (supabase/functions/referee) keeps the match here: prompts, clock, digs, scores.
-- "ver" goes up with every change, so two moves at the same instant can't overwrite each other.
alter table public.live_matches
  add column if not exists ref jsonb,
  add column if not exists ver int not null default 0;

alter table public.queue enable row level security;          -- no policies: only the functions below touch these
alter table public.live_matches enable row level security;
revoke all on table public.queue from anon, authenticated;
revoke all on table public.live_matches from anon, authenticated;
-- The referee (with the server's key) reads and saves matches. Newer projects don't grant this by themselves.
grant select, insert, update, delete on table public.live_matches to service_role;

-- What a player needs to know about their match: its id, their seat, and their rival.
create or replace function public.mined_live_info(p_match uuid, p_uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'match', m.id, 'mode', m.mode,
    'seat', case when m.players[1] = p_uid then 0 else 1 end,
    'rival', jsonb_build_object(
      'name', case when m.players[1] = p_uid then m.names[2] else m.names[1] end,
      'rating', case when m.players[1] = p_uid then m.ratings[2] else m.ratings[1] end))
  from public.live_matches m where m.id = p_match and p_uid = any (m.players);
$$;

-- Look for a rival (call about once a second while searching).
-- Returns {"waiting": true}, or your match: {"match", "seat", "rival": {"name", "rating"}}.
create or replace function public.mined_queue(p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  me public.profiles; q public.queue; o public.queue;
  r int; waited numeric; mid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_mode is null or p_mode !~ '^[A-Za-z0-9 &:_-]{1,60}$' then raise exception 'Unknown mode'; end if;
  select * into me from public.profiles where id = uid;
  if not found then raise exception 'No profile yet'; end if;
  r := coalesce((me.ranked->>'rating')::int, 1000);

  -- Tidy up: searchers who stopped checking in, and old matches nobody started.
  delete from public.queue where seen_at < now() - interval '6 seconds' and match_id is null;
  delete from public.queue where joined_at < now() - interval '2 minutes';
  delete from public.live_matches where state = 'starting' and created_at < now() - interval '10 minutes';
  delete from public.live_matches where created_at < now() - interval '2 days';

  select * into q from public.queue where player = uid for update;
  -- Someone already paired with you.
  if found and q.match_id is not null then
    delete from public.queue where player = uid;
    return public.mined_live_info(q.match_id, uid);
  end if;
  if found and q.mode <> p_mode then
    update public.queue set mode = p_mode, rating = r, joined_at = now() where player = uid returning * into q;
  end if;
  waited := coalesce(extract(epoch from now() - q.joined_at), 0);

  -- Anyone waiting for the same kind of match, close enough in rating? (Oldest first.)
  select * into o from public.queue
  where player <> uid and mode = p_mode and match_id is null and seen_at > now() - interval '6 seconds'
    and abs(rating - r) <= 150 + 25 * greatest(waited, extract(epoch from now() - joined_at))
  order by joined_at limit 1
  for update skip locked;

  if found then
    insert into public.live_matches (mode, players, names, ratings)
    values (p_mode, array[o.player, uid],
            array[coalesce((select name from public.profiles where id = o.player), 'Miner'), coalesce(me.name, 'Miner')],
            array[o.rating, r])
    returning id into mid;
    update public.queue set match_id = mid where player = o.player;
    delete from public.queue where player = uid;
    return public.mined_live_info(mid, uid);
  end if;

  insert into public.queue (player, mode, rating) values (uid, p_mode, r)
  on conflict (player) do update set seen_at = now();
  return jsonb_build_object('waiting', true, 'waited', round(waited));
end $$;

-- Stop searching. If someone paired with you at the very last moment, you get
-- that match instead ({"match", ...}); otherwise {"left": true}.
create or replace function public.mined_queue_leave() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); mid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  delete from public.queue where player = uid returning match_id into mid;
  if mid is not null then return public.mined_live_info(mid, uid); end if;
  return '{"left": true}'::jsonb;
end $$;

-- The match didn't start (the rival never showed up): forget it.
create or replace function public.mined_live_cancel(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.live_matches set state = 'cancelled' where id = p_match and uid = any (players) and state = 'starting';
end $$;

revoke execute on function public.mined_live_info(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.mined_queue(text) from public, anon;
revoke execute on function public.mined_queue_leave() from public, anon;
revoke execute on function public.mined_live_cancel(uuid) from public, anon;
grant execute on function public.mined_queue(text) to authenticated;
grant execute on function public.mined_queue_leave() to authenticated;
grant execute on function public.mined_live_cancel(uuid) to authenticated;
