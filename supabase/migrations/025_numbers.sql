-- The Teaching Cove: update 25 (Jan 2, 2027): "Numbers" on the Teacher page: how long activities take, first scores, what is started and not finished
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1–24. Safe to run again.
--
-- HOW IT WORKS
-- • One row for each visit to an activity: who, which day, which activity, active minutes, first score, finished or not. Nothing about the device, and no place.
-- • Nobody can read the table, also not the students or the tutors. Only the teacher gets the numbers (teacher_numbers).
-- • NOT measured: the teacher, tutors, accounts that wait, children aged 12 or younger in the USA until their permission form is approved,
--   and everybody for whom the teacher has switched it off (then the old rows are deleted, too).
-- • Rows are deleted after one year.

create table if not exists public.practice_visits (
  visit uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('read', 'grammar', 'writing', 'speaking', 'game', 'stage', 'cinema', 'notebook', 'my-work')),
  item text not null check (item ~ '^[a-z0-9-]{1,40}$'),
  lesson smallint not null default 1 check (lesson between 1 and 9),
  level text not null check (level in ('A2', 'B1', 'B2', 'C1', 'C2')),
  seconds integer not null check (seconds between 0 and 14400),
  score smallint check (score between 0 and 100),
  finished boolean not null default false,
  started_at timestamptz not null default now()
);
create index if not exists practice_visits_user on public.practice_visits (user_id, day);
create table if not exists public.numbers_off (
  user_id uuid primary key references auth.users(id) on delete cascade,
  since date not null default current_date
);
alter table public.practice_visits enable row level security;
alter table public.numbers_off enable row level security;
revoke all on public.practice_visits, public.numbers_off from public, anon, authenticated;

-- Is this person measured?
create or replace function public.is_measured(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null
     and not exists (select 1 from public.teachers t where t.user_id = p_user)
     and not public.is_tutor_account(p_user)
     and not public.needs_us_form(p_user)
     and not coalesce((select a.waiting from public.student_access a where a.user_id = p_user), false)
     and not exists (select 1 from public.numbers_off o where o.user_id = p_user);
$$;
revoke all on function public.is_measured(uuid) from public, anon, authenticated;

-- The page saves its visits. Saving the same visit again only makes it longer or finished: nothing is counted twice.
create or replace function public.use_save(p_visits jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v jsonb;
begin
  if not public.is_measured(me) or jsonb_typeof(p_visits) is distinct from 'array' or jsonb_array_length(p_visits) > 60 then return; end if;
  for v in select * from jsonb_array_elements(p_visits) loop
    if (select count(*) from public.practice_visits x where x.user_id = me and x.day >= current_date - 1) > 400 then return; end if;
    begin
      if (v->>'day')::date not between current_date - 31 and current_date + 1 then continue; end if;
      insert into public.practice_visits as x (visit, user_id, day, kind, item, lesson, level, seconds, score, finished)
      values ((v->>'visit')::uuid, me, (v->>'day')::date, v->>'kind', v->>'item', (v->>'lesson')::smallint, v->>'level',
              least((v->>'seconds')::integer, 14400), (v->>'score')::smallint, coalesce((v->>'finished')::boolean, false))
      on conflict (visit) do update set seconds = greatest(x.seconds, excluded.seconds), score = coalesce(x.score, excluded.score), finished = x.finished or excluded.finished
        where x.user_id = me;
    exception when others then continue;   -- one strange row never stops the others
    end;
  end loop;
end $$;

-- The numbers for the Teacher page, already added up
create or replace function public.teacher_numbers() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  delete from public.practice_visits x where x.day < current_date - 365;
  return jsonb_build_object(
    'since', (select min(x.day) from public.practice_visits x),
    'off', (select coalesce(jsonb_agg(o.user_id), '[]'::jsonb) from public.numbers_off o),
    -- lessons: for each student and activity, the time until it was finished for the first time, and the first score
    'acts', (select coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) from (
        select y.user_id, y.kind, y.item, y.lesson, y.level, min(y.day) as first_day, max(y.day) as last_day, sum(y.seconds)::int as seconds,
               bool_or(y.finished) as finished,
               (sum(y.seconds) filter (where y.done_at is not null and y.started_at <= y.done_at))::int as to_finish,
               (array_agg(y.score order by y.started_at) filter (where y.score is not null))[1] as first_score
          from (select x.*, min(x.started_at) filter (where x.finished) over (partition by x.user_id, x.kind, x.item, x.lesson, x.level) as done_at
                  from public.practice_visits x where x.kind in ('read', 'grammar', 'writing', 'speaking')) y
         group by y.user_id, y.kind, y.item, y.lesson, y.level) a),
    'students', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from (
        select x.user_id, min(x.day) as first_day, max(x.day) as last_day,
               coalesce(sum(x.seconds) filter (where x.day > current_date - 7), 0)::int as seconds7,
               coalesce(sum(x.seconds) filter (where x.day > current_date - 28), 0)::int as seconds28,
               count(distinct x.day) filter (where x.day > current_date - 28)::int as days28
          from public.practice_visits x group by x.user_id) s),
    'uses', (select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb) from (
        select x.user_id, x.kind, case when x.kind = 'game' then x.item else '' end as item, x.level, (x.lesson = 9) as poem, count(*)::int as visits, sum(x.seconds)::int as seconds
          from public.practice_visits x group by 1, 2, 3, 4, 5) u));
end $$;

-- Switch it off for one student (and delete what was measured), or on again
create or replace function public.teacher_numbers_off(p_user uuid, p_off boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only'; end if;
  if p_off then
    insert into public.numbers_off (user_id) values (p_user) on conflict (user_id) do nothing;
    delete from public.practice_visits x where x.user_id = p_user;
  else
    delete from public.numbers_off o where o.user_id = p_user;
  end if;
end $$;

-- The page asks once after the login: as in update 24, and now also "measure"
create or replace function public.my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'member', public.is_member((select auth.uid())),
    'feedback', public.gets_feedback((select auth.uid())),
    'plan', coalesce((select a.plan from public.student_access a where a.user_id = (select auth.uid())), 'free'),
    'until', (select a.until from public.student_access a where a.user_id = (select auth.uid())),
    'waiting', coalesce((select a.waiting from public.student_access a where a.user_id = (select auth.uid())), false),
    'tutor', (select t.name from public.tutors t where t.user_id = public.tutor_of((select auth.uid()))),
    'is_tutor', public.is_tutor_account((select auth.uid())),
    'measure', public.is_measured((select auth.uid())));
$$;

do $$ declare f text; begin
  foreach f in array array['public.use_save(jsonb)', 'public.teacher_numbers()', 'public.teacher_numbers_off(uuid, boolean)', 'public.my_access()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
