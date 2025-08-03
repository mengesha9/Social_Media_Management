# User Media Bucket Setup

The user media upload feature requires a storage bucket named "user-media" in Supabase.

## Option 1: Run the setup script

```bash
cd frontend
npx tsx scripts/create-user-media-bucket.ts
```

## Option 2: Create manually in Supabase Dashboard

1. Go to your Supabase project dashboard
2. Navigate to Storage
3. Click "New bucket"
4. Create a bucket with these settings:
   - Name: `user-media`
   - Public bucket: OFF (private)
   - File size limit: 5MB
   - Allowed MIME types:
     - image/png
     - image/jpeg
     - image/gif
     - image/webp

## Verify the bucket exists

After creating the bucket, the image upload feature should work properly. The uploaded images will be stored in the path format: `{userId}/{uniqueId}.{extension}`

## Troubleshooting

If you're still having issues:
1. Check the browser console for error messages
2. Verify your Supabase service role key has proper permissions
3. Ensure the bucket policy allows authenticated users to upload files