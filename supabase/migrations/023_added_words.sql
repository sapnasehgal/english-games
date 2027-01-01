-- 023 · Words that the teacher adds to students' vocabulary notebooks (Jan 1, 2027, Dr. Sapna)
-- Run in Supabase: SQL Editor → + New query → paste → Run. Safe to run twice.
--
-- One row = one word for one student. Only teachers add, change or remove these words; a student sees only their own.
-- (Words that students add themselves are kept in their own notebook, table vocab_notebooks: no update needed.)

create table if not exists public.vocab_added (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null check (level in ('A2', 'B1', 'B2', 'C1', 'C2')),
  word text not null check (char_length(btrim(word)) between 1 and 40),
  meaning text not null check (char_length(btrim(meaning)) between 1 and 200),
  example text check (char_length(example) <= 180),
  created_at timestamptz not null default now()
);
create index if not exists vocab_added_user on public.vocab_added (user_id);

alter table public.vocab_added enable row level security;
revoke all on public.vocab_added from anon, authenticated;
grant select, insert, update, delete on public.vocab_added to authenticated;

drop policy if exists "added words read" on public.vocab_added;
drop policy if exists "added words add" on public.vocab_added;
drop policy if exists "added words change" on public.vocab_added;
drop policy if exists "added words remove" on public.vocab_added;

create policy "added words read" on public.vocab_added for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_teacher()));
create policy "added words add" on public.vocab_added for insert to authenticated
  with check ((select public.is_teacher()));
create policy "added words change" on public.vocab_added for update to authenticated
  using ((select public.is_teacher())) with check ((select public.is_teacher()));
create policy "added words remove" on public.vocab_added for delete to authenticated
  using ((select public.is_teacher()));

notify pgrst, 'reload schema';
