-- Add image MIME types to onboarding-context bucket
UPDATE storage.buckets 
SET allowed_mime_types = ARRAY[
  'application/pdf', 
  'text/plain', 
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
  'image/svg+xml'
]::text[]
WHERE id = 'onboarding-context'; 