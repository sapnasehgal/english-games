-- The Teaching Cove — update 12 (Dec 18, 2026): STORY SWAP (paired writing + card duel)
-- Run this once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs updates 1-11 first.
-- Safe to run again.
--
-- HOW IT WORKS
-- • A student who has a city's card (a FINAL copy of a writing at that place + level) can start a Story Swap:
--   with a random partner who has the same card, or with a classmate (5-letter code they share in class).
-- • Partners only ever see each other's NICKNAME and AVATAR. There is no chat.
-- • They take turns writing a story: 3-5 sentences each turn (one more per level above A2), 6 turns (3 each). They don't need to be online together.
-- • Before writing, each plays an 8-question grammar duel (that city's grammar), ONCE: every answer is saved as it is given.
-- • A partner who doesn't answer for 5 days can be replaced (new partner) or the student can finish alone.
-- • A student can report a partner's turn: it is hidden at once. Teachers can read everything and hide/show turns.
-- • Students never touch the tables directly: everything goes through the functions below.

-- 1 · Tables
create table if not exists public.story_swaps (
  id bigint generated always as identity primary key,
  place_id text not null,
  level text not null check (level in ('A2', 'B1', 'B2', 'C1', 'C2')),
  code text not null unique,
  open boolean not null default true,              -- false = only by code (classmates)
  a_id uuid references auth.users (id) on delete set null,   -- writes turns 1, 3, 5
  b_id uuid references auth.users (id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'solo', 'finished')),
  a_duel int check (a_duel between 0 and 8),
  b_duel int check (b_duel between 0 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Duel progress: questions answered so far (the duel is played once; closing it resumes at the same question)
alter table public.story_swaps add column if not exists a_duel_n int not null default 0 check (a_duel_n between 0 and 8);
alter table public.story_swaps add column if not exists b_duel_n int not null default 0 check (b_duel_n between 0 and 8);
alter table public.story_swaps add column if not exists a_duel_open boolean not null default false;  -- a question is on screen
alter table public.story_swaps add column if not exists b_duel_open boolean not null default false;
create index if not exists story_swaps_find on public.story_swaps (place_id, level, status);

create table if not exists public.story_turns (
  id bigint generated always as identity primary key,
  swap_id bigint not null references public.story_swaps (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  turn_no int not null check (turn_no between 1 and 6),
  text text not null check (char_length(text) between 10 and 1500),
  hidden boolean not null default false,
  reported boolean not null default false,
  created_at timestamptz not null default now(),
  unique (swap_id, turn_no)
);

-- Reading is allowed by the policies below (teachers only); students go through the functions
grant select on public.story_swaps, public.story_turns to authenticated;
revoke insert, update, delete on public.story_swaps, public.story_turns from authenticated, anon;
alter table public.story_swaps enable row level security;
alter table public.story_turns enable row level security;
drop policy if exists "teachers read story swaps" on public.story_swaps;
create policy "teachers read story swaps" on public.story_swaps for select to authenticated using ((select public.is_teacher()));
drop policy if exists "teachers read story turns" on public.story_turns;
create policy "teachers read story turns" on public.story_turns for select to authenticated using ((select public.is_teacher()));

-- 2 · Helpers
create or replace function public.story_has_card(p_user uuid, p_place text, p_level text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.writing_submissions w
                  where w.user_id = p_user and w.place_id = p_place and w.level = p_level and w.status = 'final');
$$;
revoke all on function public.story_has_card(uuid, text, text) from public, anon, authenticated;

create or replace function public.story_new_code() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare c text; chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  loop
    c := '';
    for i in 1..5 loop c := c || substr(chars, 1 + floor(random() * length(chars))::int, 1); end loop;
    exit when not exists (select 1 from public.story_swaps s where s.code = c);
  end loop;
  return c;
end $$;
revoke all on function public.story_new_code() from public, anon, authenticated;

-- 3 · Start a story: classmate = true makes a code-only story; otherwise join the oldest open story or start one
create or replace function public.story_swap_start(p_place text, p_level text, p_classmate boolean default false)
returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps;
begin
  if me is null then raise exception 'Please log in first.'; end if;
  if not public.story_has_card(me, p_place, p_level) then raise exception 'Finish a writing at this place and level first.'; end if;
  select * into s from public.story_swaps x
   where x.place_id = p_place and x.level = p_level and x.status <> 'finished' and (x.a_id = me or x.b_id = me) limit 1;
  if found then return s.id; end if;                                  -- one story per card at a time
  if not coalesce(p_classmate, false) then
    select * into s from public.story_swaps x
     where x.place_id = p_place and x.level = p_level and x.status = 'waiting' and x.open
       and x.a_id is distinct from me and x.b_id is distinct from me
       and (x.a_id is null or x.b_id is null)
     order by x.updated_at limit 1 for update skip locked;
    if found then
      update public.story_swaps x set
        a_id = coalesce(x.a_id, case when x.a_id is null then me end),
        b_id = case when x.a_id is null then x.b_id else me end,
        status = 'active', updated_at = now()
       where x.id = s.id;
      return s.id;
    end if;
  end if;
  insert into public.story_swaps (place_id, level, code, open, a_id) values (p_place, p_level, public.story_new_code(), not coalesce(p_classmate, false), me)
  returning id into s.id;
  return s.id;
end $$;

-- 4 · Join a classmate's story with its code
create or replace function public.story_swap_join_code(p_code text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps;
begin
  if me is null then raise exception 'Please log in first.'; end if;
  select * into s from public.story_swaps x where x.code = upper(trim(p_code)) for update;
  if not found or s.status <> 'waiting' then raise exception 'There is no open story with that code.'; end if;
  if s.a_id = me or s.b_id = me then return s.id; end if;
  if s.a_id is not null and s.b_id is not null then raise exception 'That story already has two writers.'; end if;
  if not public.story_has_card(me, s.place_id, s.level) then
    raise exception 'To join, you need the % card at level % (finish a writing there first).', s.place_id, s.level; end if;
  if exists (select 1 from public.story_swaps x where x.place_id = s.place_id and x.level = s.level and x.status <> 'finished' and x.id <> s.id and (x.a_id = me or x.b_id = me)) then
    raise exception 'You already have a story for this card. Finish it first.'; end if;
  update public.story_swaps x set
    a_id = coalesce(x.a_id, me), b_id = case when x.a_id is null then x.b_id else me end,
    status = 'active', updated_at = now()
   where x.id = s.id;
  return s.id;
end $$;

-- 5 · Write a turn (3 sentences): only when it's your turn; no contact details
create or replace function public.story_swap_write(p_id bigint, p_text text)
returns int language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps; n int; last_author uuid; t text := trim(p_text);
begin
  select * into s from public.story_swaps x where x.id = p_id for update;
  if not found or me is null or (s.a_id is distinct from me and s.b_id is distinct from me) then raise exception 'This is not your story.'; end if;
  if s.status = 'finished' then raise exception 'This story is finished.'; end if;
  select count(*), (array_agg(st.author_id order by st.turn_no desc))[1] into n, last_author from public.story_turns st where st.swap_id = p_id;
  if n >= 6 then raise exception 'This story is finished.'; end if;
  if s.status <> 'solo' then
    if n = 0 and me is distinct from coalesce(s.a_id, s.b_id) then raise exception 'Wait for your partner to start the story.'; end if;
    if n > 0 and last_author = me then raise exception 'It''s your partner''s turn.'; end if;
  end if;
  if (s.a_id = me and s.a_duel_n < 8) or (s.b_id = me and s.b_duel_n < 8) then raise exception 'Play the card duel first.'; end if;
  if char_length(t) < 10 or char_length(t) > 1500 then raise exception 'Write 3 to 5 sentences (a little more at higher levels).'; end if;
  if t ~* '(@|https?:|www\.|\.(com|net|org|es|cat)\M|\d[\d\s\-]{5,}\d|instagram|insta\M|snapchat|tiktok|whatsapp|discord|telegram)' then
    raise exception 'Please don''t share contact details or usernames in the story.'; end if;
  insert into public.story_turns (swap_id, author_id, turn_no, text) values (p_id, me, n + 1, t);
  update public.story_swaps x set updated_at = now(), status = case when n + 1 >= 6 then 'finished' else x.status end where x.id = p_id;
  return n + 1;
end $$;

-- 6 · The duel, played ONCE. For each question (p_q = 0-7, in order) the page first calls this with p_right = null
--     when the question APPEARS (it now counts as answered wrong), then with true/false when the student answers.
--     So closing or reloading the page can't give a second look at a question.
drop function if exists public.story_swap_duel(bigint, int);
create or replace function public.story_swap_duel_answer(p_id bigint, p_q int, p_right boolean)
returns int language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps; is_a boolean; n int; op boolean;
begin
  select * into s from public.story_swaps x where x.id = p_id for update;
  if not found or me is null or (s.a_id is distinct from me and s.b_id is distinct from me) then raise exception 'This is not your story.'; end if;
  is_a := s.a_id = me;
  n := case when is_a then s.a_duel_n else s.b_duel_n end;
  op := case when is_a then s.a_duel_open else s.b_duel_open end;
  if p_right is null then                                   -- question shown
    if p_q <> n or n >= 8 then return n; end if;
    if is_a then update public.story_swaps x set a_duel_n = n + 1, a_duel_open = true, a_duel = coalesce(x.a_duel, 0) where x.id = p_id;
    else update public.story_swaps x set b_duel_n = n + 1, b_duel_open = true, b_duel = coalesce(x.b_duel, 0) where x.id = p_id; end if;
    return n + 1;
  end if;
  if not op or p_q <> n - 1 then return n; end if;          -- only the question on screen, only once
  if is_a then update public.story_swaps x set a_duel_open = false, a_duel = x.a_duel + case when p_right then 1 else 0 end where x.id = p_id;
  else update public.story_swaps x set b_duel_open = false, b_duel = x.b_duel + case when p_right then 1 else 0 end where x.id = p_id; end if;
  return n;
end $$;

-- 7 · Report a partner's turn: hidden at once (the teacher sees it and can show it again)
create or replace function public.story_swap_report(p_turn bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  update public.story_turns t set reported = true, hidden = true
   where t.id = p_turn and t.author_id is distinct from me
     and exists (select 1 from public.story_swaps s where s.id = t.swap_id and (s.a_id = me or s.b_id = me));
end $$;

-- 8 · Partner silent for 5 days: 'new' = find a new partner, 'solo' = finish the story alone
create or replace function public.story_swap_unstick(p_id bigint, p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); s public.story_swaps; n int; last_author uuid;
begin
  select * into s from public.story_swaps x where x.id = p_id for update;
  if not found or me is null or (s.a_id is distinct from me and s.b_id is distinct from me) then raise exception 'This is not your story.'; end if;
  if s.status in ('finished', 'solo') then return; end if;
  select count(*), (array_agg(st.author_id order by st.turn_no desc))[1] into n, last_author from public.story_turns st where st.swap_id = p_id;
  if n = 0 or last_author is distinct from me then raise exception 'It''s your turn: you can carry on writing.'; end if;
  if s.updated_at > now() - interval '5 days' then raise exception 'Please give your partner 5 days to answer.'; end if;
  update public.story_swaps x set
    a_id = case when x.a_id = me then me else null end,
    b_id = case when x.b_id = me then me else null end,
    a_duel = case when x.a_id = me then x.a_duel else null end,
    b_duel = case when x.b_id = me then x.b_duel else null end,
    a_duel_n = case when x.a_id = me then x.a_duel_n else 0 end,
    b_duel_n = case when x.b_id = me then x.b_duel_n else 0 end,
    a_duel_open = case when x.a_id = me then x.a_duel_open else false end,
    b_duel_open = case when x.b_id = me then x.b_duel_open else false end,
    status = case when p_action = 'solo' then 'solo' else 'waiting' end,
    open = true, updated_at = now()
   where x.id = p_id;
end $$;

-- 9 · My stories, with my partner's nickname + avatar only
create or replace function public.story_swap_mine()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'place_id', s.place_id, 'level', s.level, 'code', s.code, 'open', s.open, 'status', s.status,
    'me', case when s.a_id = (select auth.uid()) then 'a' else 'b' end,
    'my_duel', case when s.a_id = (select auth.uid()) then s.a_duel else s.b_duel end,
    'partner_duel', case when s.a_id = (select auth.uid()) then s.b_duel else s.a_duel end,
    'my_duel_n', case when s.a_id = (select auth.uid()) then s.a_duel_n else s.b_duel_n end,
    'partner_duel_n', case when s.a_id = (select auth.uid()) then s.b_duel_n else s.a_duel_n end,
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

-- 10 · Teachers: hide or show a turn
create or replace function public.story_turn_hide(p_turn bigint, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Teachers only.'; end if;
  update public.story_turns t set hidden = p_hidden, reported = (p_hidden and t.reported) where t.id = p_turn;  -- showing it again clears the report
end $$;

-- Who can run what: logged-in users only
do $$ declare f text; begin
  foreach f in array array[
    'public.story_swap_start(text, text, boolean)', 'public.story_swap_join_code(text)', 'public.story_swap_write(bigint, text)',
    'public.story_swap_duel_answer(bigint, int, boolean)', 'public.story_swap_report(bigint)', 'public.story_swap_unstick(bigint, text)',
    'public.story_swap_mine()', 'public.story_turn_hide(bigint, boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
