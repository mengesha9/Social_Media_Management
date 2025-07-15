-- drop all old rls policies for storage
DROP POLICY IF EXISTS "Authenticated users can upload files to agent-create-files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view files from agent-create-files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete files from agent-create-files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update files in agent-create-files" ON storage.objects;

BEGIN;

-- 1) If the old bucket exists, drop it
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM storage.buckets
     WHERE id = 'agent-create-files'
  ) THEN
  DELETE FROM storage.objects 
WHERE bucket_id = 'agent-create-files';

DELETE FROM storage.buckets 
WHERE id = 'agent-create-files';
  END IF;
END;
$$;

-- 2) Create the new bucket
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM storage.buckets
     WHERE id = 'agent-create-files'
  ) THEN
    INSERT INTO storage.buckets
      (id, name, public, file_size_limit, allowed_mime_types)
    VALUES
      (
        'agent-create-files',
        'Agent Create Files',
        false,
        262144000,
        ARRAY[
          'application/pdf',
          'text/plain',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/png',
          'image/jpeg',
          'image/jpg',
          'image/webp'
        ]::text[]
      );
  END IF;
END;
$$;

-- INSERT (upload) policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can upload to own agent folder" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can upload to own agent folder"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'agent-create-files' AND
    (storage.foldername(name))[1] = (select auth.uid()::text) AND
    lower(storage.extension(name)) IN ('pdf', 'docx', 'txt', 'png', 'jpeg', 'jpg', 'webp')
    -- app is controlling file size !!! PRAY IT WORKS !!!
  );

-- SELECT (download/list) policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can view their own agent files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can view their own agent files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'agent-create-files' AND
    (storage.foldername(name))[1] = (select auth.uid()::text)
);

-- DELETE policy

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can delete their own agent files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can delete their own agent files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'agent-create-files' AND
    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- UPDATE policy (if you really need it)

-- ! this is a hack to get around the fact that the policy already exists
DROP POLICY IF EXISTS "Users can update their own agent files" ON storage.objects;

-- ! this is the actual policy
CREATE POLICY "Users can update their own agent files" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'agent-create-files' AND
    (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  WITH CHECK (
    bucket_id = 'agent-create-files' AND
    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

COMMIT; 