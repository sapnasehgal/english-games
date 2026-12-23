-- The Teaching Cove — update 15 (Dec 23, 2026): students can share their OWN finished writing on the Story Wall
-- Same conditions as Story Swap stories (update 14): the student chooses 'students' (logged-in only) or 'public',
-- up to what they may share (14+: themselves; under 14: the approved permission form, Part 2), Dr. Sapna approves,
-- only the nickname + avatar are shown, it can be taken down at any time, and it is re-checked on every read.
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-14. Safe to run again.

-- 1 · Wall columns on writing (only the FINAL copy of a piece can be shared)
alter table public.writing_submissions add column if not exists share text check (share is null or share in ('none', 'students', 'public'));
alter table public.writing_submissions add column if not exists wall_status text check (wall_status is null or wall_status in ('pending', 'approved', 'rejected'));
alter table public.writing_submissions add column if not exists wall_at timestamptz;

-- New writing can't arrive already shared or approved: those columns are set only by the functions below
drop policy if exists "writing own rows insert" on public.writing_submissions;
create policy "writing own rows insert" on public.writing_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and feedback is null and corrected_text is null and comments is null
    and share is null and wall_status is null and wall_at is null
    and (
      (first_id is null and draft = 1 and status = 'submitted')
      or (first_id is not null and draft > 1 and status in ('submitted', 'final')
          and public.writing_draft_allowed(first_id, status))
    )
  );

-- 2 · What may I share? (for the buttons on My work)
create or replace function public.my_share_allowed() returns text
language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) is null then 'none' else public.story_share_allowed((select auth.uid())) end;
$$;

-- 3 · Share my final copy: 'none' / 'students' / 'public'
create or replace function public.writing_share(p_id bigint, p_choice text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); w public.writing_submissions; allowed text; st text;
begin
  if p_choice is null or p_choice not in ('none', 'students', 'public') then raise exception 'Please choose one of the options.'; end if;
  select * into w from public.writing_submissions x where x.id = p_id for update;
  if not found or me is null or w.user_id is distinct from me then raise exception 'This is not your writing.'; end if;
  if w.status <> 'final' then raise exception 'Only your final copy can go on the Story Wall.'; end if;
  allowed := public.story_share_allowed(me);
  if public.story_share_rank(p_choice) > public.story_share_rank(allowed) then
    if allowed = 'none' then raise exception 'First a parent or guardian needs to say yes on the permission form.'; end if;
    raise exception 'Your permission form allows logged-in students only.';
  end if;
  st := case when p_choice = 'none' then null
             when w.wall_status = 'approved' and w.share is not null and w.share <> 'none'
                  and public.story_share_rank(p_choice) <= public.story_share_rank(w.share) then 'approved'
             else 'pending' end;
  update public.writing_submissions x set share = p_choice, wall_status = st,
    wall_at = case when st is null then null when st = 'pending' then now() else x.wall_at end
   where x.id = p_id;
  return p_choice;
end $$;

-- 4 · Dr. Sapna: show it on the wall or not
create or replace function public.writing_wall_review(p_id bigint, p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only.'; end if;
  update public.writing_submissions x set wall_status = case when p_ok then 'approved' else 'rejected' end
   where x.id = p_id and x.share in ('students', 'public');
end $$;

-- 5 · The writing wall: the final copy, place, level, words, nickname + avatar. Nothing else.
create or replace function public.writing_wall()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(j order by at desc), '[]'::jsonb) from (
    select w.wall_at as at, jsonb_build_object(
      'id', w.id, 'place_id', w.place_id, 'level', w.level, 'at', w.wall_at, 'text', w.text, 'words', w.word_count,
      'visibility', case v.r when 2 then 'public' else 'students' end,
      'nickname', p.nickname, 'avatar', p.avatar) as j
    from public.writing_submissions w
    join public.profiles p on p.id = w.user_id
    cross join lateral (select least(public.story_share_rank(w.share), public.story_share_rank(public.story_share_allowed(w.user_id))) as r) v
    where w.status = 'final' and w.wall_status = 'approved' and w.share in ('students', 'public')
      and (v.r = 2 or (v.r = 1 and (select auth.uid()) is not null))
    order by w.wall_at desc
    limit 300
  ) q;
$$;

-- Who can run what
do $$ declare f text; begin
  foreach f in array array['public.my_share_allowed()', 'public.writing_share(bigint, text)', 'public.writing_wall_review(bigint, boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function public.writing_wall() from public;
grant execute on function public.writing_wall() to anon, authenticated;   -- public pieces can be read without a login
