-- MINED: the players table, for accounts and cloud saves (js/cloud.js).
-- Paste this whole file into Supabase: SQL Editor -> New query -> Run. Safe to run once.

-- One row per player. "data" holds ores, owned items, equipped items, rank and Daily 7 status.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text check (name ~ '^[A-Za-z0-9 _-]{2,14}$'),
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 32000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- No two miners share a name (ignoring capital letters).
create unique index if not exists profiles_name_unique on public.profiles (lower(name));

-- Lock it down: signed-in players may only see and change their own row.
alter table public.profiles enable row level security;
grant select, insert, update on table public.profiles to authenticated;

create policy "Players read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Players create their own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "Players update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
