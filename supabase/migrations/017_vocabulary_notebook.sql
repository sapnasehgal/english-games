-- 017 · Vocabulary notebook (Dec 24, 2026, Dr. Sapna)
-- Run in Supabase: SQL Editor → + New query → paste → Run. Safe to run twice.
--
-- One row per student: the lessons whose words are in the notebook, and how well each word is known.
-- (The words themselves stay in the lesson files.) Students see and change only their own row; teachers can read all.

create table if not exists public.vocab_notebooks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint vocab_notebooks_size check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 200000)
);

alter table public.vocab_notebooks enable row level security;
revoke all on public.vocab_notebooks from anon, authenticated;
grant select, insert, update on public.vocab_notebooks to authenticated;

drop policy if exists "vocab read" on public.vocab_notebooks;
drop policy if exists "vocab add" on public.vocab_notebooks;
drop policy if exists "vocab change" on public.vocab_notebooks;

create policy "vocab read" on public.vocab_notebooks for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_teacher()));
create policy "vocab add" on public.vocab_notebooks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "vocab change" on public.vocab_notebooks for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
