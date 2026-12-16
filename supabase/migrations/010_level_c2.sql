-- Update 10: allow the new C2 level everywhere a level is stored.
-- Safe to run more than once.
do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'passport_stamps', 'game_progress', 'leaderboard_scores',
                           'writing_submissions', 'activity_progress', 'speaking_submissions', 'postcards']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I drop constraint if exists %I', t, t || '_level_check');
      execute format('alter table public.%I add constraint %I check (level in (''A2'',''B1'',''B2'',''C1'',''C2''))', t, t || '_level_check');
    end if;
  end loop;
end $$;
