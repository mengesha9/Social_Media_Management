-- Convert ai_summary from text to jsonb
-- First, drop the column and recreate it as jsonb
ALTER TABLE "image_uploads" DROP COLUMN "ai_summary";
ALTER TABLE "image_uploads" ADD COLUMN "ai_summary" jsonb;