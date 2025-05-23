UPDATE
    auth.users
SET
    raw_user_meta_data = raw_user_meta_data || '{"pending_access": 1}' :: jsonb
WHERE
    id = '7e1162fa-0247-4838-96a3-98cf05f36065';