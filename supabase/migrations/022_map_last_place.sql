-- The Teaching Cove — update 22 (Dec 26, 2026): on the map, players stand in the city where they last played
-- Run this once in Supabase Dashboard → SQL Editor. Running it twice does no harm.
--
-- It adds one small field: the city IN THE GAME of the last lesson or game (for example 'london'), never where somebody really is.
-- Who sees it: logged-in players, next to the nickname and the animal that they already see on the map today.
-- Before this update, the map works as before: everybody stands around the Cove island.

alter table public.profiles        add column if not exists last_place text;
alter table public.public_profiles add column if not exists last_place text;

-- Only short names of cities, no free text (a new city needs no new update)
alter table public.profiles drop constraint if exists profiles_last_place_check;
alter table public.profiles add constraint profiles_last_place_check check (last_place is null or last_place ~ '^[a-z]{2,20}$');

-- The copy that other players see: as before, plus the city
create or replace function public.sync_public_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.public_profiles (id, nickname, level, avatar, last_active_at, last_place)
  values (new.id, new.nickname, new.level, new.avatar, new.last_active_at, new.last_place)
  on conflict (id) do update set
    nickname = excluded.nickname,
    level = excluded.level,
    avatar = excluded.avatar,
    last_active_at = excluded.last_active_at,
    last_place = excluded.last_place;
  return new;
end;
$$;
revoke all on function public.sync_public_profile() from public, anon, authenticated;

notify pgrst, 'reload schema';
