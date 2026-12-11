-- MINED: friends, who's online, and friendly 1v1 challenges.
--
-- Players find each other by miner name and send a friend request; once it's
-- accepted they're friends. While the game is open it checks in every few
-- seconds (mined_social), which keeps you "online" and brings any friend
-- requests and challenges. A challenge waits up to a minute; if your friend
-- accepts, a live match is made exactly like matchmaking does (live.sql) and
-- the referee runs it. Friendly matches are never ranked.
--
-- The game only ever sees miner names, never account ids.
--
-- Run after setup.sql, referee.sql and live.sql: SQL Editor -> New query -> Run.
-- Safe to run again.

create table if not exists public.friends (
  a          uuid not null references auth.users (id) on delete cascade,   -- who asked
  b          uuid not null references auth.users (id) on delete cascade,   -- who was asked
  accepted   boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
-- One friendship per pair, whoever asked.
create unique index if not exists friends_pair on public.friends (least(a, b), greatest(a, b));
create index if not exists friends_b on public.friends (b);

create table if not exists public.online (
  player  uuid primary key references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now()
);

create table if not exists public.challenges (
  id         uuid primary key default gen_random_uuid(),
  from_id    uuid not null references auth.users (id) on delete cascade,
  to_id      uuid not null references auth.users (id) on delete cascade,
  mode       text not null,
  state      text not null default 'waiting',   -- waiting | accepted | declined | cancelled | expired
  match_id   uuid,
  created_at timestamptz not null default now()
);
create index if not exists challenges_to on public.challenges (to_id, state);

alter table public.friends enable row level security;      -- no policies: only the functions below touch these
alter table public.online enable row level security;
alter table public.challenges enable row level security;
revoke all on table public.friends from anon, authenticated;
revoke all on table public.online from anon, authenticated;
revoke all on table public.challenges from anon, authenticated;

-- A miner's id from their name (any capitals), or null.
create or replace function public.mined_player_id(p_name text) returns uuid
language sql stable set search_path = '' as $$
  select id from public.profiles where lower(name) = lower(trim(p_name)) limit 1;
$$;

-- Miners whose name starts with what you typed (up to 8), and whether you're already friends.
create or replace function public.mined_find_players(p_q text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); q text := lower(trim(coalesce(p_q, '')));
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if length(q) < 2 then return '[]'::jsonb; end if;
  q := replace(replace(replace(q, '\', ''), '%', ''), '_', '\_');
  return coalesce((
    select jsonb_agg(jsonb_build_object('name', x.name, 'status', x.status) order by x.exact desc, x.name)
    from (
      select p.name, lower(p.name) = q as exact,
             case when f.accepted then 'friend' when f.a = uid then 'sent' when f.b = uid then 'received' end as status
      from public.profiles p
      left join public.friends f on (f.a = uid and f.b = p.id) or (f.b = uid and f.a = p.id)
      where p.id <> uid and p.name is not null and lower(p.name) like q || '%'
      order by lower(p.name) = q desc, p.name
      limit 8
    ) x), '[]'::jsonb);
end $$;

-- Send a friend request. If they already asked you, you're friends at once.
create or replace function public.mined_friend_request(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); them uuid; f public.friends;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  them := public.mined_player_id(p_name);
  if them is null then raise exception 'No miner with that name'; end if;
  if them = uid then raise exception 'That''s you!'; end if;
  select * into f from public.friends where (a = uid and b = them) or (a = them and b = uid);
  if found then
    if f.accepted then return '{"status": "friend"}'::jsonb; end if;
    if f.a = them then
      update public.friends set accepted = true where a = them and b = uid;
      return '{"status": "friend"}'::jsonb;
    end if;
    return '{"status": "sent"}'::jsonb;
  end if;
  if (select count(*) from public.friends where a = uid or b = uid) >= 200 then raise exception 'Your friends list is full'; end if;
  if (select count(*) from public.friends where a = uid and not accepted) >= 30 then raise exception 'Too many requests waiting for an answer'; end if;
  insert into public.friends (a, b) values (uid, them);
  return '{"status": "sent"}'::jsonb;
end $$;

-- Accept or decline a request someone sent you.
create or replace function public.mined_friend_answer(p_name text, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); them uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  them := public.mined_player_id(p_name);
  if them is null then return; end if;
  if p_accept then update public.friends set accepted = true where a = them and b = uid;
  else delete from public.friends where a = them and b = uid and not accepted; end if;
end $$;

-- Unfriend someone, or take back a request you sent.
create or replace function public.mined_friend_remove(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); them uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  them := public.mined_player_id(p_name);
  delete from public.friends where (a = uid and b = them) or (a = them and b = uid);
end $$;

-- Check in (call every few seconds while the game is open). Returns your
-- friends (and who's online), requests in both directions, and challenges
-- waiting for you.
create or replace function public.mined_social() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  insert into public.online (player) values (uid) on conflict (player) do update set seen_at = now();
  update public.challenges set state = 'expired' where state = 'waiting' and created_at < now() - interval '60 seconds';
  delete from public.challenges where created_at < now() - interval '1 day';
  return jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.name, 'online', coalesce(o.seen_at > now() - interval '25 seconds', false)) order by p.name)
      from public.friends f
      join public.profiles p on p.id = case when f.a = uid then f.b else f.a end
      left join public.online o on o.player = p.id
      where f.accepted and (f.a = uid or f.b = uid) and p.name is not null), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(p.name order by f.created_at) from public.friends f join public.profiles p on p.id = f.a
      where f.b = uid and not f.accepted and p.name is not null), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(p.name order by f.created_at) from public.friends f join public.profiles p on p.id = f.b
      where f.a = uid and not f.accepted and p.name is not null), '[]'::jsonb),
    'challenges', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'from', p.name, 'mode', c.mode) order by c.created_at)
      from public.challenges c join public.profiles p on p.id = c.from_id
      where c.to_id = uid and c.state = 'waiting'), '[]'::jsonb));
end $$;

-- Challenge a friend to a friendly live match. p_mode is the match settings,
-- e.g. 'normal:8:mixed:dig' (never ranked). Returns {"id"}.
create or replace function public.mined_challenge(p_name text, p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); them uuid; cid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_mode is null or p_mode !~ '^normal:(8|12|20):[A-Za-z &]{1,30}:(dig|classic)$' then raise exception 'Unknown mode'; end if;
  them := public.mined_player_id(p_name);
  if them is null or not exists (select 1 from public.friends
      where accepted and ((a = uid and b = them) or (a = them and b = uid))) then
    raise exception 'You can only challenge your friends';
  end if;
  update public.challenges set state = 'cancelled' where from_id = uid and state = 'waiting';
  insert into public.challenges (from_id, to_id, mode) values (uid, them, p_mode) returning id into cid;
  return jsonb_build_object('id', cid);
end $$;

-- The challenger checks back (about once a second): {"state"}, or once
-- accepted, the match: {"match", "seat", "rival"} as in live.sql.
create or replace function public.mined_challenge_status(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); c public.challenges;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into c from public.challenges where id = p_id and from_id = uid;
  if not found then return '{"state": "gone"}'::jsonb; end if;
  if c.state = 'waiting' and c.created_at < now() - interval '60 seconds' then
    update public.challenges set state = 'expired' where id = p_id;
    return '{"state": "expired"}'::jsonb;
  end if;
  if c.state = 'accepted' and c.match_id is not null then return public.mined_live_info(c.match_id, uid); end if;
  return jsonb_build_object('state', c.state);
end $$;

-- Answer a challenge. Accepting makes the live match and returns it
-- ({"match", "seat", "rival"}); declining returns {"state": "declined"}.
create or replace function public.mined_challenge_answer(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); c public.challenges; pf public.profiles; pt public.profiles; mid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into c from public.challenges where id = p_id and to_id = uid for update;
  if not found or c.state <> 'waiting' or c.created_at < now() - interval '60 seconds' then
    return '{"state": "gone"}'::jsonb;
  end if;
  if not p_accept then
    update public.challenges set state = 'declined' where id = p_id;
    return '{"state": "declined"}'::jsonb;
  end if;
  select * into pf from public.profiles where id = c.from_id;
  select * into pt from public.profiles where id = uid;
  insert into public.live_matches (mode, players, names, ratings)
  values (c.mode, array[c.from_id, uid], array[coalesce(pf.name, 'Miner'), coalesce(pt.name, 'Miner')],
          array[coalesce((pf.ranked->>'rating')::int, 1000), coalesce((pt.ranked->>'rating')::int, 1000)])
  returning id into mid;
  update public.challenges set state = 'accepted', match_id = mid where id = p_id;
  return public.mined_live_info(mid, uid);
end $$;

-- The challenger gives up waiting.
create or replace function public.mined_challenge_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in'; end if;
  update public.challenges set state = 'cancelled' where id = p_id and from_id = uid and state = 'waiting';
end $$;

revoke execute on function public.mined_player_id(text) from public, anon, authenticated;
revoke execute on function public.mined_find_players(text) from public, anon;
revoke execute on function public.mined_friend_request(text) from public, anon;
revoke execute on function public.mined_friend_answer(text, boolean) from public, anon;
revoke execute on function public.mined_friend_remove(text) from public, anon;
revoke execute on function public.mined_social() from public, anon;
revoke execute on function public.mined_challenge(text, text) from public, anon;
revoke execute on function public.mined_challenge_status(uuid) from public, anon;
revoke execute on function public.mined_challenge_answer(uuid, boolean) from public, anon;
revoke execute on function public.mined_challenge_cancel(uuid) from public, anon;
grant execute on function public.mined_find_players(text) to authenticated;
grant execute on function public.mined_friend_request(text) to authenticated;
grant execute on function public.mined_friend_answer(text, boolean) to authenticated;
grant execute on function public.mined_friend_remove(text) to authenticated;
grant execute on function public.mined_social() to authenticated;
grant execute on function public.mined_challenge(text, text) to authenticated;
grant execute on function public.mined_challenge_status(uuid) to authenticated;
grant execute on function public.mined_challenge_answer(uuid, boolean) to authenticated;
grant execute on function public.mined_challenge_cancel(uuid) to authenticated;
