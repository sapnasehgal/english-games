-- The Teaching Cove: update 24 (Jan 2, 2027): tutor accounts
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-23. Safe to run again.
--
-- HOW IT WORKS
-- • You make a tutor on the Teacher page (tab "Tutors"). A tutor is NEVER on your teachers list, so nothing of yours opens for them.
-- • The tutor gets a code. The family types it on my-tutor.html, reads what the tutor will see, and says yes.
--   Students who are old enough say yes themselves. If a parent signs, you check it first on the Teacher page.
-- • Then the tutor sees this student's nickname, avatar, level, progress and writing, and can correct the writing. Nothing else:
--   no email, real name, birthday, country, recordings, permission forms or Story Swap.
-- • The family, the tutor and you can end it at any time. From that second the tutor sees nothing.
-- Tutors have no rights on any table. Everything goes through the functions below, and each one checks the permission again.

-- ---------------------------------------------------------------- 1 · The tables (nobody can read them directly)
create table if not exists public.tutors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),   -- the name that families see
  active boolean not null default true,
  code text unique,                                                       -- the code for families
  agreed_version text, agreed_at timestamptz,                             -- the tutor's agreement
  added_on date not null default current_date
);
create table if not exists public.tutor_links (
  id bigint generated always as identity primary key,
  tutor_id uuid not null references public.tutors(user_id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('waiting', 'active', 'ended', 'refused')),
  signed_by text not null check (signed_by in ('parent', 'student')),
  signer_name text not null check (char_length(signer_name) between 3 and 120),
  relationship text check (relationship is null or char_length(relationship) <= 60),
  form_version text not null check (char_length(form_version) between 1 and 40),
  signed_at timestamptz not null default now(),
  started_at timestamptz, ended_at timestamptz,
  ended_by text check (ended_by is null or ended_by in ('family', 'tutor', 'teacher'))
);
create unique index if not exists tutor_links_one on public.tutor_links (student_id) where status in ('waiting', 'active');   -- one tutor at a time
create index if not exists tutor_links_tutor on public.tutor_links (tutor_id);
alter table public.tutors enable row level security;
alter table public.tutor_links enable row level security;
revoke all on public.tutors, public.tutor_links from public, anon, authenticated;

alter table public.writing_submissions add column if not exists reviewed_by text;   -- the tutor's name; empty = Dr. Sapna

-- ---------------------------------------------------------------- 2 · The two questions that every function asks
create or replace function public.is_tutor_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tutors t where t.user_id = p_user and t.active);
$$;
-- The tutor who may see this student now (empty = nobody). USA, 12 or younger: only with an approved permission form.
create or replace function public.tutor_of(p_student uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.tutor_id from public.tutor_links l join public.tutors t on t.user_id = l.tutor_id
   where l.student_id = p_student and l.status = 'active' and t.active and t.agreed_at is not null
     and not public.needs_us_form(p_student);
$$;
revoke all on function public.is_tutor_account(uuid) from public, anon, authenticated;
revoke all on function public.tutor_of(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 3 · For the tutor
create or replace function public.tutor_new_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    c := '';
    for i in 1..8 loop c := c || substr(abc, 1 + get_byte(uuid_send(gen_random_uuid()), 0) % 31, 1); end loop;
    exit when not exists (select 1 from public.tutors t where t.code = c);
  end loop;
  return c;
end $$;
revoke all on function public.tutor_new_code() from public, anon, authenticated;

create or replace function public.tutor_agree(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_tutor_account(auth.uid()) then raise exception 'Tutors only.'; end if;
  if coalesce(btrim(p_version), '') = '' or char_length(p_version) > 40 then raise exception 'The version is missing.'; end if;
  update public.tutors t set agreed_version = p_version, agreed_at = now(), code = coalesce(t.code, public.tutor_new_code()) where t.user_id = auth.uid();
end $$;

-- A new code: the old one stops working. Students who are already connected stay.
create or replace function public.tutor_change_code() returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not exists (select 1 from public.tutors t where t.user_id = auth.uid() and t.active and t.agreed_at is not null) then raise exception 'Tutors only.'; end if;
  c := public.tutor_new_code();
  update public.tutors t set code = c where t.user_id = auth.uid();
  return c;
end $$;

-- Everything on the tutor's page
create or replace function public.tutor_home() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.tutors; kids uuid[];
begin
  select * into t from public.tutors x where x.user_id = me and x.active;
  if not found then raise exception 'Tutors only.'; end if;
  if t.agreed_at is null then return jsonb_build_object('name', t.name, 'agreed', null); end if;
  select coalesce(array_agg(l.student_id), '{}') into kids from public.tutor_links l
   where l.tutor_id = me and l.status = 'active' and public.tutor_of(l.student_id) = me;
  return jsonb_build_object(
    'name', t.name, 'agreed', t.agreed_version, 'code', t.code,
    'waiting', (select count(*) from public.tutor_links l where l.tutor_id = me and l.status = 'waiting'),
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id, 'nickname', p.nickname, 'level', p.level, 'avatar', p.avatar, 'last_active_at', p.last_active_at,
          'since', (select l.started_at from public.tutor_links l where l.student_id = p.id and l.status = 'active')) order by lower(p.nickname)), '[]'::jsonb)
        from public.profiles p where p.id = any (kids)),
    'stamps', (select coalesce(jsonb_agg(jsonb_build_object('user_id', s.user_id, 'place_id', s.place_id, 'level', s.level, 'pct', s.pct, 'earned_on', s.earned_on)), '[]'::jsonb)
        from public.passport_stamps s where s.user_id = any (kids)),
    'acts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'place_id', a.place_id, 'level', a.level, 'activity', a.activity, 'pct', a.pct, 'done_on', a.done_on) order by a.done_on desc), '[]'::jsonb)
        from public.activity_progress a where a.user_id = any (kids)),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('user_id', g.user_id, 'game_id', g.game_id, 'level', g.level, 'best_score', g.best_score, 'rounds', g.rounds, 'last_played_at', g.last_played_at) order by g.last_played_at desc), '[]'::jsonb)
        from public.game_progress g where g.user_id = any (kids)),
    'writing', (select coalesce(jsonb_agg(to_jsonb(w) - 'share' - 'wall_status' - 'wall_at' order by w.created_at desc), '[]'::jsonb)
        from public.writing_submissions w where w.user_id = any (kids)));
end $$;

-- Correct a piece of writing: the same as on Dr. Sapna's page
create or replace function public.tutor_review(p_id bigint, p_status text, p_feedback text, p_corrected text, p_comments jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); w public.writing_submissions;
begin
  select * into w from public.writing_submissions x where x.id = p_id for update;
  if not found or me is null or public.tutor_of(w.user_id) is distinct from me then raise exception 'This is not one of your students.'; end if;
  if exists (select 1 from public.writing_submissions x where x.first_id = coalesce(w.first_id, w.id) and x.draft > w.draft) then
    raise exception 'The student has already written the next draft. Please reload the page.'; end if;
  if w.status = 'final' then
    if p_status is distinct from 'final' then raise exception 'This is already the final copy.'; end if;
    p_corrected := w.corrected_text; p_comments := w.comments;   -- a final copy only gets a last comment
  elsif p_status is null or p_status not in ('submitted', 'returned', 'approved') or (p_status = 'submitted' and w.status <> 'submitted') then
    raise exception 'Please choose what should happen with this draft.';
  end if;
  update public.writing_submissions x set status = p_status, feedback = nullif(btrim(p_feedback), ''), corrected_text = p_corrected,
         comments = case when jsonb_typeof(p_comments) = 'array' and jsonb_array_length(p_comments) > 0 then p_comments end,
         reviewed_by = (select t.name from public.tutors t where t.user_id = me)
   where x.id = p_id returning * into w;
  return to_jsonb(w) - 'share' - 'wall_status' - 'wall_at';
end $$;

create or replace function public.tutor_end(p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.tutor_links l set status = 'ended', ended_at = now(), ended_by = 'tutor'
   where l.tutor_id = auth.uid() and l.student_id = p_student and l.status in ('waiting', 'active');
  if not found then raise exception 'This is not one of your students.'; end if;
end $$;

-- ---------------------------------------------------------------- 4 · For the student and the family
create or replace function public.tutor_by_code(p_code text) returns public.tutors
language sql stable security definer set search_path = '' as $$
  select t from public.tutors t where t.active and t.agreed_at is not null and t.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;
revoke all on function public.tutor_by_code(text) from public, anon, authenticated;

-- Whose code is this? Only the name.
create or replace function public.tutor_check(p_code text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare t public.tutors;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  t := public.tutor_by_code(p_code);
  return t.name;   -- empty = no such code
end $$;

create or replace function public.tutor_accept(p_code text, p_signed_by text, p_signer_name text, p_relationship text, p_form_version text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.tutors; st text;
begin
  if me is null then raise exception 'Please log in first.'; end if;
  if public.is_teacher() or public.is_tutor_account(me) then raise exception 'This page is for students.'; end if;
  if not public.account_open() then raise exception 'This account is not open yet.'; end if;
  t := public.tutor_by_code(p_code);
  if t.user_id is null then raise exception 'no_code'; end if;
  if not exists (select 1 from public.profiles p where p.id = me and p.birth_year is not null and p.lives_in is not null) then raise exception 'no_birthday'; end if;
  if p_signed_by is null or p_signed_by not in ('parent', 'student') then raise exception 'Please say who gives permission.'; end if;
  if p_signed_by = 'student' and not public.can_sign_alone(me) then raise exception 'needs_parent'; end if;
  if public.needs_us_form(me) then raise exception 'needs_form'; end if;
  if exists (select 1 from public.tutor_links l where l.student_id = me and l.status in ('waiting', 'active')) then raise exception 'has_tutor'; end if;
  st := case when p_signed_by = 'student' then 'active' else 'waiting' end;
  insert into public.tutor_links (tutor_id, student_id, status, signed_by, signer_name, relationship, form_version, started_at)
  values (t.user_id, me, st, p_signed_by, btrim(coalesce(p_signer_name, '')), nullif(btrim(coalesce(p_relationship, '')), ''), coalesce(p_form_version, ''), case when st = 'active' then now() end);
  return public.my_tutor();
end $$;

create or replace function public.my_tutor() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', t.name, 'status', l.status, 'signer_name', l.signer_name, 'signed_by', l.signed_by, 'signed_at', l.signed_at)
    from public.tutor_links l join public.tutors t on t.user_id = l.tutor_id
   where l.student_id = (select auth.uid()) and l.status in ('waiting', 'active');
$$;

create or replace function public.tutor_stop() returns void
language sql security definer set search_path = '' as $$
  update public.tutor_links l set status = 'ended', ended_at = now(), ended_by = 'family'
   where l.student_id = (select auth.uid()) and l.status in ('waiting', 'active');
$$;

-- What may this account open? New: 'tutor' = the name of my tutor, 'is_tutor' = this is a tutor's account
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', public.is_member((select auth.uid())),
    'feedback', public.gets_feedback((select auth.uid())),
    'plan', coalesce((select a.plan from public.student_access a where a.user_id = (select auth.uid())), 'free'),
    'until', (select a.until from public.student_access a where a.user_id = (select auth.uid())),
    'waiting', coalesce((select a.waiting from public.student_access a where a.user_id = (select auth.uid())), false),
    'tutor', (select t.name from public.tutors t where t.user_id = public.tutor_of((select auth.uid()))),
    'is_tutor', public.is_tutor_account((select auth.uid())));
$$;

-- ---------------------------------------------------------------- 5 · Writing: a student with a tutor waits for the tutor
create or replace function public.writing_draft_allowed(p_first bigint, p_status text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.writing_submissions w
    where (w.id = p_first or w.first_id = p_first)
      and w.user_id = (select auth.uid())
      and (w.status = case when p_status = 'final' then 'approved' else 'returned' end
           or (p_status = 'final' and w.status in ('submitted', 'returned')
               and not public.gets_feedback((select auth.uid())) and public.tutor_of((select auth.uid())) is null))
  ) and not exists (
    select 1 from public.writing_submissions w
    where w.first_id = p_first and w.user_id = (select auth.uid()) and w.status = 'final'
  )
$$;
-- Students can't say who corrected their text
drop policy if exists "writing own rows insert" on public.writing_submissions;
create policy "writing own rows insert" on public.writing_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and feedback is null and corrected_text is null and comments is null and reviewed_by is null
    and share is null and wall_status is null and wall_at is null
    and (
      (first_id is null and draft = 1 and status = 'submitted')
      or (first_id is not null and draft > 1 and status in ('submitted', 'final')
          and public.writing_draft_allowed(first_id, status))
    )
  );
-- The date of the correction, as before. New: if Dr. Sapna corrects a text, it has her name again.
create or replace function public.writing_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback
     or new.corrected_text is distinct from old.corrected_text
     or new.status is distinct from old.status
     or new.comments is distinct from old.comments then
    new.feedback_at := now();
    if new.reviewed_by is not distinct from old.reviewed_by and (select auth.uid()) is not null
       and exists (select 1 from public.teachers t where t.user_id = (select auth.uid())) then new.reviewed_by := null; end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- 6 · For Dr. Sapna
create or replace function public.teacher_tutors() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  delete from public.tutor_links l where l.status in ('ended', 'refused') and coalesce(l.ended_at, l.signed_at) < now() - interval '1 year';   -- old permissions
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', t.user_id, 'name', t.name, 'active', t.active, 'email', u.email, 'agreed_version', t.agreed_version, 'agreed_at', t.agreed_at, 'added_on', t.added_on,
      'links', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'student_id', l.student_id, 'status', l.status, 'signed_by', l.signed_by, 'signer_name', l.signer_name,
            'relationship', l.relationship, 'form_version', l.form_version, 'signed_at', l.signed_at, 'started_at', l.started_at, 'ended_at', l.ended_at, 'ended_by', l.ended_by) order by l.signed_at desc), '[]'::jsonb)
          from public.tutor_links l where l.tutor_id = t.user_id)) order by t.active desc, lower(t.name)), '[]'::jsonb)
    from public.tutors t join auth.users u on u.id = t.user_id);
end $$;

-- Make a tutor (or change the name), and switch a tutor off: then all their students are disconnected
create or replace function public.teacher_set_tutor(p_email text, p_name text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid;
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  select u.id into who from auth.users u where lower(u.email) = lower(btrim(p_email));
  if who is null then raise exception 'There is no account with this email yet. First make it in Supabase: Authentication → Users → Add user.'; end if;
  if exists (select 1 from public.teachers t where t.user_id = who) then raise exception 'This is a teacher''s account.'; end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 60 then raise exception 'Please write the name that families will see.'; end if;
  if p_active and exists (select 1 from public.tutor_links l where l.student_id = who and l.status in ('waiting', 'active')) then
    raise exception 'This student has a tutor. A tutor needs an account of their own.'; end if;
  insert into public.tutors (user_id, name, active) values (who, btrim(p_name), p_active)
  on conflict (user_id) do update set name = excluded.name, active = excluded.active;
  if p_active then
    update public.profiles p set in_directory = false where p.id = who and p.in_directory;
  else
    update public.tutor_links l set status = 'ended', ended_at = now(), ended_by = 'teacher' where l.tutor_id = who and l.status in ('waiting', 'active');
  end if;
end $$;

-- A parent has signed: is it all right? Also: end a connection that is already active
create or replace function public.teacher_tutor_answer(p_link bigint, p_ok boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.tutor_links;
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  select * into l from public.tutor_links x where x.id = p_link for update;
  if not found or l.status not in ('waiting', 'active') then raise exception 'This connection has ended.'; end if;
  if p_ok then
    if public.needs_us_form(l.student_id) then raise exception 'This child is 12 or younger and lives in the USA: first approve the permission form.'; end if;
    update public.tutor_links x set status = 'active', started_at = coalesce(x.started_at, now()) where x.id = p_link;
  else
    update public.tutor_links x set status = case when l.status = 'waiting' then 'refused' else 'ended' end, ended_at = now(), ended_by = 'teacher' where x.id = p_link;
  end if;
end $$;

-- ---------------------------------------------------------------- 7 · Tutors are adults: not in the list of players, no Story Swap with students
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
     and ((p.in_directory and not public.needs_us_form(p.id) and not public.is_tutor_account(p.id)) or exists (select 1 from public.teachers t where t.user_id = p.id))
   order by 4 desc, lower(p.nickname);
$$;
create or replace function public.story_swap_no_tutors() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_tutor_account(new.a_id) or public.is_tutor_account(new.b_id) then raise exception 'Story Swap is only for students.'; end if;
  return new;
end $$;
revoke all on function public.story_swap_no_tutors() from public, anon, authenticated;
create or replace trigger story_swap_tutors before insert or update of a_id, b_id on public.story_swaps
  for each row execute function public.story_swap_no_tutors();

-- ---------------------------------------------------------------- 8 · Who can run what
do $$ declare f text; begin
  foreach f in array array['public.tutor_agree(text)', 'public.tutor_change_code()', 'public.tutor_home()', 'public.tutor_review(bigint, text, text, text, jsonb)', 'public.tutor_end(uuid)',
                           'public.tutor_check(text)', 'public.tutor_accept(text, text, text, text, text)', 'public.my_tutor()', 'public.tutor_stop()', 'public.my_access()',
                           'public.writing_draft_allowed(bigint, text)', 'public.cove_directory()',
                           'public.teacher_tutors()', 'public.teacher_set_tutor(text, text, boolean)', 'public.teacher_tutor_answer(bigint, boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
