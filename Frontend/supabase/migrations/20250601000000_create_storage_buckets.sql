-- Create storage buckets for file uploads
DO $$
BEGIN
  -- Check if bucket exists, if not create it
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'onboarding-context'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'onboarding-context',
      'Onboarding Context Files',
      false, -- Not public by default for security
      524288000, -- 500MB in bytes
      ARRAY['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']::text[]
    );
  END IF;
END $$;

-- Create RLS policies for the bucket
-- Allow all authenticated users to upload files
CREATE POLICY "Authenticated users can upload files" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'onboarding-context');

-- Allow all authenticated users to view files
CREATE POLICY "Authenticated users can view files" ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'onboarding-context');

-- Allow all authenticated users to delete files
CREATE POLICY "Authenticated users can delete files" ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'onboarding-context');

-- Allow all authenticated users to update files
CREATE POLICY "Authenticated users can update files" ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'onboarding-context')
  WITH CHECK (bucket_id = 'onboarding-context'); 