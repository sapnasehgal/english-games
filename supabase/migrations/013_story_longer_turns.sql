-- The Teaching Cove — update 13 (Dec 22, 2026): Story Swap turns can be longer
-- Dr. Sapna: 3 to 5 sentences per turn at A2, one more sentence allowed per level (B1 6, B2 7, C1 8, C2 9).
-- The page counts the sentences; the database now allows up to 1500 characters per turn (was 600).
-- Run once in Supabase Dashboard → SQL Editor (+ New query → paste → Run). Needs update 12. Safe to run again.

-- 1 · Longer turns allowed in the table
alter table public.story_turns drop constraint if exists story_turns_text_check;
alter table public.story_turns drop constraint if exists story_turns_text_length;
alter table public.story_turns add constraint story_turns_text_length check (char_length(text) between 10 and 1500);

-- 2 · Write a turn: same rules as update 12, longer limit (1500 characters)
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

revoke all on function public.story_swap_write(bigint, text) from public, anon;
grant execute on function public.story_swap_write(bigint, text) to authenticated;
