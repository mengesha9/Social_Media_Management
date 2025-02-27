-- First, let's clear existing data
TRUNCATE pages CASCADE;

-- Reset the identity sequence
ALTER SEQUENCE pages_id_seq RESTART WITH 1;

-- Insert pages data
INSERT INTO pages (
  title,
  slug,
  position,
  published,
  category,
  icon
) VALUES
  (
    'Overview',
    'overview',
    1,
    true,
    NULL,
    'check-badge'
  ),
  (
    'Getting Started',
    'getting-started',
    2,
    true,
    NULL,
    'rocket-launch'
  ),
  (
    'How It Works',
    'how-it-works',
    3,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Plans & Pricing',
    'plans-and-pricing',
    4,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Platform Walkthrough',
    'platform-walkthrough',
    5,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Automation',
    'automation',
    6,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Content',
    'content',
    7,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Outreach',
    'outreach',
    8,
    true,
    'Platform Essentials',
    NULL
  ),
  (
    'Insights',
    'insights',
    9,
    true,
    'Platform Essentials',
    NULL
  );