-- The Teaching Cove — update 8 (Dec 16, 2026): reward postcards saved to the student's account
-- Run AFTER updates 6 and 7, once, in Supabase → SQL Editor (+ New query → paste → Run).
--
-- After a final copy, students colour a postcard of the place. It saves on their device AND here,
-- so they can carry on from any computer. Teachers can see them (Teacher page → Writing).
-- piece_id = the id of Draft 1 of the piece of writing the postcard belongs to.

create table if not exists public.postcards (
  user_id uuid not null references auth.users(id) on delete cascade,
  piece_id bigint not null references public.writing_submissions(id) on delete cascade,
  place_id text not null,
  level text not null check (level in ('A2','B1','B2','C1')),
  svg text not null check (char_length(svg) <= 600000),
  updated_at timestamptz not null default now(),
  primary key (user_id, piece_id)
);

alter table public.postcards enable row level security;
revoke all on public.postcards from anon, authenticated;
grant select, insert, update on public.postcards to authenticated;

drop policy if exists "postcards read" on public.postcards;
drop policy if exists "postcards add" on public.postcards;
drop policy if exists "postcards change" on public.postcards;

-- Students see their own; teachers see everyone's
create policy "postcards read" on public.postcards for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_teacher()));
-- Only for a piece of their own writing that has a final copy
create policy "postcards add" on public.postcards for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.writing_submissions w
                where w.first_id = piece_id and w.user_id = (select auth.uid()) and w.status = 'final')
  );
create policy "postcards change" on public.postcards for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
