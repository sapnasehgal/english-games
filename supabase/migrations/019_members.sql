-- The Teaching Cove: update 19 (Dec 25, 2026): members' lessons, "Gets my feedback", and sign-up with a parent's permission
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-18. Safe to run again.
--
-- Nothing changes for students when you run this: every account you have made is "my student" (everything open, with your feedback).
--
-- WHAT IT ADDS
-- 1 · student_access: one row per account.
--       plan 'student' = your own student · 'member' = a family with a pass (until = its last day) · 'free' = only the free lessons
--       feedback       = this student gets your corrections. Off = the student checks and finishes the writing alone.
-- 2 · content_files: the members' lessons and games. Only members can load them (used when the site moves to its own address).
--     content_open: how many lessons students can open in each city.
-- 3 · Writing: a student without your feedback may send the final copy after checking Draft 1. Talks: they stay on the device.
-- 4 · Sign-up: closed until you open it on the Teacher page. The database checks the age and who gave permission.

-- ---------------------------------------------------------------- 1 · Who may open what
create table if not exists public.student_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free',
  until date,                                   -- last day of a pass (empty = no end)
  feedback boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.student_access drop constraint if exists student_access_plan_ok;
alter table public.student_access add constraint student_access_plan_ok check (plan in ('student', 'member', 'free'));

alter table public.student_access enable row level security;
revoke all on public.student_access from anon, authenticated;
grant select, insert, update, delete on public.student_access to authenticated;
drop policy if exists "access own row" on public.student_access;
create policy "access own row" on public.student_access for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "teacher manages access" on public.student_access;
create policy "teacher manages access" on public.student_access for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- Every account that exists today is your own student
insert into public.student_access (user_id, plan, feedback)
select u.id, 'student', true from auth.users u
 where not exists (select 1 from public.teachers t where t.user_id = u.id)
on conflict (user_id) do nothing;

create or replace function public.cove_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Madrid')::date $$;

create or replace function public.is_member(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teachers t where t.user_id = p_user)
      or exists (select 1 from public.student_access a
                  where a.user_id = p_user and a.plan <> 'free' and (a.until is null or a.until >= public.cove_today()));
$$;
-- Does this student get Dr. Sapna's corrections? (no row = yes, so nothing gets lost)
create or replace function public.gets_feedback(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select a.feedback and (a.plan <> 'member' or a.until is null or a.until >= public.cove_today())
                     from public.student_access a where a.user_id = p_user), true);
$$;
revoke all on function public.is_member(uuid) from public, anon, authenticated;
revoke all on function public.gets_feedback(uuid) from public, anon, authenticated;

create or replace function public.my_feedback() returns boolean
language sql stable security definer set search_path = '' as $$ select public.gets_feedback((select auth.uid())) $$;
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', public.is_member((select auth.uid())),
    'feedback', public.gets_feedback((select auth.uid())),
    'plan', coalesce((select a.plan from public.student_access a where a.user_id = (select auth.uid())), 'free'),
    'until', (select a.until from public.student_access a where a.user_id = (select auth.uid())));
$$;

-- ---------------------------------------------------------------- 2 · The members' lessons and games
create table if not exists public.content_files (
  path text primary key check (path ~ '^(lessons/content/[a-z]+/[a-z0-9-]+|games/[a-z-]+/content/[a-z0-9]+)\.json$'),
  body jsonb not null,
  hash text not null,                           -- to see which files have changed
  updated_at timestamptz not null default now()
);
create table if not exists public.content_open (
  place_id text primary key,
  lessons smallint not null default 2 check (lessons between 1 and 9)
);
insert into public.content_open (place_id) values
  ('london'), ('newyork'), ('novascotia'), ('seoul'), ('singapore'), ('malta'), ('gibraltar'), ('jamaica')
on conflict (place_id) do nothing;

alter table public.content_files enable row level security;
alter table public.content_open enable row level security;
revoke all on public.content_files, public.content_open from anon, authenticated;
grant select, insert, update, delete on public.content_files, public.content_open to authenticated;
drop policy if exists "teacher manages content" on public.content_files;
create policy "teacher manages content" on public.content_files for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "teacher opens lessons" on public.content_open;
create policy "teacher opens lessons" on public.content_open for all to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- Students get files only through this function. For each path: {"body": …} or {"no": "members_only" | "not_open" | "missing"}
create or replace function public.content_get(p_paths text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); teacher boolean; member boolean; had_pass boolean;
  p text; f public.content_files; m text[]; n int; no text; res jsonb := '{}'::jsonb;
begin
  if me is null then raise exception 'Please log in first.'; end if;
  if coalesce(cardinality(p_paths), 0) > 60 then raise exception 'Too many files at once.'; end if;
  teacher := public.is_teacher();
  member := public.is_member(me);
  had_pass := exists (select 1 from public.student_access a where a.user_id = me and a.plan <> 'free');
  foreach p in array coalesce(p_paths, array[]::text[]) loop
    no := null;
    select * into f from public.content_files c where c.path = p;
    if not found then no := 'missing';
    elsif not teacher then
      m := regexp_match(p, '^lessons/content/([a-z]+)/(?:(grammar|writing|speaking)-)?(a2|b1|b2|c1|c2)(?:-([2-9]))?\.json$');
      if m is not null then
        n := coalesce(m[4]::int, 1);
        if n > coalesce((select o.lessons from public.content_open o where o.place_id = m[1]), 1) then no := 'not_open';
        elsif not member and not (had_pass and exists (
            -- a pass that has ended: what the student finished stays open (notebook, cards, Story Swap)
            select 1 from public.activity_progress a
             where a.user_id = me and a.place_id = m[1] and a.level = upper(m[3])
               and a.activity = coalesce(m[2], 'read') || case when n > 1 then '-' || n else '' end)) then no := 'members_only';
        end if;
      elsif not member then no := 'members_only';
      end if;
    end if;
    res := res || jsonb_build_object(p, case when no is null then jsonb_build_object('body', f.body) else jsonb_build_object('no', no) end);
  end loop;
  return res;
end $$;

-- The Story Wall shows the title of the writing task: now it comes from the database when the lesson file is there
create or replace function public.writing_wall()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(j order by at desc), '[]'::jsonb) from (
    select w.wall_at as at, jsonb_build_object(
      'id', w.id, 'place_id', w.place_id, 'level', w.level, 'at', w.wall_at, 'text', w.text, 'words', w.word_count,
      'lesson', l.n,
      'title', (select c.body->>'title' from public.content_files c
                 where c.path = 'lessons/content/' || w.place_id || '/writing-' || lower(w.level) || case when l.n > 1 then '-' || l.n else '' end || '.json'),
      'visibility', case v.r when 2 then 'public' else 'students' end,
      'nickname', p.nickname, 'avatar', p.avatar) as j
    from public.writing_submissions w
    join public.profiles p on p.id = w.user_id
    cross join lateral (select least(public.story_share_rank(w.share), public.story_share_rank(public.story_share_allowed(w.user_id))) as r) v
    cross join lateral (select coalesce((select case when f.notes->>'lesson' ~ '^[0-9]$' then (f.notes->>'lesson')::int end
                          from public.writing_submissions f where f.id = coalesce(w.first_id, w.id)), 1) as n) l
    where w.status = 'final' and w.wall_status = 'approved' and w.share in ('students', 'public')
      and (v.r = 2 or (v.r = 1 and (select auth.uid()) is not null))
    order by w.wall_at desc
    limit 300
  ) q;
$$;
revoke all on function public.writing_wall() from public;
grant execute on function public.writing_wall() to anon, authenticated;

-- ---------------------------------------------------------------- 3 · Writing and talks without corrections
-- As before: a new draft after "Send back", a final copy after "Final Draft".
-- New: without Dr. Sapna's feedback, the final copy may follow Draft 1 directly. And only ONE final copy for each piece.
create or replace function public.writing_draft_allowed(p_first bigint, p_status text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.writing_submissions w
    where (w.id = p_first or w.first_id = p_first)
      and w.user_id = (select auth.uid())
      and (w.status = case when p_status = 'final' then 'approved' else 'returned' end
           or (p_status = 'final' and w.status in ('submitted', 'returned') and not public.gets_feedback((select auth.uid()))))
  ) and not exists (
    select 1 from public.writing_submissions w
    where w.first_id = p_first and w.user_id = (select auth.uid()) and w.status = 'final'
  )
$$;
revoke all on function public.writing_draft_allowed(bigint, text) from public, anon;
grant execute on function public.writing_draft_allowed(bigint, text) to authenticated;

-- Talks are only sent by students who get feedback (nobody's voice is stored for nothing)
drop policy if exists "speaking own rows insert" on public.speaking_submissions;
create policy "speaking own rows insert" on public.speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and feedback is null and (select public.my_feedback())
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );
drop policy if exists "speaking upload own folder" on storage.objects;
create policy "speaking upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'speaking'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_feedback())
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );

-- ---------------------------------------------------------------- 4 · Sign-up with a parent's permission
create table if not exists public.site_switches (
  id boolean primary key default true check (id),      -- one row only
  signup_open boolean not null default false
);
insert into public.site_switches (id) values (true) on conflict (id) do nothing;
alter table public.site_switches enable row level security;
revoke all on public.site_switches from anon, authenticated;
grant select on public.site_switches to anon, authenticated;
grant update (signup_open) on public.site_switches to authenticated;
drop policy if exists "switches can be read" on public.site_switches;
create policy "switches can be read" on public.site_switches for select to anon, authenticated using (true);
drop policy if exists "teacher changes switches" on public.site_switches;
create policy "teacher changes switches" on public.site_switches for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- Who said yes to the account, and when
create table if not exists public.signups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  signed_by text not null check (signed_by in ('parent', 'student')),
  signer_name text not null check (char_length(signer_name) between 3 and 120),
  relationship text check (relationship is null or char_length(relationship) <= 60),
  form_version text not null check (char_length(form_version) <= 40),
  language text check (language is null or language in ('es', 'ca', 'en')),
  signed_at timestamptz not null default now()
);
alter table public.signups enable row level security;
revoke all on public.signups from anon, authenticated;
grant select on public.signups to authenticated;
drop policy if exists "signup own row" on public.signups;
create policy "signup own row" on public.signups for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_teacher()));

-- Sign-ups whose email was never confirmed (a typing mistake, for example) are deleted after a week.
-- Runs with every new sign-up, and when Dr. Sapna opens the Teacher page.
create or replace function public.tidy_signups() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u using public.signups g
  where g.user_id = u.id and u.email_confirmed_at is null and u.last_sign_in_at is null and u.created_at < now() - interval '7 days';
$$;

-- Runs for every new account.
--   • Made by Dr. Sapna in Supabase: her own student, everything open, with feedback. But as soon as families can sign up
--     (sign-up is open, or one family has already used it), every new account starts as a free one, so nobody gets the
--     members' lessons by accident. For her own student she then switches on "Gets my feedback" on the Teacher page.
--   • Made on join.html: checks the answers, then saves the profile, the permission and a free account.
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
  if home is null or home not in ('ES', 'US', 'other') then raise exception 'Please say where the student lives.'; end if;
  if lvl is null or lvl not in ('A2', 'B1', 'B2', 'C1', 'C2') then raise exception 'Please choose a level.'; end if;
  if char_length(nick) not between 2 and 16 then raise exception 'Please choose a nickname with 2 to 16 letters.'; end if;
  -- USA, 12 or younger: US law asks us to check first that it is a parent, so Dr. Sapna makes these accounts herself
  if home = 'US' and (make_date(y + 13, m, 1) + interval '1 month' - interval '1 day')::date > public.cove_today() then
    raise exception 'Please write to Dr. Sapna: she makes the accounts for children aged 12 or younger in the USA.'; end if;
  insert into public.profiles (id, nickname, level, birth_year, birth_month, lives_in) values (new.id, nick, lvl, y, m, home);
  if coalesce(s->>'signed_by', '') not in ('parent', 'student') then raise exception 'Please say who gives permission.'; end if;
  if s->>'signed_by' = 'student' and not public.can_sign_alone(new.id) then raise exception 'A parent or guardian needs to give permission.'; end if;
  insert into public.signups (user_id, signed_by, signer_name, relationship, form_version, language)
  values (new.id, s->>'signed_by', btrim(coalesce(s->>'signer_name', '')), nullif(btrim(coalesce(s->>'relationship', '')), ''), coalesce(s->>'form_version', ''),
          case when s->>'language' in ('es', 'ca', 'en') then s->>'language' end);
  insert into public.student_access (user_id, plan, feedback) values (new.id, 'free', false) on conflict (user_id) do nothing;
  -- Two small clean-ups. If one of them doesn't work, the family can still sign up.
  begin perform public.tidy_signups(); exception when others then raise warning 'tidy_signups: %', sqlerrm; end;
  begin   -- the answers are in the tables now: take them out of the login record
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'signup' where id = new.id;
  exception when others then raise warning 'signup answers stay in the login record: %', sqlerrm; end;
  return new;
end $$;
revoke all on function public.new_account() from public, anon, authenticated;
create or replace trigger cove_new_account after insert on auth.users for each row execute function public.new_account();

-- ---------------------------------------------------------------- Who can run what
do $$ declare f text; begin
  foreach f in array array['public.my_access()', 'public.my_feedback()', 'public.content_get(text[])', 'public.tidy_signups()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
