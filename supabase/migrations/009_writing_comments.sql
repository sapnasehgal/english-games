-- The Teaching Cove — update 9 (Dec 16, 2026): Word-style comments on writing
-- Run AFTER update 7, once, in Supabase → SQL Editor (+ New query → paste → Run).
-- comments = a list of { id, quote, at, text }: the words a comment is about, and the comment.
-- (The teacher's comment bank is saved with the teacher's login, not here.)

alter table public.writing_submissions add column if not exists comments jsonb;
alter table public.writing_submissions drop constraint if exists writing_comments_ok;
alter table public.writing_submissions add constraint writing_comments_ok
  check (comments is null or (jsonb_typeof(comments) = 'array' and jsonb_array_length(comments) <= 200 and pg_column_size(comments) <= 200000));

-- Teachers can also change the comments
grant update (feedback, corrected_text, status, comments) on public.writing_submissions to authenticated;

-- The date is stamped when the teacher comments too
create or replace function public.writing_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback
     or new.corrected_text is distinct from old.corrected_text
     or new.status is distinct from old.status
     or new.comments is distinct from old.comments then
    new.feedback_at := now();
  end if;
  return new;
end $$;

-- Students can't add comments to their own writing
drop policy if exists "writing own rows insert" on public.writing_submissions;
create policy "writing own rows insert" on public.writing_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and feedback is null and corrected_text is null and comments is null
    and (
      (first_id is null and draft = 1 and status = 'submitted')
      or (first_id is not null and draft > 1 and status in ('submitted', 'final')
          and public.writing_draft_allowed(first_id, status))
    )
  );
