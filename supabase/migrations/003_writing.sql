-- The Teaching Cove — update 3 (Dec 13, 2026): students' writing + finished activities
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run).
--
-- When a student finishes a writing activity, a copy is saved here.
-- Students can only add and see their OWN writing (they can't change it afterwards).
-- Dr. Sapna reads everything in Supabase → Table Editor → writing_submissions
-- (or the view writing_for_teacher). To give FEEDBACK: in Table Editor → writing_submissions,
-- double-click the "feedback" cell of a row, type your comment, and save. The date is added
-- automatically, and the student sees it on their "My writing" page.

create table if not exists public.writing_submissions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  text text not null check (char_length(text) <= 20000),
  word_count integer not null default 0,
  notes jsonb not null default '{}'::jsonb,   -- their ideas, plan, checklist, improved sentence, reflection
  feedback text check (feedback is null or char_length(feedback) <= 10000),  -- Dr. Sapna's comment
  feedback_at timestamptz,                                                   -- filled in automatically
  created_at timestamptz not null default now()
);
-- (Safe if the table already exists from an earlier version of this file)
alter table public.writing_submissions add column if not exists feedback text;
alter table public.writing_submissions add column if not exists feedback_at timestamptz;

-- Stamp the date whenever the feedback is written or changed
create or replace function public.writing_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback then
    new.feedback_at := case when coalesce(btrim(new.feedback), '') = '' then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists writing_feedback_stamp on public.writing_submissions;
create trigger writing_feedback_stamp before update on public.writing_submissions
  for each row execute function public.writing_feedback_stamp();

alter table public.writing_submissions enable row level security;
revoke all on public.writing_submissions from anon, authenticated;
grant select, insert on public.writing_submissions to authenticated;

drop policy if exists "writing own rows read" on public.writing_submissions;
drop policy if exists "writing own rows insert" on public.writing_submissions;

create policy "writing own rows read" on public.writing_submissions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "writing own rows insert" on public.writing_submissions
  for insert to authenticated with check ((select auth.uid()) = user_id and feedback is null);

-- Handy view for Dr. Sapna: writing with the student's nickname and name
create or replace view public.writing_for_teacher with (security_invoker = true) as
  select w.id, w.created_at, p.first_name, p.surname_initial, p.nickname, w.place_id, w.level, w.word_count, w.text, w.feedback, w.feedback_at, w.notes
  from public.writing_submissions w left join public.profiles p on p.id = w.user_id
  order by w.created_at desc;
revoke all on public.writing_for_teacher from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Finished activities per place and level ("read", "grammar", "writing").
-- The passport stamp needs every activity that exists for that place and level.
create table if not exists public.activity_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  activity text not null check (activity in ('read','grammar','writing')),
  pct integer not null default 0 check (pct between 0 and 100),
  done_on date not null default current_date,
  primary key (user_id, place_id, level, activity)
);
alter table public.activity_progress enable row level security;
revoke all on public.activity_progress from anon, authenticated;
grant select, insert, update on public.activity_progress to authenticated;
drop policy if exists "activity own rows" on public.activity_progress;
create policy "activity own rows" on public.activity_progress
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
