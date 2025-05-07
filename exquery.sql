UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"phone_verified": true}'::jsonb
WHERE id = '161ead42-f5d7-4ae7-9716-1f2cb9eb4cf4'; -- <-- Replace with the actual user ID (UUID)