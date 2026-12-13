-- The Teaching Cove — update 5 (Dec 13, 2026): online permission form for speaking recordings
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs update 4 first.
--
-- HOW IT WORKS
-- • A parent/guardian (or a student aged 14+) fills in the form on consent.html and e-signs it.
--   A row appears in speaking_consent with approved = false ("waiting for Dr. Sapna").
-- • Dr. Sapna checks it (e.g. a quick message to the family) and switches it on:
--   Table Editor → speaking_consent → tick "approved" → Save. Only then can the student send recordings.
--   (Easier to read: the view consent_for_teacher shows the student's name next to each form.)
-- • Withdrawing: the family can press "Withdraw permission" on consent.html. That deletes the
--   form AND the student's recordings.

alter table public.speaking_consent add column if not exists approved boolean not null default false;
alter table public.speaking_consent add column if not exists signed_by text check (signed_by is null or signed_by in ('parent','student14'));
alter table public.speaking_consent add column if not exists signer_name text check (signer_name is null or char_length(signer_name) <= 120);
alter table public.speaking_consent add column if not exists relationship text check (relationship is null or char_length(relationship) <= 60);
alter table public.speaking_consent add column if not exists signature text check (signature is null or char_length(signature) <= 120);
alter table public.speaking_consent add column if not exists form_version text;
alter table public.speaking_consent add column if not exists signed_at timestamptz;

-- Rows Dr. Sapna added by hand before this update (paper forms) stay switched on
update public.speaking_consent set approved = true where signed_at is null and approved = false;

-- Students may add their own (unapproved) form, read it, and delete it (withdraw). Never approve it.
grant select, insert, delete on public.speaking_consent to authenticated;
drop policy if exists "consent own row insert" on public.speaking_consent;
drop policy if exists "consent own row delete" on public.speaking_consent;
create policy "consent own row insert" on public.speaking_consent
  for insert to authenticated with check ((select auth.uid()) = user_id and approved = false);
create policy "consent own row delete" on public.speaking_consent
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Sending recordings now needs an APPROVED form
drop policy if exists "speaking own rows insert" on public.speaking_submissions;
create policy "speaking own rows insert" on public.speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and feedback is null
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved)
  );
drop policy if exists "speaking upload own folder" on storage.objects;
create policy "speaking upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'speaking'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved)
  );

-- Withdrawing deletes the student's own recordings (files and rows)
grant delete on public.speaking_submissions to authenticated;
drop policy if exists "speaking own rows delete" on public.speaking_submissions;
create policy "speaking own rows delete" on public.speaking_submissions
  for delete to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "speaking delete own folder" on storage.objects;
create policy "speaking delete own folder" on storage.objects
  for delete to authenticated using (
    bucket_id = 'speaking' and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Handy view for Dr. Sapna: forms with the student's name
create or replace view public.consent_for_teacher with (security_invoker = true) as
  select c.user_id, p.first_name, p.surname_initial, p.nickname, c.approved, c.signed_by, c.signer_name,
         c.relationship, c.signature, c.signed_at, c.given_on, c.form_version, c.note
  from public.speaking_consent c left join public.profiles p on p.id = c.user_id
  order by c.approved, c.signed_at desc nulls last;
revoke all on public.consent_for_teacher from anon, authenticated;
