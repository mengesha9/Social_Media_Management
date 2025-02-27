-- First, let's clear existing data
TRUNCATE subpages CASCADE;

-- Reset the identity sequence
ALTER SEQUENCE subpages_id_seq RESTART WITH 1;

-- Insert subpages data
INSERT INTO subpages (
  page_id,
  title,
  slug,
  position,
  published
) VALUES
  -- Automation (page_id: 6) subpages
  (
    6,
    'AI Agents',
    'ai-agents',
    1,
    true
  ),
  (
    6,
    'Agent Swarms',
    'agent-swarms',
    2,
    true
  ),
  
  -- Content (page_id: 7) subpages
  (
    7,
    'Templates',
    'templates',
    3,
    true
  ),
  (
    7,
    'Post Approval',
    'post-approval',
    4,
    true
  ),
  (
    7,
    'Brand Cloning',
    'brand-cloning',
    5,
    true
  ),
  
  -- Outreach (page_id: 8) subpages
  (
    8,
    'Call Services',
    'call-services',
    6,
    true
  ),
  (
    8,
    'Mirror Competitors',
    'mirror-competitors',
    7,
    true
  ),
  
  -- Insights (page_id: 9) subpages
  (
    9,
    'Research',
    'research',
    8,
    true
  ),
  (
    9,
    'Analytics',
    'analytics',
    9,
    true
  );