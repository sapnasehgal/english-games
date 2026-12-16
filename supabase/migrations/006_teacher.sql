-- The Teaching Cove — update 6 (Dec 16, 2026): the teacher page (teacher.html)
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-5 first.
--
-- HOW IT WORKS
-- • A list of teachers (table "teachers"). Only accounts on this list can use teacher.html.
-- • Teachers can SEE every student's profile, stamps, progress, writing, talks and permission forms,
--   WRITE feedback, APPROVE or remove permission forms, change a student's level or nickname,
--   and DELETE recordings (end of term). Students still see only their own things.
-- • Students can never add themselves to the teachers list (only you can, here in the SQL Editor).
--
-- BEFORE RUNNING: change YOUR-LOGIN-EMAIL on the last line to the email of YOUR account
-- on the site (Authentication → Users). Keep the quote marks.

-- 1 · The teachers list
create table if not exists public.teachers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  added_on date not null default current_date
);
alter table public.teachers enable row level security;
revoke all on public.teachers from anon, authenticated;
grant select on public.teachers to authenticated;
drop policy if exists "teachers see own row" on public.teachers;
create policy "teachers see own row" on public.teachers
  for select to authenticated using ((select auth.uid()) = user_id);

-- "Am I a teacher?" (used by the rules below and by teacher.html)
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teachers t where t.user_id = (select auth.uid()));
$$;
revoke all on function public.is_teacher() from public, anon;
grant execute on function public.is_teacher() to authenticated;

-- Login emails of all accounts (so the teacher page can show who is who). Teachers only.
create or replace function public.teacher_students()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at
    from auth.users u
    where not exists (select 1 from public.teachers t where t.user_id = u.id)
    order by u.created_at;
end $$;
revoke all on function public.teacher_students() from public, anon;
grant execute on function public.teacher_students() to authenticated;

-- 2 · Teachers can read everything students made
drop policy if exists "teacher reads profiles" on public.profiles;
create policy "teacher reads profiles" on public.profiles for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher edits profiles" on public.profiles;
create policy "teacher edits profiles" on public.profiles for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

drop policy if exists "teacher reads stamps" on public.passport_stamps;
create policy "teacher reads stamps" on public.passport_stamps for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher reads activities" on public.activity_progress;
create policy "teacher reads activities" on public.activity_progress for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher reads game progress" on public.game_progress;
create policy "teacher reads game progress" on public.game_progress for select to authenticated using ((select public.is_teacher()));

-- 3 · Writing: read all + write feedback (only the feedback column can be changed)
grant update (feedback) on public.writing_submissions to authenticated;
drop policy if exists "teacher reads writing" on public.writing_submissions;
create policy "teacher reads writing" on public.writing_submissions for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher gives writing feedback" on public.writing_submissions;
create policy "teacher gives writing feedback" on public.writing_submissions for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));

-- 4 · Speaking: read all + write feedback + delete
grant update (feedback) on public.speaking_submissions to authenticated;
drop policy if exists "teacher reads speaking" on public.speaking_submissions;
create policy "teacher reads speaking" on public.speaking_submissions for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher gives speaking feedback" on public.speaking_submissions;
create policy "teacher gives speaking feedback" on public.speaking_submissions for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "teacher deletes speaking" on public.speaking_submissions;
create policy "teacher deletes speaking" on public.speaking_submissions for delete to authenticated using ((select public.is_teacher()));

-- 5 · Permission forms: read all, approve / un-approve, add a paper form, remove a form
grant update (approved, note) on public.speaking_consent to authenticated;
drop policy if exists "teacher reads consent" on public.speaking_consent;
create policy "teacher reads consent" on public.speaking_consent for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teacher approves consent" on public.speaking_consent;
create policy "teacher approves consent" on public.speaking_consent for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
drop policy if exists "teacher adds consent" on public.speaking_consent;
create policy "teacher adds consent" on public.speaking_consent for insert to authenticated with check ((select public.is_teacher()));
drop policy if exists "teacher removes consent" on public.speaking_consent;
create policy "teacher removes consent" on public.speaking_consent for delete to authenticated using ((select public.is_teacher()));

-- 6 · Recordings (private "speaking" folder): teachers can listen and delete
drop policy if exists "teacher reads recordings" on storage.objects;
create policy "teacher reads recordings" on storage.objects for select to authenticated
  using (bucket_id = 'speaking' and (select public.is_teacher()));
drop policy if exists "teacher deletes recordings" on storage.objects;
create policy "teacher deletes recordings" on storage.objects for delete to authenticated
  using (bucket_id = 'speaking' and (select public.is_teacher()));

-- 7 · Add yourself as a teacher (change the email first!)
insert into public.teachers (user_id, name)
select id, 'Dr. Sapna' from auth.users where email = 'YOUR-LOGIN-EMAIL'
on conflict (user_id) do nothing;
