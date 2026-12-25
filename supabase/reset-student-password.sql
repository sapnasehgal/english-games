-- The Teaching Cove: give a student a new first password
-- Use this when a student forgets their password.
--
-- 1. Supabase → SQL Editor → + New query → paste this
-- 2. Change the two texts in the first line after "select": the student's email and the new first password (8 letters or more)
-- 3. Click Run. You should see the student's email below.
--    "No rows returned" = nothing has changed: the email isn't a student, or the password is still the example or too short.
--
-- The student logs in with the new first password and is asked to choose their own straight away.
-- Their profile, points and stamps are kept.

with new_data as (
  select 'student@example.com' as email, 'type-a-password-here' as first_password
)
update auth.users u
   set encrypted_password = extensions.crypt(n.first_password, extensions.gen_salt('bf')),
       raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb) - 'password_set'
  from new_data n
 where u.email = lower(btrim(n.email))
   and n.first_password <> 'type-a-password-here' and char_length(n.first_password) >= 8
returning u.email as "new first password saved for";
