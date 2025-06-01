-- Fix storage bucket policies for onboarding-context bucket
-- This migration adds the necessary RLS policies for file uploads

-- Create the onboarding-context bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public) 
VALUES ('onboarding-context', 'onboarding-context', false)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on the storage objects table (if not already enabled)
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Users can upload files to their own folder" ON storage.objects;
DROP POLICY IF EXISTS "Users can view their own files" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own files" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own files" ON storage.objects;

-- Policy for authenticated users to upload files to their own folder
CREATE POLICY "Users can upload files to their own folder" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for authenticated users to view their own files
CREATE POLICY "Users can view their own files" 
ON storage.objects FOR SELECT 
TO authenticated 
USING (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for authenticated users to update their own files
CREATE POLICY "Users can update their own files" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
)
WITH CHECK (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for authenticated users to delete their own files
CREATE POLICY "Users can delete their own files" 
ON storage.objects FOR DELETE 
TO authenticated 
USING (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
); 