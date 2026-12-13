-- The Teaching Cove — update 4 (Dec 13, 2026): Speaking recordings
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run).
--
-- HOW IT WORKS
-- • Every student can practise speaking and listen back. That recording stays on their
--   own device and is never uploaded.
-- • Only students whose parent/guardian has given consent can SEND a recording to Dr. Sapna.
--   To give a student permission: Table Editor → speaking_consent → Insert row →
--   user_id: pick the student (from profiles) → Save. To take it away, delete the row.
--   Students can't add themselves.
-- • Recordings are saved in a PRIVATE storage folder ("speaking"). Only the student and
--   Dr. Sapna (in the dashboard) can open them. Never public.
-- • To listen: Table Editor → view speaking_for_teacher shows who/when/where and the file
--   name (audio_path). Then Storage → speaking → the student's folder → click the file.
-- • To give FEEDBACK: Table Editor → speaking_submissions → double-click the "feedback" cell.
--   The date is added automatically; the student reads it on their "My work" page.
-- • DELETE recordings at the end of each term (privacy): Storage → speaking → select the
--   folders → Delete. (The rows with your feedback can stay.)

-- 1 · Consent list (only Dr. Sapna fills this in, in the dashboard)
create table if not exists public.speaking_consent (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  given_on date not null default current_date,
  note text   -- e.g. "form signed by mum, 13 Dec"
);
alter table public.speaking_consent enable row level security;
revoke all on public.speaking_consent from anon, authenticated;
grant select on public.speaking_consent to authenticated;
drop policy if exists "consent own row read" on public.speaking_consent;
create policy "consent own row read" on public.speaking_consent
  for select to authenticated using ((select auth.uid()) = user_id);

-- 2 · Sent recordings (one row per recording; the sound file is in Storage)
create table if not exists public.speaking_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  audio_path text not null check (char_length(audio_path) <= 300),
  seconds integer not null default 0 check (seconds between 0 and 600),
  notes jsonb not null default '{}'::jsonb,   -- their cue cards, checklist and reflection
  feedback text check (feedback is null or char_length(feedback) <= 10000),
  feedback_at timestamptz,
  created_at timestamptz not null default now()
);
drop trigger if exists speaking_feedback_stamp on public.speaking_submissions;
create trigger speaking_feedback_stamp before update on public.speaking_submissions
  for each row execute function public.writing_feedback_stamp();   -- from update 3

alter table public.speaking_submissions enable row level security;
revoke all on public.speaking_submissions from anon, authenticated;
grant select, insert on public.speaking_submissions to authenticated;
drop policy if exists "speaking own rows read" on public.speaking_submissions;
drop policy if exists "speaking own rows insert" on public.speaking_submissions;
create policy "speaking own rows read" on public.speaking_submissions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "speaking own rows insert" on public.speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and feedback is null
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()))
  );

create or replace view public.speaking_for_teacher with (security_invoker = true) as
  select s.id, s.created_at, p.first_name, p.surname_initial, p.nickname, s.place_id, s.level, s.seconds, s.audio_path, s.feedback, s.feedback_at, s.notes
  from public.speaking_submissions s left join public.profiles p on p.id = s.user_id
  order by s.created_at desc;
revoke all on public.speaking_for_teacher from anon, authenticated;

-- 3 · Private storage folder for the sound files (max 10 MB each, audio only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaking', 'speaking', false, 10485760, array['audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/aac','audio/x-m4a'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Students may upload only into their own folder (<their id>/…), and only with consent.
-- They may play back their own files. They can't change or delete them.
drop policy if exists "speaking upload own folder" on storage.objects;
drop policy if exists "speaking read own folder" on storage.objects;
create policy "speaking upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'speaking'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()))
  );
create policy "speaking read own folder" on storage.objects
  for select to authenticated using (
    bucket_id = 'speaking' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 4 · "speaking" now counts as an activity for the passport stamp
alter table public.activity_progress drop constraint if exists activity_progress_activity_check;
alter table public.activity_progress add constraint activity_progress_activity_check
  check (activity in ('read','grammar','writing','speaking'));
