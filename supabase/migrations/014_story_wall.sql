-- The Teaching Cove — update 14 (Dec 22, 2026): STORY WALL + birthday on the profile + two-part permission form
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-13. Safe to run again.
--
-- WHAT IT DOES
-- • Profile: birth MONTH + YEAR (no day: minimum data). Students 14+ may give permissions themselves (Spain: 14);
--   younger students need a parent or guardian's permission form.
-- • Permission form (table speaking_consent) now has two parts:
--     recordings  = may send voice recordings to Dr. Sapna (as before; forms already signed keep TRUE)
--     story_share = Story Swap stories may go on the Story Wall: 'none' / 'students' (logged-in students only) /
--                   'public' (anyone, and The Teaching Cove may use them to promote the games; nickname only)
--   Families can change their answers (the form goes back to Dr. Sapna to check).
-- • Story Wall: when a Story Swap is finished, BOTH writers choose to share it (each up to what they are allowed).
--   Dr. Sapna approves it, then it appears on stories.html: public stories for everyone, the rest for logged-in users.
--   Shown: the story, city, level, nicknames + avatars. Nothing else.

-- 1 · Birthday (month + year) on the profile. Students fill it in on their profile page.
alter table public.profiles add column if not exists birth_year smallint check (birth_year is null or birth_year between 1900 and 2100);
alter table public.profiles add column if not exists birth_month smallint check (birth_month is null or birth_month between 1 and 12);

-- 14 or older? (counted from the LAST day of the birth month, so we never count someone as 14 too early)
create or replace function public.is_14_plus(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (make_date(p.birth_year, p.birth_month, 1) + interval '1 month' - interval '1 day' + interval '14 years')::date <= current_date
                     from public.profiles p where p.id = p_user and p.birth_year is not null and p.birth_month is not null), false);
$$;
revoke all on function public.is_14_plus(uuid) from public, anon, authenticated;

-- 2 · Permission form: two parts
alter table public.speaking_consent add column if not exists recordings boolean not null default true;
alter table public.speaking_consent add column if not exists story_share text not null default 'none';
alter table public.speaking_consent drop constraint if exists speaking_consent_story_share_ok;
alter table public.speaking_consent add constraint speaking_consent_story_share_ok check (story_share in ('none', 'students', 'public'));

-- Families can change their answers: the form then waits for Dr. Sapna again (approved = false)
grant update (recordings, story_share, signed_by, signer_name, relationship, signature, form_version, signed_at, given_on, approved) on public.speaking_consent to authenticated;
drop policy if exists "consent own row update" on public.speaking_consent;
create policy "consent own row update" on public.speaking_consent for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and approved = false);

-- Sending recordings needs an approved form WITH the recordings part
drop policy if exists "speaking own rows insert" on public.speaking_submissions;
create policy "speaking own rows insert" on public.speaking_submissions
  for insert to authenticated with check (
    (select auth.uid()) = user_id and feedback is null
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );
drop policy if exists "speaking upload own folder" on storage.objects;
create policy "speaking upload own folder" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'speaking'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.speaking_consent c where c.user_id = (select auth.uid()) and c.approved and c.recordings)
  );

-- 3 · What may a student share? 14+: they decide. Younger: what the approved parent form allows.
create or replace function public.story_share_rank(p text) returns int
language sql immutable set search_path = '' as $$ select case p when 'public' then 2 when 'students' then 1 else 0 end $$;

create or replace function public.story_share_allowed(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when public.is_14_plus(p_user) then 'public'
              else coalesce((select c.story_share from public.speaking_consent c where c.user_id = p_user and c.approved), 'none') end;
$$;
revoke all on function public.story_share_allowed(uuid) from public, anon, authenticated;

-- 4 · Wall columns on each story
alter table public.story_swaps add column if not exists a_share text check (a_share is null or a_share in ('none', 'students', 'public'));
alter table public.story_swaps add column if not exists b_share text check (b_share is null or b_share in ('none', 'students', 'public'));
alter table public.story_swaps add column if not exists wall text check (wall is null or wall in ('students', 'public'));
alter table public.story_swaps add column if not exists wall_status text check (wall_status is null or wall_status in ('pending', 'approved', 'rejected'));
alter table public.story_swaps add column if not exists wall_at timestamptz;

-- 5 · A writer chooses: 'none' / 'students' / 'public'. The story goes on the wall (waiting for Dr. Sapna) when
--     every writer has said yes; it is shown at the MORE PRIVATE of their choices.
create or replace function public.story_swap_share(p_id bigint, p_choice text)
returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps; allowed text; has_a boolean; has_b boolean; sa text; sb text; w text; st text;
begin
  if p_choice is null or p_choice not in ('none', 'students', 'public') then raise exception 'Please choose one of the options.'; end if;
  select * into s from public.story_swaps x where x.id = p_id for update;
  if not found or me is null or (s.a_id is distinct from me and s.b_id is distinct from me) then raise exception 'This is not your story.'; end if;
  if s.status <> 'finished' then raise exception 'Finish the story first.'; end if;
  if exists (select 1 from public.story_turns t where t.swap_id = p_id and (t.author_id is null or (t.author_id is distinct from s.a_id and t.author_id is distinct from s.b_id))) then
    raise exception 'A writer left this story, so it can''t go on the Story Wall.'; end if;
  if exists (select 1 from public.story_turns t where t.swap_id = p_id and t.hidden) then
    raise exception 'Part of this story was hidden, so it can''t go on the Story Wall.'; end if;
  allowed := public.story_share_allowed(me);
  if public.story_share_rank(p_choice) > public.story_share_rank(allowed) then
    if allowed = 'none' then raise exception 'First a parent or guardian needs to say yes on the permission form.'; end if;
    raise exception 'Your permission form allows logged-in students only.';
  end if;
  if s.a_id = me then s.a_share := p_choice; else s.b_share := p_choice; end if;
  has_a := exists (select 1 from public.story_turns t where t.swap_id = p_id and t.author_id = s.a_id);
  has_b := exists (select 1 from public.story_turns t where t.swap_id = p_id and t.author_id = s.b_id);
  sa := case when has_a then coalesce(s.a_share, 'none') else 'public' end;
  sb := case when has_b then coalesce(s.b_share, 'none') else 'public' end;
  w := case least(public.story_share_rank(sa), public.story_share_rank(sb)) when 2 then 'public' when 1 then 'students' else null end;
  st := case when w is null then null
             when s.wall_status = 'approved' and s.wall is not null and public.story_share_rank(w) <= public.story_share_rank(s.wall) then 'approved'
             else 'pending' end;
  update public.story_swaps x set a_share = s.a_share, b_share = s.b_share, wall = w, wall_status = st,
    wall_at = case when w is null then null when st = 'pending' then now() else x.wall_at end
   where x.id = p_id;
  return w;
end $$;

-- 6 · Dr. Sapna: show it on the wall (true) or not (false)
create or replace function public.story_wall_review(p_id bigint, p_ok boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only.'; end if;
  update public.story_swaps x set wall_status = case when p_ok then 'approved' else 'rejected' end
   where x.id = p_id and x.wall is not null;
end $$;

-- 7 · The wall. Visibility is checked again at every read, so a parent changing the form takes effect at once.
create or replace function public.story_wall()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(j order by at desc), '[]'::jsonb) from (
    select s.wall_at as at, jsonb_build_object(
      'id', s.id, 'place_id', s.place_id, 'level', s.level, 'at', s.wall_at,
      'visibility', case v.r when 2 then 'public' else 'students' end,
      'writers', (select coalesce(jsonb_agg(jsonb_build_object('nickname', p.nickname, 'avatar', p.avatar) order by w.o), '[]'::jsonb)
                    from (select s.a_id as id, 1 as o where v.has_a union all select s.b_id, 2 where v.has_b) w
                    join public.profiles p on p.id = w.id),
      'turns', (select coalesce(jsonb_agg(jsonb_build_object('w', case when t.author_id = s.a_id then 0 when v.has_a then 1 else 0 end, 'text', t.text) order by t.turn_no), '[]'::jsonb)
                  from public.story_turns t where t.swap_id = s.id)
    ) as j
    from public.story_swaps s
    cross join lateral (
      select has_a, has_b, least(public.story_share_rank(s.wall),
               case when has_a then public.story_share_rank(public.story_share_allowed(s.a_id)) else 2 end,
               case when has_b then public.story_share_rank(public.story_share_allowed(s.b_id)) else 2 end) as r
        from (select exists (select 1 from public.story_turns t where t.swap_id = s.id and t.author_id = s.a_id) as has_a,
                     exists (select 1 from public.story_turns t where t.swap_id = s.id and t.author_id = s.b_id) as has_b) h
    ) v
    where s.status = 'finished' and s.wall is not null and s.wall_status = 'approved'
      and not exists (select 1 from public.story_turns t where t.swap_id = s.id and t.hidden)
      and (v.r = 2 or (v.r = 1 and (select auth.uid()) is not null))
    order by s.wall_at desc
    limit 300
  ) q;
$$;

-- 8 · My stories: now with the wall choices
create or replace function public.story_swap_mine()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'place_id', s.place_id, 'level', s.level, 'code', s.code, 'open', s.open, 'status', s.status,
    'me', case when s.a_id = (select auth.uid()) then 'a' else 'b' end,
    'my_duel', case when s.a_id = (select auth.uid()) then s.a_duel else s.b_duel end,
    'partner_duel', case when s.a_id = (select auth.uid()) then s.b_duel else s.a_duel end,
    'my_duel_n', case when s.a_id = (select auth.uid()) then s.a_duel_n else s.b_duel_n end,
    'partner_duel_n', case when s.a_id = (select auth.uid()) then s.b_duel_n else s.a_duel_n end,
    'my_share', case when s.a_id = (select auth.uid()) then s.a_share else s.b_share end,
    'partner_share', case when s.a_id = (select auth.uid()) then s.b_share else s.a_share end,
    'my_allowed', public.story_share_allowed((select auth.uid())),
    'wall', s.wall, 'wall_status', s.wall_status,
    'writer_left', exists (select 1 from public.story_turns t where t.swap_id = s.id and (t.author_id is null or (t.author_id is distinct from s.a_id and t.author_id is distinct from s.b_id))),
    'has_hidden', exists (select 1 from public.story_turns t where t.swap_id = s.id and t.hidden),
    'partner', (select jsonb_build_object('nickname', p.nickname, 'avatar', p.avatar) from public.profiles p
                 where p.id = case when s.a_id = (select auth.uid()) then s.b_id else s.a_id end),
    'overdue', s.updated_at < now() - interval '5 days',
    'created_at', s.created_at, 'updated_at', s.updated_at,
    'turns', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', t.id, 'turn_no', t.turn_no, 'mine', t.author_id = (select auth.uid()),
                'text', case when t.hidden and t.author_id is distinct from (select auth.uid()) then null else t.text end,
                'hidden', t.hidden, 'nickname', p.nickname, 'avatar', p.avatar) order by t.turn_no), '[]'::jsonb)
              from public.story_turns t left join public.profiles p on p.id = t.author_id
             where t.swap_id = s.id)
  ) order by s.updated_at desc), '[]'::jsonb)
  from public.story_swaps s
  where (select auth.uid()) is not null and (s.a_id = (select auth.uid()) or s.b_id = (select auth.uid()));
$$;

-- Who can run what
do $$ declare f text; begin
  foreach f in array array['public.story_swap_share(bigint, text)', 'public.story_wall_review(bigint, boolean)', 'public.story_swap_mine()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
revoke all on function public.story_wall() from public;
grant execute on function public.story_wall() to anon, authenticated;   -- the wall page works without a login (public stories only)
