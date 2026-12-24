-- The Teaching Cove: update 18 (Dec 24, 2026): where students live, and from what age they may give permission themselves
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-17. Safe to run again.
--
-- WHAT IT DOES
-- • Profile: "Where do you live?" = Spain ('ES'), the USA ('US') or another country ('other'). Nothing more exact: minimum data.
-- • Who needs a parent or guardian's permission (voice recordings, Story Wall):
--     Spain: 13 and under (Ley Orgánica 3/2018, article 7)
--     USA: 13 and under (US law, COPPA, says 12 and under; The Teaching Cove is in Spain, so the Spanish age counts there too)
--     another country, or not answered yet: 15 and under (GDPR article 8: each EU country chooses an age from 13 to 16)
--   The same rule for the pages is in shared/cove-auth.js (signAge). Change both together.

alter table public.profiles add column if not exists lives_in text;
alter table public.profiles drop constraint if exists profiles_lives_in_ok;
alter table public.profiles add constraint profiles_lives_in_ok check (lives_in is null or lives_in in ('ES', 'US', 'other'));

-- Old enough to give permission without a parent? (counted from the LAST day of the birth month, so never too early)
create or replace function public.can_sign_alone(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (make_date(p.birth_year + case when p.lives_in in ('ES', 'US') then 14 else 16 end, p.birth_month, 1)
            + interval '1 month' - interval '1 day')::date <= current_date
      from public.profiles p
     where p.id = p_user and p.birth_year is not null and p.birth_month is not null), false);
$$;
revoke all on function public.can_sign_alone(uuid) from public, anon, authenticated;

-- What may a student share on the Story Wall? Old enough: they decide. Younger: what the approved permission form allows.
create or replace function public.story_share_allowed(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when public.can_sign_alone(p_user) then 'public'
              else coalesce((select c.story_share from public.speaking_consent c where c.user_id = p_user and c.approved), 'none') end;
$$;
revoke all on function public.story_share_allowed(uuid) from public, anon, authenticated;

-- The old rule (14 everywhere) isn't used any more
drop function if exists public.is_14_plus(uuid);
