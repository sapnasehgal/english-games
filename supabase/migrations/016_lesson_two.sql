-- 016 · Lesson 2 (and later Lesson 3…) for every place and level (Dec 23, 2026, Dr. Sapna)
-- Run in Supabase: SQL Editor → + New query → paste → Run. Safe to run twice.
--
-- 1 · Progress: "read-2", "grammar-2", "writing-2", "speaking-2" (✓ ticks, no stamp)
alter table public.activity_progress drop constraint if exists activity_progress_activity_check;
alter table public.activity_progress add constraint activity_progress_activity_check
  check (activity ~ '^(read|grammar|writing|speaking)(-[2-9])?$');

-- 2 · Writing wall: say which lesson a piece belongs to (Draft 1 keeps it in notes.lesson)
create or replace function public.writing_wall()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(j order by at desc), '[]'::jsonb) from (
    select w.wall_at as at, jsonb_build_object(
      'id', w.id, 'place_id', w.place_id, 'level', w.level, 'at', w.wall_at, 'text', w.text, 'words', w.word_count,
      'lesson', coalesce((select case when f.notes->>'lesson' ~ '^[0-9]$' then (f.notes->>'lesson')::int end
                          from public.writing_submissions f where f.id = coalesce(w.first_id, w.id)), 1),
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
revoke all on function public.writing_wall() from public;
grant execute on function public.writing_wall() to anon, authenticated;
