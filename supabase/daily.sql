-- MINED: the Daily Mineshaft (the daily tournament).
--
-- Every signed-in miner gets one run a day at the same 7 prompts (the Daily 7).
-- The referee (supabase/functions/referee) runs it, so every answer is checked
-- on the server, and keeps it here. The leaderboard ranks finished runs by
-- score, then by how many veins they dug, then by who finished first.
-- A new day starts at midnight Eastern time.
--
-- Run after setup.sql, referee.sql, live.sql and friends.sql:
-- SQL Editor -> New query -> Run. Safe to run again.

create table if not exists public.daily_runs (
  day         int not null,                 -- days since 1 Jan 1970, Eastern time
  player      uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  ghost       uuid,                         -- whose run digs beside yours (the leader when you started)
  ghost_name  text,
  ref         jsonb,                        -- the referee's state of the run
  ver         int not null default 0,
  score       int not null default 0,
  veins       int not null default 0,
  finished_at timestamptz,                  -- null while the run is on
  created_at  timestamptz not null default now(),
  primary key (day, player)
);
create index if not exists daily_runs_board on public.daily_runs (day, score desc, veins desc, finished_at);

alter table public.daily_runs enable row level security;    -- no policies: only the referee and the function below
revoke all on table public.daily_runs from anon, authenticated;
grant select, insert, update, delete on table public.daily_runs to service_role;
-- The referee reads your miner name for the board when your run starts.
grant select on table public.profiles to service_role;

-- The leaderboard for a day (null = today). Anyone may look; signed in, you also
-- get your own place and your friends are marked.
-- {"day", "miners", "top": [{"rank", "name", "score", "veins", "me", "friend"}], "me": {...} or null,
--  "playing", "progress": {"at", "of"} or null, "yesterday": {"name", "score"} or null}
create or replace function public.mined_daily_board(p_day int default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  d int := coalesce(p_day, (extract(epoch from (now() at time zone 'America/Toronto')::date) / 86400)::int);
  res jsonb;
begin
  with ranked as (
    select r.player, r.name, r.score, r.veins,
           rank() over (order by r.score desc, r.veins desc, r.finished_at) as rk
    from public.daily_runs r
    where r.day = d and r.finished_at is not null
  ), pals as (
    select case when f.a = uid then f.b else f.a end as pal
    from public.friends f where uid is not null and f.accepted and (f.a = uid or f.b = uid)
  )
  select jsonb_build_object(
    'day', d,
    'miners', (select count(*) from ranked),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'score', score, 'veins', veins,
                       'me', player = uid, 'friend', player in (select pal from pals)) order by rk)
                     from (select * from ranked order by rk limit 25) t), '[]'::jsonb),
    'friends', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'name', name, 'score', score, 'veins', veins) order by rk)
                     from ranked where player in (select pal from pals) and rk > 25), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rk, 'name', name, 'score', score, 'veins', veins) from ranked where player = uid),
    'playing', exists (select 1 from public.daily_runs where day = d and player = uid and finished_at is null),
    -- Your run in progress, for the menu's CONTINUE button: which prompt it's on (1-based) of how many.
    'progress', (select jsonb_build_object('at', coalesce((r.ref->>'round')::int, 0) + 1,
                   'of', case when jsonb_typeof(r.ref->'prompts') = 'array' then jsonb_array_length(r.ref->'prompts') else 7 end)
                 from public.daily_runs r where r.day = d and r.player = uid and r.finished_at is null),
    'yesterday', (select jsonb_build_object('name', r.name, 'score', r.score) from public.daily_runs r
                  where r.day = d - 1 and r.finished_at is not null
                  order by r.score desc, r.veins desc, r.finished_at limit 1)
  ) into res;
  return res;
end $$;

revoke execute on function public.mined_daily_board(int) from public;
grant execute on function public.mined_daily_board(int) to anon, authenticated;
