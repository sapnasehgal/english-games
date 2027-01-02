-- The Teaching Cove: update 26 (Jan 2, 2027): a tutor may listen to talks and give feedback, if the family says yes to it
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-25. Safe to run again.
--
-- • The family answers a separate question on my-tutor.html (tutor_links.talks). Without a yes, nothing changes: talks go only to Dr. Sapna.
-- • The tutor hears only talks that were sent AFTER the connection started, and only while the permission form says yes to recordings.
-- • The family can stop it at any time on my-tutor.html. To say yes again, somebody has to sign again.

alter table public.tutor_links add column if not exists talks boolean not null default false;
alter table public.speaking_submissions add column if not exists reviewed_by text;   -- the tutor's name; empty = Dr. Sapna

-- Who marks a talk that this student sent at this moment? Empty = no tutor.
create or replace function public.tutor_hears(p_student uuid, p_sent timestamptz) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.tutor_id from public.tutor_links l
   where l.student_id = p_student and l.status = 'active' and l.talks and p_sent >= l.started_at
     and l.tutor_id = public.tutor_of(p_student)
     and exists (select 1 from public.speaking_consent c where c.user_id = p_student and c.approved and c.recordings);
$$;
revoke all on function public.tutor_hears(uuid, timestamptz) from public, anon, authenticated;

-- ---------------------------------------------------------------- 1 · Sending and listening
-- Talks are sent only if somebody is there to listen: Dr. Sapna (feedback on) or the student's tutor
create or replace function public.may_send_talks() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.gets_feedback((select auth.uid())) or public.tutor_hears((select auth.uid()), now()) is not null;
$$;
drop policy if exists "speaking own rows insert" on public.speaking_submissions;
create policy "speaking own rows insert" on public.speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and feedback is null and reviewed_by is null and (select public.may_send_talks())
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );
drop policy if exists "speaking upload own folder" on storage.objects;
create policy "speaking upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'speaking'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.may_send_talks())
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );
-- The tutor can play a recording only if it belongs to a talk that this tutor marks (and lies in that student's own folder)
create or replace function public.tutor_may_play(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.speaking_submissions s
   where s.audio_path = p_name and split_part(p_name, '/', 1) = s.user_id::text
     and public.tutor_hears(s.user_id, s.created_at) = (select auth.uid()));
$$;
drop policy if exists "speaking read by the tutor" on storage.objects;
create policy "speaking read by the tutor" on storage.objects
  for select to authenticated using (bucket_id = 'speaking' and public.tutor_may_play(name));

-- ---------------------------------------------------------------- 2 · The tutor's feedback
create or replace function public.tutor_talk_feedback(p_id bigint, p_feedback text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.speaking_submissions;
begin
  select * into s from public.speaking_submissions x where x.id = p_id for update;
  if not found or me is null or public.tutor_hears(s.user_id, s.created_at) is distinct from me then raise exception 'This is not one of your students'' talks.'; end if;
  update public.speaking_submissions x set feedback = nullif(btrim(p_feedback), ''), reviewed_by = (select t.name from public.tutors t where t.user_id = me)
   where x.id = p_id returning * into s;
  return jsonb_build_object('feedback', s.feedback, 'feedback_at', s.feedback_at, 'reviewed_by', s.reviewed_by);
end $$;
-- As in update 21. New: if Dr. Sapna writes the feedback, it has her name again.
create or replace function public.speaking_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback then
    new.feedback_at := case when coalesce(btrim(new.feedback), '') = '' then null else now() end;
    if exists (select 1 from public.teachers t where t.user_id = (select auth.uid())) then new.reviewed_by := null; end if;
  end if;
  return new;
end $$;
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
          'since', (select l.started_at from public.tutor_links l where l.student_id = p.id and l.status = 'active'),
          'talks', (select l.talks from public.tutor_links l where l.student_id = p.id and l.status = 'active')) order by lower(p.nickname)), '[]'::jsonb)
        from public.profiles p where p.id = any (kids)),
    'stamps', (select coalesce(jsonb_agg(jsonb_build_object('user_id', s.user_id, 'place_id', s.place_id, 'level', s.level, 'pct', s.pct, 'earned_on', s.earned_on)), '[]'::jsonb)
        from public.passport_stamps s where s.user_id = any (kids)),
    'acts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', a.user_id, 'place_id', a.place_id, 'level', a.level, 'activity', a.activity, 'pct', a.pct, 'done_on', a.done_on) order by a.done_on desc), '[]'::jsonb)
        from public.activity_progress a where a.user_id = any (kids)),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('user_id', g.user_id, 'game_id', g.game_id, 'level', g.level, 'best_score', g.best_score, 'rounds', g.rounds, 'last_played_at', g.last_played_at) order by g.last_played_at desc), '[]'::jsonb)
        from public.game_progress g where g.user_id = any (kids)),
    'writing', (select coalesce(jsonb_agg(to_jsonb(w) - 'share' - 'wall_status' - 'wall_at' order by w.created_at desc), '[]'::jsonb)
        from public.writing_submissions w where w.user_id = any (kids)),
    'talks', (select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]'::jsonb)
        from public.speaking_submissions s where s.user_id = any (kids) and public.tutor_hears(s.user_id, s.created_at) = me));
end $$;

-- ---------------------------------------------------------------- 3 · The family's answer
drop function if exists public.tutor_accept(text, text, text, text, text);   -- the new one has one more answer: p_talks
create or replace function public.tutor_accept(p_code text, p_signed_by text, p_signer_name text, p_relationship text, p_form_version text, p_talks boolean default false) returns jsonb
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
  insert into public.tutor_links (tutor_id, student_id, status, signed_by, signer_name, relationship, form_version, started_at, talks)
  values (t.user_id, me, st, p_signed_by, btrim(coalesce(p_signer_name, '')), nullif(btrim(coalesce(p_relationship, '')), ''), coalesce(p_form_version, ''), case when st = 'active' then now() end, coalesce(p_talks, false));
  return public.my_tutor();
end $$;
create or replace function public.my_tutor() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', t.name, 'status', l.status, 'signer_name', l.signer_name, 'signed_by', l.signed_by, 'signed_at', l.signed_at, 'talks', l.talks)
    from public.tutor_links l join public.tutors t on t.user_id = l.tutor_id
   where l.student_id = (select auth.uid()) and l.status in ('waiting', 'active');
$$;
-- No more talks for the tutor, from this second. Everything else stays.
create or replace function public.tutor_no_talks() returns void
language sql security definer set search_path = '' as $$
  update public.tutor_links l set talks = false where l.student_id = (select auth.uid()) and l.status in ('waiting', 'active');
$$;
-- New: 'talks_tutor' = the name of the tutor who listens to my talks
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', public.is_member((select auth.uid())),
    'feedback', public.gets_feedback((select auth.uid())),
    'plan', coalesce((select a.plan from public.student_access a where a.user_id = (select auth.uid())), 'free'),
    'until', (select a.until from public.student_access a where a.user_id = (select auth.uid())),
    'waiting', coalesce((select a.waiting from public.student_access a where a.user_id = (select auth.uid())), false),
    'tutor', (select t.name from public.tutors t where t.user_id = public.tutor_of((select auth.uid()))),
    'is_tutor', public.is_tutor_account((select auth.uid())),
    'talks_tutor', (select t.name from public.tutors t join public.tutor_links l on l.tutor_id = t.user_id
       where l.student_id = (select auth.uid()) and l.status = 'active' and l.talks and t.user_id = public.tutor_of((select auth.uid()))),
    'measure', public.is_measured((select auth.uid())));
$$;
create or replace function public.teacher_tutors() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  delete from public.tutor_links l where l.status in ('ended', 'refused') and coalesce(l.ended_at, l.signed_at) < now() - interval '1 year';   -- old permissions
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', t.user_id, 'name', t.name, 'active', t.active, 'email', u.email, 'agreed_version', t.agreed_version, 'agreed_at', t.agreed_at, 'added_on', t.added_on,
      'links', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'student_id', l.student_id, 'status', l.status, 'signed_by', l.signed_by, 'signer_name', l.signer_name,
            'relationship', l.relationship, 'form_version', l.form_version, 'signed_at', l.signed_at, 'started_at', l.started_at, 'talks', l.talks, 'ended_at', l.ended_at, 'ended_by', l.ended_by) order by l.signed_at desc), '[]'::jsonb)
          from public.tutor_links l where l.tutor_id = t.user_id)) order by t.active desc, lower(t.name)), '[]'::jsonb)
    from public.tutors t join auth.users u on u.id = t.user_id);
end $$;

do $$ declare f text; begin
  foreach f in array array['public.may_send_talks()', 'public.tutor_may_play(text)', 'public.tutor_talk_feedback(bigint, text)', 'public.tutor_home()', 'public.tutor_no_talks()',
                           'public.tutor_accept(text, text, text, text, text, boolean)', 'public.my_tutor()', 'public.my_access()', 'public.teacher_tutors()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
