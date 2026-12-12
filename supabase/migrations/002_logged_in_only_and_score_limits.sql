-- The Teaching Cove — update 2 (Dec 12, 2026)
-- Run this once in Supabase Dashboard → SQL Editor, after 001_initial.sql.
--
-- 1. Leaderboards and nicknames/avatars can only be seen by logged-in students
--    (before, anyone on the internet could read them).
-- 2. A score can only go up by a sensible amount at a time, so nobody can
--    give themselves 1,000,000 points from the browser console.

-- 1. Logged-in only
revoke select on public.public_profiles from anon;
revoke select on public.leaderboard_scores from anon;

drop policy if exists "public profiles visible" on public.public_profiles;
create policy "public profiles visible" on public.public_profiles
  for select to authenticated using (true);

drop policy if exists "leaderboard rows visible" on public.leaderboard_scores;
create policy "leaderboard rows visible" on public.leaderboard_scores
  for select to authenticated using (true);

-- 2. Score limits (one round in any game earns well under 400 points)
create or replace function public.check_leaderboard_points()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  max_step constant integer := 400;
  old_total integer := case when tg_op = 'UPDATE' then old.all_time_points else 0 end;
begin
  if new.all_time_points < old_total or new.all_time_points - old_total > max_step then
    raise exception 'Points change not allowed';
  end if;
  if new.weekly_points < 0 or new.weekly_points > new.all_time_points then
    raise exception 'Weekly points not allowed';
  end if;
  return new;
end;
$$;

drop trigger if exists check_leaderboard_points_trigger on public.leaderboard_scores;
create trigger check_leaderboard_points_trigger
before insert or update on public.leaderboard_scores
for each row execute function public.check_leaderboard_points();
