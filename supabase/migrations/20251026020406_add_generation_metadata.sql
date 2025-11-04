-- Add generation_metadata column to image_uploads table
ALTER TABLE "image_uploads" ADD COLUMN IF NOT EXISTS "generation_metadata" jsonb;

