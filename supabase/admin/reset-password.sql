-- Reset a friend's password (Quetro doesn't send emails, so there's no "forgot password" link).
-- 1. Supabase dashboard → quetro-prod → SQL Editor → New query
-- 2. Paste this, replace the email and the new password, press Run
-- 3. Tell your friend the new password; they can change it in Account → Change password
update auth.users
set encrypted_password = extensions.crypt('their-new-password', extensions.gen_salt('bf')),
    updated_at = now()
where email = 'friend@example.com';
