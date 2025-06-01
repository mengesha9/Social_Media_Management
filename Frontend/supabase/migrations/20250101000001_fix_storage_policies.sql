-- Fix storage bucket policies for onboarding-context bucket
-- This migration adds the necessary RLS policies for file uploads

-- Create the onboarding-context bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public) 
VALUES ('onboarding-context', 'onboarding-context', false)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS on the storage objects table
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Policy for authenticated users to upload files to their own folder
CREATE POLICY "Users can upload files to their own folder" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Policy for authenticated users to read their own files
CREATE POLICY "Users can read their own files" 
ON storage.objects FOR SELECT 
TO authenticated 
USING (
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

-- Policy for authenticated users to update their own files
CREATE POLICY "Users can update their own files" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING (
  bucket_id = 'onboarding-context' 
  AND auth.uid()::text = (storage.foldername(name))[1]
); 