-- Update brigs table to use agent_id instead of character_id
-- This migration handles the transition from characters to agents for MBTI data
-- Only runs if the brigs table exists and has character_id column

DO $$
BEGIN
    -- Check if brigs table exists and has character_id column
    IF EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'brigs' 
        AND column_name = 'character_id'
        AND table_schema = 'public'
    ) THEN
        -- First, drop the existing foreign key constraint
        ALTER TABLE brigs DROP CONSTRAINT IF EXISTS brigs_character_id_characters_id_fk;

        -- Add the new agent_id column
        ALTER TABLE brigs ADD COLUMN agent_id uuid;

        -- For existing data, we need to find the corresponding agent for each character
        -- Since agents are created from characters, we can match by user_id and name
        UPDATE brigs 
        SET agent_id = (
          SELECT ea.id 
          FROM eliza.agents ea 
          JOIN characters c ON ea."userId" = c.user_id AND ea.name = c.name 
          WHERE c.id = brigs.character_id
          LIMIT 1
        );

        -- Drop the old character_id column
        ALTER TABLE brigs DROP COLUMN character_id;

        -- Make agent_id NOT NULL after data migration
        ALTER TABLE brigs ALTER COLUMN agent_id SET NOT NULL;

        -- Add foreign key constraint to eliza.agents
        ALTER TABLE brigs ADD CONSTRAINT brigs_agent_id_agents_id_fk 
          FOREIGN KEY (agent_id) REFERENCES eliza.agents(id) ON DELETE CASCADE;
    END IF;
END $$;
