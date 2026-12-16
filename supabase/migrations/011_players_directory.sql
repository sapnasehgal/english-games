-- The Teaching Cove — update 11 (Dec 16, 2026): "Meet Other Players" (players.html)
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-10 first.
--
-- HOW IT WORKS
-- • Students choose on their profile page whether they appear in the players' directory (OFF at first)
--   and which details to show. They can also write a short blurb (up to 300 characters).
-- • Teachers are always listed, at the top, with the details they choose.
-- • Only logged-in users can see the directory. It never shows first names, surname initials or emails.

-- 1 · New profile columns
alter table public.profiles add column if not exists blurb text;
alter table public.profiles add column if not exists in_directory boolean not null default false;
alter table public.profiles add column if not exists directory_fields text[] not null default '{}';
alter table public.profiles drop constraint if exists profiles_blurb_length;
alter table public.profiles add constraint profiles_blurb_length check (blurb is null or char_length(blurb) <= 300);

-- 2 · The directory (only the chosen details leave the profiles table)
create or replace function public.cove_directory()
returns table (id uuid, nickname text, avatar jsonb, teacher boolean, on_map boolean, details jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, p.avatar,
         exists (select 1 from public.teachers t where t.user_id = p.id) as teacher,
         coalesce(p.last_active_at > now() - interval '60 days', false) as on_map,
         (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
            from jsonb_each(to_jsonb(p)) e
           where e.key = any (p.directory_fields)
             and e.key in ('level', 'nationality', 'languages', 'member_since', 'favourite_animal',
                           'dream_job', 'favourite_food', 'hobbies', 'dream_place', 'blurb')) as details
    from public.profiles p
   where (select auth.uid()) is not null
     and (p.in_directory or exists (select 1 from public.teachers t where t.user_id = p.id))
   order by 4 desc, lower(p.nickname);
$$;
revoke all on function public.cove_directory() from public, anon;
grant execute on function public.cove_directory() to authenticated;
