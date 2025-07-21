-- Add canUse column to image_uploads table if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'image_uploads' 
        AND column_name = 'can_use'
    ) THEN
        ALTER TABLE image_uploads 
        ADD COLUMN can_use BOOLEAN NOT NULL DEFAULT true;
    END IF;
END $$;