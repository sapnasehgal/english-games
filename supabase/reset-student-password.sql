-- The Teaching Cove: reset a student's password back to Cove-1234
-- Use this when a student forgets their password.
--
-- 1. Supabase → SQL Editor → + New query
-- 2. Paste this, change the email address on the last line to the student's email
-- 3. Click Run. You should see "Success. 1 row affected" (0 rows = that email isn't a student)
--
-- The student logs in with Cove-1234 and is asked to choose a new password straight away.
-- Their profile, points and stamps are kept.

update auth.users
set encrypted_password = extensions.crypt('Cove-1234', extensions.gen_salt('bf')),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) - 'password_set'
where email = lower('student@example.com');
