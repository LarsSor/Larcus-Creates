-- MINED: the server keeps the books (Stage 2, part A).
--
-- Before this, the game wrote your whole save (ores, items, rank) straight into
-- the database, so anyone could give themselves anything from the browser's
-- console. Now those live in their own columns that players can only read.
-- The only way to change them is through the functions below, which check
-- every purchase, smelt and match payout first.
--
-- Run shop_items.sql first, then paste this whole file into Supabase:
-- SQL Editor -> New query -> Run. Safe to run again.

do $$ begin
  if not exists (select 1 from public.shop_items) then
    raise exception 'Run supabase/shop_items.sql first: the server needs the price list.';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Ores, items, rank and Daily 7 get their own columns.
--    "data" keeps only what you're wearing (equip) and when it was saved.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists ores   int[] not null default '{15,6,2,0,0}' check (cardinality(ores) = 5 and 0 <= all (ores)),
  add column if not exists owned  text[] not null default '{}',
  add column if not exists ranked jsonb,
  add column if not exists daily  text not null default '';

-- Accounts made before this keep everything they had (read from the old save, once).
update public.profiles p set
  ores = array(select greatest(0, least(1000000, coalesce(floor((p.data->'ores'->>i)::numeric)::int, 0)))
               from generate_series(0, 4) i order by i),
  owned = array(select k from jsonb_object_keys(case when jsonb_typeof(p.data->'owned') = 'object' then p.data->'owned' else '{}' end) k),
  ranked = case when jsonb_typeof(p.data->'ranked') = 'object' then p.data->'ranked' end,
  daily = coalesce(p.data->>'daily', '')
where p.data ? 'ores';

-- What you wear must be free or bought. Anything else in "data" is thrown away.
create or replace function public.mined_clean_data() returns trigger
language plpgsql security definer set search_path = '' as $$
declare eq jsonb := '{}'; r record;
begin
  if jsonb_typeof(new.data->'equip') = 'object' then
    for r in select key, value from jsonb_each_text(new.data->'equip') loop
      if exists (select 1 from public.shop_items s
                 where s.cat = r.key and s.id = r.value and (s.tier is null or (r.key || ':' || r.value) = any (new.owned))) then
        eq := eq || jsonb_build_object(r.key, r.value);
      end if;
    end loop;
  end if;
  new.data := jsonb_build_object('equip', eq, 'savedAt', coalesce(new.data->'savedAt', '0'::jsonb));
  return new;
end $$;
drop trigger if exists mined_clean_data on public.profiles;
create trigger mined_clean_data before insert or update on public.profiles
  for each row execute function public.mined_clean_data();
update public.profiles set data = data;   -- tidy the old saves now

-- Players can read their own row, and change only their name and what they wear.
revoke all on table public.profiles from anon;
revoke insert, update, delete, truncate on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (name, data, updated_at) on table public.profiles to authenticated;
drop policy if exists "Players create their own profile" on public.profiles;   -- the server makes new rows (mined_join)

-- ---------------------------------------------------------------------------
-- 2. Match tickets: the server starts every signed-in match and pays it once.
-- ---------------------------------------------------------------------------
create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  player      uuid not null references auth.users (id) on delete cascade,
  mode        text not null check (mode in ('normal', 'ranked', 'daily')),
  local       boolean not null default false,   -- two players on one keyboard: no rival, no win bonus
  prompts     int not null check (prompts between 1 and 20),
  opp_rating  int,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  result      text,
  paid        int[]
);
create index if not exists matches_player_started on public.matches (player, started_at desc);
alter table public.matches enable row level security;   -- no policies: only the functions below touch it
revoke all on table public.matches from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. The functions the game calls. Each one works only on the caller's own row.
-- ---------------------------------------------------------------------------

-- Everything the game needs to know about you, in the shape js/cosmetics.js uses.
create or replace function public.mined_state(p public.profiles) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'ores', to_jsonb(p.ores),
    'owned', coalesce((select jsonb_object_agg(k, true) from unnest(p.owned) k), '{}'::jsonb),
    'ranked', p.ranked,
    'daily', p.daily,
    'equip', coalesce(p.data->'equip', '{}'::jsonb));
$$;

-- Sign-in: your account, made now if it's new. A brand-new account may bring a
-- guest's progress from this device, up to about 3 matches' worth (150 Coal,
-- counting each ore as 4 of the one below): items first, cheapest first, then ores.
create or replace function public.mined_join(guest jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  p public.profiles;
  start int[] := '{15,6,2,0,0}';
  o int[] := '{15,6,2,0,0}';
  own text[] := '{}';
  budget numeric := 150;
  it record; t int; g int; n int;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.profiles where id = uid;
  if found then return public.mined_state(p) || '{"created": false}'; end if;

  if jsonb_typeof(guest) = 'object' then
    for it in
      select s.cat, s.id, s.price * power(4, s.tier) as cost
      from public.shop_items s
      where s.tier is not null and guest->'owned'->>(s.cat || ':' || s.id) = 'true'
      order by cost
    loop
      exit when it.cost > budget;
      budget := budget - it.cost;
      own := own || (it.cat || ':' || it.id);
    end loop;
    for t in reverse 4..0 loop
      g := greatest(0, least(100000, coalesce(floor((guest->'ores'->>t)::numeric)::int, 0)));
      n := least(greatest(0, g - start[t + 1]), floor(budget / power(4, t))::int);
      o[t + 1] := least(g, start[t + 1]) + n;
      budget := budget - n * power(4, t);
    end loop;
  end if;

  insert into public.profiles (id, ores, owned, data)
  values (uid, o, own, jsonb_build_object('equip', coalesce(guest->'equip', '{}'::jsonb)))
  on conflict (id) do nothing;
  select * into p from public.profiles where id = uid;
  return public.mined_state(p) || '{"created": true}';
end $$;

-- The Trading Post: pay the price, get the item, put it on.
create or replace function public.mined_buy(p_cat text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); s public.shop_items; p public.profiles; k text := p_cat || ':' || p_id;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into s from public.shop_items where cat = p_cat and id = p_id;
  if not found then raise exception 'No such item'; end if;
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'No profile yet'; end if;
  if s.tier is not null and not (k = any (p.owned)) then
    if p.ores[s.tier + 1] < s.price then raise exception 'Not enough ore'; end if;
    p.ores[s.tier + 1] := p.ores[s.tier + 1] - s.price;
    p.owned := p.owned || k;
  end if;
  update public.profiles set ores = p.ores, owned = p.owned, updated_at = now(),
    data = data || jsonb_build_object('equip', coalesce(data->'equip', '{}'::jsonb) || jsonb_build_object(p_cat, p_id))
  where id = uid returning * into p;
  return public.mined_state(p);
end $$;

-- The smelter: 4 of one ore make 1 of the next.
create or replace function public.mined_smelt(p_tier int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.profiles;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_tier is null or p_tier < 0 or p_tier > 3 then raise exception 'Can''t smelt that'; end if;
  select * into p from public.profiles where id = uid for update;
  if not found then raise exception 'No profile yet'; end if;
  if p.ores[p_tier + 1] < 4 then raise exception 'Not enough ore'; end if;
  p.ores[p_tier + 1] := p.ores[p_tier + 1] - 4;
  p.ores[p_tier + 2] := p.ores[p_tier + 2] + 1;
  update public.profiles set ores = p.ores, updated_at = now() where id = uid returning * into p;
  return public.mined_state(p);
end $$;

-- A match begins. The server picks your rival's rating (near yours), so the
-- rating change and the win bonus can't be gamed. Returns the ticket.
drop function if exists public.mined_start_match(text, int);
create or replace function public.mined_start_match(p_mode text, p_prompts int, p_local boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); p public.profiles; me int; opp int; tid uuid;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  if p_mode not in ('normal', 'ranked', 'daily') then raise exception 'Unknown mode'; end if;
  if p_mode = 'ranked' then p_local := false; end if;
  if p_mode in ('ranked', 'daily') then p_prompts := 7; end if;
  if p_prompts not in (7, 8, 12, 20) then raise exception 'Unknown match length'; end if;
  if (select count(*) from public.matches where player = uid and started_at > now() - interval '1 hour') >= 120 then
    raise exception 'Too many matches. Take a breather!';
  end if;
  select * into p from public.profiles where id = uid;
  if not found then raise exception 'No profile yet'; end if;
  if not coalesce(p_local, false) then
    me := coalesce((p.ranked->>'rating')::int, 1000);
    opp := round(me + (random() - 0.5) * 120);
  end if;
  insert into public.matches (player, mode, local, prompts, opp_rating) values (uid, p_mode, coalesce(p_local, false), p_prompts, opp) returning id into tid;
  return jsonb_build_object('ticket', tid, 'opp_rating', opp);
end $$;

-- Ranks, the same as js/ranked.js: 0 = Coal III ... 14 = Diamond I, 15 = Obsidian.
create or replace function public.mined_rank_step(r int) returns int
language sql immutable set search_path = '' as $$ select greatest(0, least(15, floor((r - 600) / 100.0)::int)) $$;
-- The ore a rank pays out: Coal 0, Copper 1, Silver 2, Gold 3, Diamond and Obsidian 4.
create or replace function public.mined_rank_ore(s int) returns int
language sql immutable set search_path = '' as $$ select least(4, least(5, s / 3)) $$;

-- A match is over: pay it, once. answers = how many answers you cashed out
-- of each rarity (one ore each). The server adds the win bonus, the Daily 7
-- Gold and rank rewards itself, and moves your rating in ranked.
-- (Part B swaps this for a full re-check of every answer on the server.)
create or replace function public.mined_finish_match(p_ticket uuid, p_result text, p_margin int, p_answers int[], p_daily text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m public.matches; p public.profiles;
  pay int[] := '{0,0,0,0,0}'; rewards jsonb := '[]'; t int; total int := 0; day int; beat int;
  st jsonb; before int; games int; was_placing boolean; mm numeric; sc numeric; k int; d int; after int;
  peak int; s int; s_new int;
begin
  if uid is null then raise exception 'Not signed in'; end if;
  select * into m from public.matches where id = p_ticket and player = uid for update;
  if not found then raise exception 'No such match'; end if;
  if m.finished_at is not null then raise exception 'This match was already paid'; end if;
  if m.started_at < now() - interval '3 hours' then raise exception 'This match is too old to pay'; end if;
  if p_result not in ('win', 'loss', 'tie', 'forfeit') then raise exception 'Unknown result'; end if;
  if p_result = 'forfeit' and m.mode <> 'ranked' then raise exception 'Only ranked matches can be forfeited'; end if;
  select * into p from public.profiles where id = uid for update;

  if p_result <> 'forfeit' then
    -- Every prompt takes a few seconds to play, and pays at most one ore.
    if now() - m.started_at < make_interval(secs => 4 + 3 * m.prompts) then raise exception 'That match was impossibly fast'; end if;
    if p_answers is null or cardinality(p_answers) <> 5 then raise exception 'Bad answers'; end if;
    for t in 0..4 loop
      if p_answers[t + 1] is null or p_answers[t + 1] < 0 then raise exception 'Bad answers'; end if;
      total := total + p_answers[t + 1];
    end loop;
    if total > m.prompts then raise exception 'More answers than prompts'; end if;
    pay := p_answers;
    -- +1 ore for beating the rival: Copper, Silver or Gold, by how good the rival was.
    if p_result = 'win' and not m.local then
      beat := case when m.opp_rating >= 1500 then 3 when m.opp_rating >= 1100 then 2 else 1 end;
      pay[beat + 1] := pay[beat + 1] + 1;
    end if;
    -- +1 Gold for the first Daily 7 of the day (the day, as the game counts it, is within a day of ours).
    if m.mode = 'daily' and p_daily is not null and p_daily <> p.daily and p_daily ~ '^mined-daily-[0-9]+$' then
      day := substring(p_daily from 13)::int;
      if abs(day - floor(extract(epoch from now()) / 86400)) <= 1
         and (p.daily !~ '^mined-daily-[0-9]+$' or day > substring(p.daily from 13)::int) then
        pay[4] := pay[4] + 1;
        p.daily := p_daily;
      end if;
    end if;
  end if;

  -- Ranked: an Elo-style rating, the same sums as js/ranked.js.
  if m.mode = 'ranked' then
    st := coalesce(p.ranked, '{}'::jsonb);
    before := coalesce((st->>'rating')::int, 1000);
    games := coalesce((st->>'games')::int, 0);
    peak := coalesce((st->>'peak')::int, -1);
    was_placing := games < 5;
    mm := least(1, abs(greatest(-100 * m.prompts, least(100 * m.prompts, coalesce(p_margin, 0)))) / 300.0);
    sc := case p_result when 'win' then 0.75 + 0.25 * mm when 'tie' then 0.5 when 'forfeit' then 0 else 0.25 - 0.25 * mm end;
    k := case when was_placing then 64 else 30 end;
    d := round(k * (sc - 1 / (1 + power(10, (m.opp_rating - before) / 400.0))));
    if p_result = 'win' then d := greatest(d, 5); end if;
    if p_result in ('loss', 'forfeit') then d := least(d, -5); end if;
    after := greatest(100, before + d);
    games := games + 1;
    -- Ore for reaching a rank you've never reached before (no farming by dropping and climbing back).
    s_new := public.mined_rank_step(after);
    if games >= 5 and s_new > peak then
      if was_placing then
        rewards := rewards || jsonb_build_array(jsonb_build_array(public.mined_rank_ore(s_new), 2));
      else
        for s in peak + 1 .. s_new loop
          rewards := rewards || jsonb_build_array(jsonb_build_array(public.mined_rank_ore(s), case when s % 3 = 0 or s = 15 then 3 else 2 end));
        end loop;
      end if;
      peak := s_new;
    end if;
    for t in 0 .. jsonb_array_length(rewards) - 1 loop
      pay[(rewards->t->>0)::int + 1] := pay[(rewards->t->>0)::int + 1] + (rewards->t->>1)::int;
    end loop;
    p.ranked := jsonb_build_object(
      'rating', after, 'games', games, 'peak', peak,
      'wins', coalesce((st->>'wins')::int, 0) + (p_result = 'win')::int,
      'ties', coalesce((st->>'ties')::int, 0) + (p_result = 'tie')::int,
      'losses', coalesce((st->>'losses')::int, 0) + (p_result in ('loss', 'forfeit'))::int,
      'last', (select coalesce(jsonb_agg(x order by i), '[]'::jsonb) from (
                 select x, i from jsonb_array_elements(jsonb_build_array(jsonb_build_object('d', d, 'r', p_result))
                   || case when jsonb_typeof(st->'last') = 'array' then st->'last' else '[]'::jsonb end) with ordinality e(x, i)
                 order by i limit 10) q));
  end if;

  for t in 0..4 loop p.ores[t + 1] := p.ores[t + 1] + pay[t + 1]; end loop;
  update public.profiles set ores = p.ores, ranked = p.ranked, daily = p.daily, updated_at = now() where id = uid returning * into p;
  update public.matches set finished_at = now(), result = p_result, paid = pay where id = m.id;
  return public.mined_state(p) || jsonb_build_object('paid', to_jsonb(pay), 'rewards', rewards, 'delta', d);
end $$;

-- Only signed-in players may call these (and each acts only on its caller).
revoke execute on function public.mined_state(public.profiles) from public, anon, authenticated;
revoke execute on function public.mined_clean_data() from public, anon, authenticated;
revoke execute on function public.mined_join(jsonb) from public, anon;
revoke execute on function public.mined_buy(text, text) from public, anon;
revoke execute on function public.mined_smelt(int) from public, anon;
revoke execute on function public.mined_start_match(text, int, boolean) from public, anon;
revoke execute on function public.mined_finish_match(uuid, text, int, int[], text) from public, anon;
grant execute on function public.mined_join(jsonb) to authenticated;
grant execute on function public.mined_buy(text, text) to authenticated;
grant execute on function public.mined_smelt(int) to authenticated;
grant execute on function public.mined_start_match(text, int, boolean) to authenticated;
grant execute on function public.mined_finish_match(uuid, text, int, int[], text) to authenticated;
