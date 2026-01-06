-- Create user-media bucket for storing user uploaded media files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-media',
  'user-media',
  false,
  10485760, -- 10MB limit
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist, then recreate them
DROP POLICY IF EXISTS "user-media: Users can upload to their own folder" ON storage.objects;
DROP POLICY IF EXISTS "user-media: Users can read their own files" ON storage.objects;
DROP POLICY IF EXISTS "user-media: Users can delete their own files" ON storage.objects;
DROP POLICY IF EXISTS "user-media: Service role has full access" ON storage.objects;

-- Allow authenticated users to upload to their own folder
CREATE POLICY "user-media: Users can upload to their own folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow authenticated users to read their own files
CREATE POLICY "user-media: Users can read their own files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'user-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow authenticated users to delete their own files
CREATE POLICY "user-media: Users can delete their own files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-media'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow service role full access (for server-side operations)
CREATE POLICY "user-media: Service role has full access"
ON storage.objects
FOR ALL
TO service_role
USING (bucket_id = 'user-media')
WITH CHECK (bucket_id = 'user-media');
