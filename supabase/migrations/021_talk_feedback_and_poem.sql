-- 021: FEEDBACK ON TALKS + "WRITE A POEM" FOR MEMBERS (December 26, 2026)
-- Run it in Supabase: SQL Editor -> New query -> paste everything -> Run. It can be run again without any harm.

-- 1) Your feedback on talks can be saved again. Writing and talks shared one small function (it writes the date of your
--    feedback). Since update 7 it also looks at the corrected text, and talks don't have one: the database refused the feedback.
--    Now talks have their own function.
create or replace function public.speaking_feedback_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.feedback is distinct from old.feedback then
    new.feedback_at := case when coalesce(btrim(new.feedback), '') = '' then null else now() end;
  end if;
  return new;
end $$;
create or replace trigger speaking_feedback_stamp before update on public.speaking_submissions
  for each row execute function public.speaking_feedback_stamp();

-- 2) The poem in New York has the lesson number 9. When the members' lessons come from the database (from the day when the
--    site moves to its own address), members may open it. Until then, this part changes nothing.
create or replace function public.content_get(p_paths text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); teacher boolean; member boolean; had_pass boolean;
  p text; f public.content_files; m text[]; n int; no text; res jsonb := '{}'::jsonb;
begin
  if me is null then raise exception 'Please log in first.'; end if;
  if coalesce(cardinality(p_paths), 0) > 60 then raise exception 'Too many files at once.'; end if;
  teacher := public.is_teacher();
  member := public.is_member(me);
  had_pass := exists (select 1 from public.student_access a where a.user_id = me and a.plan <> 'free');
  foreach p in array coalesce(p_paths, array[]::text[]) loop
    no := null;
    select * into f from public.content_files c where c.path = p;
    if not found then no := 'missing';
    elsif not teacher then
      m := regexp_match(p, '^lessons/content/([a-z]+)/(?:(grammar|writing|speaking)-)?(a2|b1|b2|c1|c2)(?:-([2-9]))?\.json$');
      if m is not null then
        n := coalesce(m[4]::int, 1);
        if n <> 9 and n > coalesce((select o.lessons from public.content_open o where o.place_id = m[1]), 1) then no := 'not_open';   -- 9 = the poem: always open for members
        elsif not member and not (had_pass and exists (
            -- a pass that has ended: what the student finished stays open (notebook, cards, Story Swap)
            select 1 from public.activity_progress a
             where a.user_id = me and a.place_id = m[1] and a.level = upper(m[3])
               and a.activity = coalesce(m[2], 'read') || case when n > 1 then '-' || n else '' end)) then no := 'members_only';
        end if;
      elsif not member then no := 'members_only';
      end if;
    end if;
    res := res || jsonb_build_object(p, case when no is null then jsonb_build_object('body', f.body) else jsonb_build_object('no', no) end);
  end loop;
  return res;
end $$;

revoke all on function public.content_get(text[]) from public, anon;
grant execute on function public.content_get(text[]) to authenticated;
