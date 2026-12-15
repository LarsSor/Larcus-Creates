/*
  MINED - play statistics: which parts of the game get used.

  The game (js/stats.js) sends small anonymous events: a match started, a
  prompt finished, the shop opened. Each carries a random visit number that the
  browser forgets when the tab closes. No accounts, names, emails or typed
  answers are ever stored here.

  Run the whole file once: SQL Editor -> New query -> Run. It's safe to run again.

  Then look at the results any time with one of these (the last 90 days):
    select * from stats.days;         -- visits, how many played, and matches, day by day
    select * from stats.modes;        -- each mode: started, finished, walked out, played again
    select * from stats.setups;       -- casual settings: length, topic, rules
    select * from stats.prompts;      -- every prompt, the most troublesome first
    select * from stats.categories;   -- the same by category
    select * from stats.quits;        -- at which prompt people leave
    select * from stats.cancels;      -- gave up (or got stuck) before the match began
    select * from stats.features;     -- how many visits opened each panel
    select * from stats.shop;         -- what sells
*/

-- A schema of its own: the website's API can't see it, only the function below can write to it.
create schema if not exists stats;
revoke all on schema stats from public, anon, authenticated;

create table if not exists stats.events (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  visit   uuid not null,      -- random, forgotten when the tab closes
  event   text not null,      -- open, match_start, prompt, match_end, match_quit, shop_open...
  mode    text,               -- ranked, casual, daily, friend, party, cup, local
  rival   text,               -- player, bot, ghost, nobody, local
  topic   text,
  rules   text,               -- dig, classic, 2v2 relay, 2v2 combined
  count   int,                -- prompts in the match
  done    int,                -- prompts finished so far
  secs    int,
  prompt  text,
  cat     text,
  tier    int,                -- 0 Coal to 4 Diamond, -1 nothing
  digs    int,                -- good answers on this prompt
  misses  int,                -- answers that weren't in the mine (how many, never what)
  result  text,               -- win, loss, tie / banked, blank, cave-in / how they left
  item    text,
  signed  boolean             -- signed in or a guest (not who)
);
create index if not exists events_at on stats.events (at);
create index if not exists events_visit on stats.events (visit);
alter table stats.events enable row level security;   -- no policies

-- How many events came in each day, for the daily limit.
create table if not exists stats.daily_count (day date primary key, n int not null);
alter table stats.daily_count enable row level security;

-- The only way in. Keeps the known fields, cut to size, and ignores the rest.
-- Limits against spam: 40 events a call, 1,000 a visit, 20,000 a day in all.
create or replace function public.mined_track(p_visit uuid, p_events jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  k int;
begin
  if p_visit is null or p_events is null or jsonb_typeof(p_events) <> 'array' then return; end if;
  k := jsonb_array_length(p_events);
  if k < 1 or k > 40 then return; end if;
  if (select count(*) from stats.events where visit = p_visit) + k > 1000 then return; end if;

  insert into stats.daily_count as c (day, n) values ((now() at time zone 'America/Toronto')::date, k)
    on conflict (day) do update set n = c.n + excluded.n where c.n + excluded.n <= 20000;
  if not found then return; end if;

  insert into stats.events (visit, event, mode, rival, topic, rules, count, done, secs, prompt, cat, tier, digs, misses, result, item, signed)
  select p_visit, e->>'event',
    left(e->>'mode', 20), left(e->>'rival', 20), left(e->>'topic', 40), left(e->>'rules', 20),
    stats.num(e->'count'), stats.num(e->'done'), stats.num(e->'secs'),
    left(e->>'prompt', 120), left(e->>'cat', 40),
    stats.num(e->'tier'), stats.num(e->'digs'), stats.num(e->'misses'),
    left(e->>'result', 20), left(e->>'item', 60),
    case when jsonb_typeof(e->'signed') = 'boolean' then (e->>'signed')::boolean end
  from jsonb_array_elements(p_events) e
  where jsonb_typeof(e) = 'object' and e->>'event' ~ '^[a-z_]{2,24}$';
end $$;

-- A whole number from the game, or nothing if it isn't a sensible one.
create or replace function stats.num(v jsonb) returns int
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' then
    case when (v #>> '{}')::numeric between -1 and 100000 then round((v #>> '{}')::numeric)::int end end
$$;

revoke execute on function public.mined_track(uuid, jsonb) from public;
grant execute on function public.mined_track(uuid, jsonb) to anon, authenticated;

-- ---- The reports ----
create or replace view stats.recent as select * from stats.events where at > now() - interval '90 days';

create or replace view stats.days as
select (at at time zone 'America/Toronto')::date as day,
  count(distinct visit) as visits,
  count(distinct visit) filter (where event = 'match_start') as visits_that_played,
  round(100.0 * count(distinct visit) filter (where event = 'match_start') / count(distinct visit)) as played_pct,
  count(*) filter (where event = 'match_start') as matches_started,
  count(*) filter (where event = 'match_end') as matches_finished
from stats.recent group by 1 order by 1 desc;

create or replace view stats.modes as
select mode,
  count(*) filter (where event = 'match_start') as started,
  count(distinct visit) filter (where event = 'match_start') as visits,
  count(*) filter (where event = 'match_end') as finished,
  count(*) filter (where event = 'match_quit') as walked_out,
  round(100.0 * count(*) filter (where event = 'match_end')
    / nullif(count(*) filter (where event in ('match_end', 'match_quit')), 0)) as finished_pct,
  count(*) filter (where event = 'play_again') as played_again,
  count(*) filter (where event = 'match_start' and rival = 'player') as against_real_players,
  count(*) filter (where event = 'match_start' and not signed) as by_guests,
  round(avg(secs) filter (where event = 'match_end') / 60.0, 1) as avg_minutes
from stats.recent where mode is not null group by mode order by started desc;

create or replace view stats.setups as
select count as prompts, topic, rules, count(*) as started, count(distinct visit) as visits
from stats.recent where event = 'match_start' and mode in ('casual', 'local')
group by 1, 2, 3 order by started desc;

-- "Trouble" is how often a prompt ends with nothing. A lot of misses per play often means
-- good answers are missing from the list. Wait for 10 or more plays before judging one.
create or replace view stats.prompts as
select prompt, cat, count(*) as plays,
  round(100.0 * count(*) filter (where tier < 0) / count(*)) as trouble_pct,
  round(100.0 * count(*) filter (where result = 'blank') / count(*)) as blank_pct,
  round(avg(misses), 1) as misses_per_play,
  round(avg(digs), 1) as answers_per_play,
  round(avg(secs)) as avg_secs
from stats.recent where event = 'prompt' and prompt is not null
group by prompt, cat order by (count(*) >= 10) desc, trouble_pct desc, misses_per_play desc;

create or replace view stats.categories as
select cat, count(*) as plays,
  round(100.0 * count(*) filter (where tier < 0) / count(*)) as trouble_pct,
  round(100.0 * count(*) filter (where result = 'blank') / count(*)) as blank_pct,
  round(avg(misses), 1) as misses_per_play,
  round(avg(digs), 1) as answers_per_play
from stats.recent where event = 'prompt' and cat is not null group by cat order by trouble_pct desc;

create or replace view stats.quits as
select mode, count as prompts, done + 1 as left_during_prompt, count(*) as times,
  count(*) filter (where result = 'closed') as closed_the_tab
from stats.recent where event = 'match_quit' group by 1, 2, 3 order by times desc;

create or replace view stats.cancels as
select mode, result as why, count(*) as times, round(avg(secs)) as avg_secs_waited
from stats.recent where event = 'match_cancel' group by 1, 2 order by times desc;

create or replace view stats.features as
select event, count(distinct visit) as visits, count(*) as times,
  round(100.0 * count(distinct visit) / nullif((select count(distinct visit) from stats.recent), 0)) as pct_of_visits
from stats.recent where event in ('open', 'match_start', 'play_again', 'shop_open', 'shop_buy', 'shop_smelt', 'daily_open', 'cups_open', 'party_open', 'friends_open')
group by event order by visits desc;

create or replace view stats.shop as
select item, count(*) as bought, count(distinct visit) as visits
from stats.recent where event = 'shop_buy' group by item order by bought desc;

-- Views would otherwise be readable by whoever can reach the schema: nobody but you.
revoke all on all tables in schema stats from public, anon, authenticated;
revoke all on all functions in schema stats from public, anon, authenticated;
