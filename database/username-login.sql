-- =====================================================================
-- LITTLE STEPS: sign in with a username ("ibu", "abi") instead of an email.
--
-- This RENAMES your two existing accounts. They keep the same user id, so every
-- lesson, record, log and household item stays linked to the same parent.
-- Passwords do not change unless you also fill in step 2.
--
-- How: Supabase -> SQL Editor -> New query -> paste this file -> fill in the
-- 2 (or 4) values in CAPITALS below -> Run.
-- If an email is not found, NOTHING is changed and you get an error saying which one.
--
-- Usernames become private addresses on the reserved ".invalid" domain
-- (e.g. ibu -> ibu@little-steps.invalid). They can never receive mail or belong
-- to anyone. Password reset emails therefore cannot be used; change passwords in
-- the app (Settings -> Your account) or with step 2 here.
-- =====================================================================

DO $$
DECLARE
  -- 1. The emails you sign in with TODAY (after the switch you can leave these as they are:
  --    the usernames are found anyway, so this file also works for a forgotten password):
  ibu_old  text := 'PUT-IBU-CURRENT-EMAIL-HERE';
  abi_old  text := 'PUT-ABI-CURRENT-EMAIL-HERE';

  -- 2. Optional: new passwords (at least 8 characters). Leave '' to keep the current ones.
  ibu_pass text := '';
  abi_pass text := '';

  -- The usernames (lowercase letters / numbers):
  ibu_user text := 'ibu';
  abi_user text := 'abi';

  pairs text[][] := ARRAY[[ibu_old, ibu_user, ibu_pass], [abi_old, abi_user, abi_pass]];
  i int;
  uid uuid;
  new_email text;
BEGIN
  FOR i IN 1..2 LOOP
    new_email := lower(pairs[i][2]) || '@little-steps.invalid';
    SELECT id INTO uid FROM auth.users
      WHERE lower(email) = lower(trim(pairs[i][1])) OR lower(email) = new_email;
    IF uid IS NULL THEN
      RAISE EXCEPTION 'No account found with email "%". Check the spelling in step 1.', pairs[i][1];
    END IF;

    UPDATE auth.users
      SET email = new_email,
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          email_change = '', email_change_token_new = '', email_change_token_current = '',
          updated_at = now()
      WHERE id = uid;

    UPDATE auth.identities
      SET identity_data = identity_data || jsonb_build_object('email', new_email, 'email_verified', true),
          updated_at = now()
      WHERE user_id = uid AND provider = 'email';

    IF length(pairs[i][3]) > 0 THEN
      IF length(pairs[i][3]) < 8 THEN
        RAISE EXCEPTION 'The new password for % must be at least 8 characters.', pairs[i][2];
      END IF;
      UPDATE auth.users
        SET encrypted_password = extensions.crypt(pairs[i][3], extensions.gen_salt('bf'))
        WHERE id = uid;
    END IF;

    RAISE NOTICE '% can now sign in with username "%"', pairs[i][1], pairs[i][2];
  END LOOP;
END $$;

-- Check: both rows should end in @little-steps.invalid
SELECT u.email AS sign_in, p.name AS shown_as
FROM auth.users u LEFT JOIN public.parents p ON p.id = u.id
ORDER BY p.name;
