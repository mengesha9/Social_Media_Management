-- First, let's clear existing data
TRUNCATE sections CASCADE;

-- Reset the identity sequence
ALTER SEQUENCE sections_id_seq RESTART WITH 1;

-- Insert sections data
INSERT INTO sections (
  page_id,
  subpage_id,
  parent_section_id,
  type,
  position
) VALUES
  -- Page 1 (Overview) sections
  (1, NULL, NULL, 'block', 1),                          -- id: 1
  (1, NULL, 1, 'heading', 1),                          -- id: 2
  (1, NULL, 1, 'positive-message', 2),                 -- id: 3
  (1, NULL, 1, 'content', 3),                         -- id: 4
  (1, NULL, 1, 'grid', 4),                            -- id: 5
  (1, NULL, 5, 'card', 1),                            -- id: 6
  (1, NULL, 6, 'content', 1),                         -- id: 7
  (1, NULL, 5, 'card', 2),                            -- id: 8
  (1, NULL, 8, 'content', 1),                         -- id: 9
  (1, NULL, NULL, 'block', 2),                         -- id: 10
  (1, NULL, 10, 'content', 1),                        -- id: 11
  (1, NULL, NULL, 'block', 3),                         -- id: 12
  (1, NULL, 12, 'content', 1),                        -- id: 13
  (1, NULL, 12, 'content', 2),                        -- id: 14
  (1, NULL, 12, 'content', 3),                        -- id: 15
  (1, NULL, 12, 'content', 4),                        -- id: 16
  (1, NULL, 12, 'content', 5),                        -- id: 17
  (1, NULL, 12, 'content', 6),                        -- id: 18
  (1, NULL, NULL, 'block', 4),                         -- id: 19
  (1, NULL, 19, 'content', 1),                        -- id: 20
  (1, NULL, 19, 'content', 2),                        -- id: 21

  -- Page 5 (Platform Walkthrough) sections
  (5, NULL, NULL, 'block', 1),                         -- id: 22
  (5, NULL, 22, 'heading', 1),                        -- id: 23
  (5, NULL, NULL, 'block', 2),                         -- id: 24
  (5, NULL, 24, 'content', 1),                        -- id: 25
  (5, NULL, NULL, 'block', 3),                         -- id: 26
  (5, NULL, 26, 'content', 1),                        -- id: 27
  (5, NULL, NULL, 'block', 4),                         -- id: 28
  (5, NULL, 28, 'content', 1),                        -- id: 29
  (5, NULL, 28, 'grid', 2),                           -- id: 30
  (5, NULL, 30, 'card', 1),                           -- id: 31
  (5, NULL, 31, 'content', 1),                        -- id: 32
  (5, NULL, 30, 'card', 2),                           -- id: 33
  (5, NULL, 33, 'content', 1),                        -- id: 34
  (5, NULL, 28, 'content', 3),                        -- id: 35
  (5, NULL, 28, 'info-message', 4),                   -- id: 36
  (5, NULL, 28, 'content', 5),                        -- id: 37

  -- Page 6 (Automation) sections
  (6, NULL, NULL, 'block', 1),                         -- id: 38
  (6, NULL, 38, 'heading', 1),                        -- id: 39
  (6, NULL, NULL, 'block', 2),                         -- id: 40
  (6, NULL, 40, 'content', 1),                        -- id: 41
  (6, NULL, 40, 'grid', 2),                           -- id: 42
  (6, NULL, 42, 'card', 1),                           -- id: 43
  (6, NULL, 43, 'heading', 1),                        -- id: 44
  (6, NULL, 42, 'card', 2),                           -- id: 45
  (6, NULL, 45, 'heading', 1);                        -- id: 46

-- Update slugs for specific sections that have them
UPDATE sections 
SET slug = 'automation/ai-agents'
WHERE id = 43;

UPDATE sections 
SET slug = 'automation/agent-swarms'
WHERE id = 45;