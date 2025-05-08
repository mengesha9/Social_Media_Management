UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"isPending": true}'::jsonb
WHERE id = '7e1162fa-0247-4838-96a3-98cf05f36065'; -- <-- Replace with the actual user ID (UUID)