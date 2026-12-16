-- The Teaching Cove — update 7 (Dec 16, 2026): writing drafts + track-changes corrections
-- Run AFTER update 6, once, in Supabase → SQL Editor (+ New query → paste → Run).
--
-- How it works:
--   Draft 1 is sent from the Writing activity (status 'submitted').
--   The teacher corrects it on the Teacher page (corrected_text = their edited copy, shown to the
--   student as tracked changes) and writes tips (feedback), then either
--     'returned'  = "write another draft"  → the student sends Draft 2, 3… (new rows, same first_id)
--     'approved'  = "this is your final draft" → the student sends the clean final copy ('final').

alter table public.writing_submissions add column if not exists corrected_text text;
alter table public.writing_submissions add column if not exists status text not null default 'submitted';
alter table public.writing_submissions add column if not exists draft integer not null default 1;
alter table public.writing_submissions add column if not exists first_id bigint references public.writing_submissions(id) on delete cascade;

alter table public.writing_submissions drop constraint if exists writing_status_ok;
alter table public.writing_submissions add constraint writing_status_ok
  check (status in ('submitted', 'returned', 'approved', 'final'));
alter table public.writing_submissions drop constraint if exists writing_corrected_size;
alter table public.writing_submissions add constraint writing_corrected_size
  check (corrected_text is null or char_length(corrected_text) <= 20000);
create index if not exists writing_first_id on public.writing_submissions (first_id);

-- Writing that already had feedback counts as "sent back", so those students can write a Draft 2
update public.writing_submissions set status = 'returned'
  where status = 'submitted' and coalesce(btrim(feedback), '') <> '';

-- The date is stamped whenever the teacher corrects, comments or changes the status
create or replace function public.writing_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback
     or new.corrected_text is distinct from old.corrected_text
     or new.status is distinct from old.status then
    new.feedback_at := now();
  end if;
  return new;
end $$;

-- Teachers can change: the tips (feedback), the corrected copy and the status. Nothing else.
grant update (feedback, corrected_text, status) on public.writing_submissions to authenticated;

-- Students: a new piece is Draft 1. A later draft is only allowed when the teacher sent the piece
-- back; the final copy only when the teacher marked it as the final draft.
-- (The check is a function: a rule on a table can't look at the same table directly.)
create or replace function public.writing_draft_allowed(p_first bigint, p_status text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.writing_submissions w
    where (w.id = p_first or w.first_id = p_first)
      and w.user_id = (select auth.uid())
      and w.status = case when p_status = 'final' then 'approved' else 'returned' end
  )
$$;
revoke all on function public.writing_draft_allowed(bigint, text) from public, anon;
grant execute on function public.writing_draft_allowed(bigint, text) to authenticated;

drop policy if exists "writing own rows insert" on public.writing_submissions;
create policy "writing own rows insert" on public.writing_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and feedback is null and corrected_text is null
    and (
      (first_id is null and draft = 1 and status = 'submitted')
      or (first_id is not null and draft > 1 and status in ('submitted', 'final')
          and public.writing_draft_allowed(first_id, status))
    )
  );
