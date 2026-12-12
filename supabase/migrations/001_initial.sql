-- The Teaching Cove — initial login, profile, passport and leaderboard schema
-- Run this once in Supabase Dashboard → SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  surname_initial text,
  nickname text not null,
  level text not null default 'A2' check (level in ('A2','B1','B2','C1')),
  nationality text[] not null default '{}',
  languages text[] not null default '{}',
  member_since date not null default current_date,
  favourite_animal text,
  dream_job text,
  favourite_food text,
  hobbies text,
  dream_place text,
  avatar jsonb not null default '{}'::jsonb,
  last_active_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.public_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  nickname text not null,
  level text not null,
  avatar jsonb not null default '{}'::jsonb,
  last_active_at timestamptz
);

create table if not exists public.passport_stamps (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  pct integer not null check (pct between 0 and 100),
  earned_on date not null default current_date,
  primary key (user_id, place_id, level)
);

create table if not exists public.game_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  best_score integer not null default 0,
  total_score integer not null default 0,
  rounds integer not null default 0,
  rounds_today integer not null default 0,
  rounds_today_date date,
  last_played_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id, level)
);

create table if not exists public.leaderboard_scores (
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null check (level in ('A2','B1','B2','C1')),
  week_start date not null,
  weekly_points integer not null default 0,
  all_time_points integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, level)
);

alter table public.profiles enable row level security;
alter table public.public_profiles enable row level security;
alter table public.passport_stamps enable row level security;
alter table public.game_progress enable row level security;
alter table public.leaderboard_scores enable row level security;

revoke all on public.profiles, public.public_profiles, public.passport_stamps, public.game_progress, public.leaderboard_scores from anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select, insert, update on public.passport_stamps to authenticated;
grant select, insert, update on public.game_progress to authenticated;
grant select on public.leaderboard_scores to anon, authenticated;
grant insert, update on public.leaderboard_scores to authenticated;

drop policy if exists "profiles own row" on public.profiles;
drop policy if exists "public profiles visible" on public.public_profiles;
drop policy if exists "passport own rows" on public.passport_stamps;
drop policy if exists "progress own rows" on public.game_progress;
drop policy if exists "leaderboard rows visible" on public.leaderboard_scores;
drop policy if exists "leaderboard own rows insert" on public.leaderboard_scores;
drop policy if exists "leaderboard own rows update" on public.leaderboard_scores;

create policy "profiles own row" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "public profiles visible" on public.public_profiles
  for select to anon, authenticated using (true);

create policy "passport own rows" on public.passport_stamps
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "progress own rows" on public.game_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "leaderboard rows visible" on public.leaderboard_scores
  for select to anon, authenticated using (true);

create policy "leaderboard own rows insert" on public.leaderboard_scores
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "leaderboard own rows update" on public.leaderboard_scores
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.sync_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.public_profiles (id, nickname, level, avatar, last_active_at)
  values (new.id, new.nickname, new.level, new.avatar, new.last_active_at)
  on conflict (id) do update set
    nickname = excluded.nickname,
    level = excluded.level,
    avatar = excluded.avatar,
    last_active_at = excluded.last_active_at;
  return new;
end;
$$;

revoke all on function public.sync_public_profile() from public, anon, authenticated;

drop trigger if exists sync_public_profile_trigger on public.profiles;
create trigger sync_public_profile_trigger
after insert or update on public.profiles
for each row execute function public.sync_public_profile();

create or replace function public.touch_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set last_active_at = now(), updated_at = now()
  where id = auth.uid();
  return new;
end;
$$;

revoke all on function public.touch_active() from public, anon, authenticated;
