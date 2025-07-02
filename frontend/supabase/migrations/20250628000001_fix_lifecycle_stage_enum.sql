-- Fix lifecycle stage enum to match the TypeScript schema and HubSpot mapping
-- First, alter existing contacts to use valid values
UPDATE crm_contacts 
SET lifecycle_stage = CASE 
  WHEN lifecycle_stage = 'subscriber' THEN 'lead'
  WHEN lifecycle_stage = 'marketingqualifiedlead' THEN 'lead' 
  WHEN lifecycle_stage = 'salesqualifiedlead' THEN 'lead'
  WHEN lifecycle_stage = 'opportunity' THEN 'lead'
  WHEN lifecycle_stage = 'evangelist' THEN 'customer'
  ELSE lifecycle_stage
END
WHERE lifecycle_stage IN ('subscriber', 'marketingqualifiedlead', 'salesqualifiedlead', 'opportunity', 'evangelist');

-- Drop and recreate the enum with the correct values
ALTER TYPE "public"."lifecycle_stage" RENAME TO "lifecycle_stage_old";

CREATE TYPE "public"."lifecycle_stage" AS ENUM(
  'lead',
  'customer', 
  'other',
  'future',
  'demo',
  'networking',
  'internal',
  'hiring',
  'quickchat',
  'discover',
  'catchall'
);

-- Remove the default constraint temporarily
ALTER TABLE crm_contacts ALTER COLUMN lifecycle_stage DROP DEFAULT;

-- Update the table to use the new enum
ALTER TABLE crm_contacts 
ALTER COLUMN lifecycle_stage TYPE "public"."lifecycle_stage" 
USING lifecycle_stage::text::"public"."lifecycle_stage";

-- Add the default back
ALTER TABLE crm_contacts ALTER COLUMN lifecycle_stage SET DEFAULT 'lead';

-- Drop the old enum
DROP TYPE "public"."lifecycle_stage_old"; 