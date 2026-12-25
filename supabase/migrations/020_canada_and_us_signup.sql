-- The Teaching Cove: update 20 (Dec 25, 2026): Canada, and sign-up for children aged 12 or younger in the USA
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-19. Safe to run again.
--
-- WHAT IT DOES
-- 1 · "Where do you live?" = Spain ('ES'), Canada ('CA'), the USA ('US') or another country ('other').
--     Canada: a parent or guardian gives permission up to the age of 13, the same as in Spain and the USA.
--     (Quebec's law: under 14. Canada's federal privacy office: under 13. So 13 and under is right for the whole country.)
--     The same rule for the pages is in shared/cove-auth.js (signAge). Change both together.
-- 2 · USA, 12 or younger: a parent can now sign up like everybody else. The account WAITS until you open it on the Teacher page,
--     after a second email to the parent. US law (COPPA, 16 CFR 312.5) accepts this, as long as other people can't read what the
--     child writes. So for these children, Story Swap and "Meet Other Players" stay closed until a parent has signed the
--     permission form and you have approved it. (The Story Wall already works like this.)
-- Nothing changes for your own students, and no saved answer is touched.

-- ---------------------------------------------------------------- 1 · Canada
alter table public.profiles drop constraint if exists profiles_lives_in_ok;
alter table public.profiles add constraint profiles_lives_in_ok check (lives_in is null or lives_in in ('ES', 'CA', 'US', 'other'));

-- Old enough to give permission without a parent? (counted from the LAST day of the birth month, so never too early)
create or replace function public.can_sign_alone(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (make_date(p.birth_year + case when p.lives_in in ('ES', 'CA', 'US') then 14 else 16 end, p.birth_month, 1)
            + interval '1 month' - interval '1 day')::date <= current_date
      from public.profiles p
     where p.id = p_user and p.birth_year is not null and p.birth_month is not null), false);
$$;
revoke all on function public.can_sign_alone(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 2 · USA, 12 or younger
alter table public.student_access add column if not exists waiting boolean not null default false;   -- true = waits for your OK
alter table public.signups add column if not exists confirmed_at timestamptz;                        -- when you opened the account

create or replace function public.us_child(p_home text, p_year int, p_month int) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_home = 'US' and (make_date(p_year + 13, p_month, 1) + interval '1 month' - interval '1 day')::date > public.cove_today(), false);
$$;
-- Must a parent sign the permission form before other people can read what this child writes?
create or replace function public.needs_us_form(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = p_user and public.us_child(p.lives_in, p.birth_year, p.birth_month))
     and not exists (select 1 from public.speaking_consent c where c.user_id = p_user and c.approved);
$$;
revoke all on function public.us_child(text, int, int) from public, anon, authenticated;
revoke all on function public.needs_us_form(uuid) from public, anon, authenticated;

create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', public.is_member((select auth.uid())),
    'feedback', public.gets_feedback((select auth.uid())),
    'plan', coalesce((select a.plan from public.student_access a where a.user_id = (select auth.uid())), 'free'),
    'until', (select a.until from public.student_access a where a.user_id = (select auth.uid())),
    'waiting', coalesce((select a.waiting from public.student_access a where a.user_id = (select auth.uid())), false));
$$;

-- While an account waits, nothing is saved for it
create or replace function public.account_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.student_access a where a.user_id = (select auth.uid()) and a.waiting);
$$;
do $$ declare t text; begin
  foreach t in array array['profiles', 'passport_stamps', 'activity_progress', 'game_progress', 'leaderboard_scores', 'writing_submissions',
                           'speaking_consent', 'speaking_submissions', 'postcards', 'vocab_notebooks'] loop
    execute format('drop policy if exists "open accounts add" on public.%I', t);
    execute format('create policy "open accounts add" on public.%I as restrictive for insert to authenticated with check ((select public.account_open()))', t);
    execute format('drop policy if exists "open accounts change" on public.%I', t);
    execute format('create policy "open accounts change" on public.%I as restrictive for update to authenticated using ((select public.account_open()))', t);
  end loop;
end $$;

-- Story Swap: the partner reads the text, so these children need the permission form first
create or replace function public.story_swap_us_check() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.needs_us_form(new.a_id) or public.needs_us_form(new.b_id) then
    if tg_op = 'INSERT' then raise exception 'A parent or guardian needs to fill in the permission form first.'; end if;
    if (new.a_id is distinct from old.a_id and public.needs_us_form(new.a_id)) or (new.b_id is distinct from old.b_id and public.needs_us_form(new.b_id)) then
      raise exception 'A parent or guardian needs to fill in the permission form first.'; end if;
  end if;
  return new;
end $$;
revoke all on function public.story_swap_us_check() from public, anon, authenticated;
create or replace trigger story_swap_us before insert or update of a_id, b_id on public.story_swaps
  for each row execute function public.story_swap_us_check();

-- "Meet Other Players": the same as before, without these children
create or replace function public.cove_directory()
returns table (id uuid, nickname text, avatar jsonb, teacher boolean, on_map boolean, details jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, p.avatar,
         exists (select 1 from public.teachers t where t.user_id = p.id) as teacher,
         coalesce(p.last_active_at > now() - interval '60 days', false) as on_map,
         (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
            from jsonb_each(to_jsonb(p)) e
           where e.key = any (p.directory_fields)
             and e.key in ('level', 'nationality', 'languages', 'member_since', 'favourite_animal',
                           'dream_job', 'favourite_food', 'hobbies', 'dream_place', 'blurb')) as details
    from public.profiles p
   where (select auth.uid()) is not null
     and ((p.in_directory and not public.needs_us_form(p.id)) or exists (select 1 from public.teachers t where t.user_id = p.id))
   order by 4 desc, lower(p.nickname);
$$;

-- The Teacher page: which accounts wait for your OK?
create or replace function public.teacher_waiting() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', a.user_id, 'email', u.email, 'confirmed', u.email_confirmed_at is not null,
      'nickname', p.nickname, 'level', p.level, 'birth_year', p.birth_year, 'birth_month', p.birth_month, 'lives_in', p.lives_in,
      'signer_name', g.signer_name, 'relationship', g.relationship, 'language', g.language, 'signed_at', g.signed_at) order by g.signed_at), '[]'::jsonb)
    from public.student_access a
    join auth.users u on u.id = a.user_id
    join public.profiles p on p.id = a.user_id
    left join public.signups g on g.user_id = a.user_id
   where a.waiting);
end $$;
-- true = "I've sent the second email, open the account" · false = "it wasn't a parent, delete it"
create or replace function public.teacher_answer(p_user uuid, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  if not exists (select 1 from public.student_access a where a.user_id = p_user and a.waiting) then raise exception 'This account is not waiting any more.'; end if;
  if p_ok then
    if not exists (select 1 from auth.users u where u.id = p_user and u.email_confirmed_at is not null) then
      raise exception 'The parent has not clicked the link in the first email yet.'; end if;
    update public.student_access set waiting = false, updated_at = now() where user_id = p_user;
    update public.signups set confirmed_at = now() where user_id = p_user;
  else
    delete from auth.users where id = p_user;
  end if;
end $$;
do $$ declare f text; begin
  foreach f in array array['public.my_access()', 'public.account_open()', 'public.cove_directory()', 'public.teacher_waiting()', 'public.teacher_answer(uuid, boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Clean-up: a sign-up without a click in the email goes after 7 days (as before), an account that you never opened after 30 days
create or replace function public.tidy_signups() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u using public.signups g
  where g.user_id = u.id
    and ((u.email_confirmed_at is null and u.last_sign_in_at is null and u.created_at < now() - interval '7 days')
      or (u.created_at < now() - interval '30 days' and exists (select 1 from public.student_access a where a.user_id = u.id and a.waiting)));
$$;

-- Runs for every new account: the same as in update 19, with Canada, and with "waiting" for children aged 12 or younger in the USA
create or replace function public.new_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  s jsonb := new.raw_user_meta_data->'signup';
  is_open boolean := coalesce((select x.signup_open from public.site_switches x), false);
  hers boolean := not is_open and not exists (select 1 from public.signups);
  y int; m int; home text; nick text; lvl text;
begin
  if s is null or jsonb_typeof(s) <> 'object' then
    insert into public.student_access (user_id, plan, feedback)
    values (new.id, case when hers then 'student' else 'free' end, hers) on conflict (user_id) do nothing;
    return new;
  end if;
  if not is_open then raise exception 'Sign-up is not open yet.'; end if;
  if coalesce(s->>'birth_year', '') !~ '^\d{4}$' or coalesce(s->>'birth_month', '') !~ '^\d{1,2}$' then raise exception 'The birthday is missing.'; end if;
  y := (s->>'birth_year')::int; m := (s->>'birth_month')::int;
  home := s->>'lives_in'; nick := btrim(coalesce(s->>'nickname', '')); lvl := s->>'level';
  if m not between 1 and 12 or y not between 1900 and extract(year from public.cove_today())::int - 3 then raise exception 'Please check the birthday.'; end if;
  if home is null or home not in ('ES', 'CA', 'US', 'other') then raise exception 'Please say where the student lives.'; end if;
  if lvl is null or lvl not in ('A2', 'B1', 'B2', 'C1', 'C2') then raise exception 'Please choose a level.'; end if;
  if char_length(nick) not between 2 and 16 then raise exception 'Please choose a nickname with 2 to 16 letters.'; end if;
  insert into public.profiles (id, nickname, level, birth_year, birth_month, lives_in) values (new.id, nick, lvl, y, m, home);
  if coalesce(s->>'signed_by', '') not in ('parent', 'student') then raise exception 'Please say who gives permission.'; end if;
  if s->>'signed_by' = 'student' and not public.can_sign_alone(new.id) then raise exception 'A parent or guardian needs to give permission.'; end if;
  insert into public.signups (user_id, signed_by, signer_name, relationship, form_version, language)
  values (new.id, s->>'signed_by', btrim(coalesce(s->>'signer_name', '')), nullif(btrim(coalesce(s->>'relationship', '')), ''), coalesce(s->>'form_version', ''),
          case when s->>'language' in ('es', 'ca', 'en') then s->>'language' end);
  -- USA, 12 or younger: the account waits until Dr. Sapna has confirmed the permission with a second email
  insert into public.student_access (user_id, plan, feedback, waiting) values (new.id, 'free', false, public.us_child(home, y, m)) on conflict (user_id) do nothing;
  -- Two small clean-ups. If one of them doesn't work, the family can still sign up.
  begin perform public.tidy_signups(); exception when others then raise warning 'tidy_signups: %', sqlerrm; end;
  begin   -- the answers are in the tables now: take them out of the login record
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'signup' where id = new.id;
  exception when others then raise warning 'signup answers stay in the login record: %', sqlerrm; end;
  return new;
end $$;
revoke all on function public.new_account() from public, anon, authenticated;
