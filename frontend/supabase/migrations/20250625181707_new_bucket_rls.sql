
-- drop all old rls policies for storage
DROP POLICY IF EXISTS "Authenticated users can upload files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update files" ON storage.objects;

	BEGIN;
	
	-- 1) If the old bucket exists, drop it
	DO $$
	BEGIN
	  IF EXISTS (
	    SELECT 1
	      FROM storage.buckets
	     WHERE id = 'onboarding-context'
	  ) THEN
	  DELETE FROM storage.objects 
	WHERE bucket_id = 'onboarding-context';

	DELETE FROM storage.buckets 
	WHERE id = 'onboarding-context';
	  END IF;
	END;
	$$;
	
	-- 2) Create the new bucket
	INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'onboarding-research-files',
      'Onboarding Research Files',
      false, -- Not public by default for security
      262144000, -- 250MB in bytes
      ARRAY['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::text[]
    );
	
	

-- INSERT (upload) policy

	CREATE POLICY "Users can upload to own folder"
	  ON storage.objects
	  FOR INSERT TO authenticated
	  WITH CHECK (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text) AND
    	lower(storage.extension(name)) IN ('pdf', 'docx', 'txt')
	    -- app is controlling file size !!! PRAY IT WORKS !!!
	  );

-- SELECT (download/list) policy
CREATE POLICY "Users can view their own files" ON storage.objects
  FOR SELECT TO authenticated
  USING (
(select auth.uid()) = owner_id::uuid
  );

-- DELETE policy
CREATE POLICY "Users can delete their own files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

-- UPDATE policy (if you really need it)
CREATE POLICY "Users can update their own files" ON storage.objects
  FOR UPDATE TO authenticated
  WITH CHECK (
	    bucket_id = 'onboarding-research-files' AND
	    (storage.foldername(name))[1] = (select auth.uid()::text)
  );

  COMMIT;