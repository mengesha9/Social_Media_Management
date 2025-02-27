-- Drop existing tables and types if they exist
DROP TABLE IF EXISTS content_blocks CASCADE;
DROP TABLE IF EXISTS sections CASCADE;
DROP TABLE IF EXISTS subpages CASCADE;
DROP TABLE IF EXISTS pages CASCADE;
DROP TYPE IF EXISTS block_type CASCADE;
DROP TYPE IF EXISTS content_block_type CASCADE;
DROP TYPE IF EXISTS content_type CASCADE;

-- Create ENUMs
CREATE TYPE block_type AS ENUM (
  'block',
  'heading',
  'content',
  'card',
  'grid',
  'positive-message',
  'info-message'
);

CREATE TYPE content_block_type AS ENUM (
  'text',
  'list',
  'image',
  'video',
  'FAQ',
  'icon'
);

CREATE TYPE content_type AS ENUM (
  'header-1',
  'header-2',
  'header-3',
  'header-4',
  'paragraph',
  'subtitle',
  'list',
  'image',
  'video',
  'FAQ',
  'icon'
);

-- Create pages table
CREATE TABLE pages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  position INTEGER NOT NULL,
  published BOOLEAN DEFAULT false,
  category TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create subpages table
CREATE TABLE subpages (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  page_id BIGINT REFERENCES pages(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  position INTEGER NOT NULL,
  published BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(page_id, slug)
);

-- Create sections table
CREATE TABLE sections (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  page_id BIGINT REFERENCES pages(id) ON DELETE CASCADE,
  subpage_id BIGINT REFERENCES subpages(id) ON DELETE CASCADE,
  parent_section_id BIGINT REFERENCES sections(id) ON DELETE CASCADE,
  type block_type NOT NULL,
  slug TEXT,
  position INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create content_blocks table
CREATE TABLE content_blocks (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  section_id BIGINT REFERENCES sections(id) ON DELETE CASCADE,
  type content_block_type NOT NULL,
  content_type content_type NOT NULL,
  content JSONB NOT NULL,
  position INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_pages_slug ON pages(slug);
CREATE INDEX idx_pages_position ON pages(position);
CREATE INDEX idx_subpages_page_id ON subpages(page_id);
CREATE INDEX idx_subpages_position ON subpages(position);
CREATE INDEX idx_sections_page_id ON sections(page_id);
CREATE INDEX idx_sections_subpage_id ON sections(subpage_id);
CREATE INDEX idx_sections_parent_id ON sections(parent_section_id);
CREATE INDEX idx_sections_position ON sections(position);
CREATE INDEX idx_content_blocks_section_id ON content_blocks(section_id);
CREATE INDEX idx_content_blocks_position ON content_blocks(position);

-- Create updated_at triggers
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_pages_updated_at
    BEFORE UPDATE ON pages
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subpages_updated_at
    BEFORE UPDATE ON subpages
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sections_updated_at
    BEFORE UPDATE ON sections
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_content_blocks_updated_at
    BEFORE UPDATE ON content_blocks
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create page_content view
CREATE OR REPLACE VIEW page_content AS
WITH RECURSIVE section_tree AS (
  -- Get top level sections
  SELECT 
    id,
    page_id,
    subpage_id,
    parent_section_id,
    type,
    slug,
    position,
    0 as level
  FROM sections
  WHERE parent_section_id IS NULL
  
  UNION ALL
  
  -- Get nested sections
  SELECT 
    s.id,
    s.page_id,
    s.subpage_id,
    s.parent_section_id,
    s.type,
    s.slug,
    s.position,
    st.level + 1
  FROM sections s
  JOIN section_tree st ON s.parent_section_id = st.id
)
SELECT
  p.id as page_id,
  p.title as page_title,
  p.slug as page_slug,
  p.category,
  p.icon,
  p.published,
  s.id as section_id,
  s.type as section_type,
  s.slug as section_slug,
  s.position as section_position,
  cb.id as content_block_id,
  cb.type as content_type,
  cb.content_type as content_subtype,
  cb.content,
  cb.position as content_position,
  st.level as section_level
FROM pages p
LEFT JOIN section_tree st ON p.id = st.page_id
LEFT JOIN sections s ON st.id = s.id
LEFT JOIN content_blocks cb ON s.id = cb.section_id
ORDER BY
  p.position,
  st.level,
  s.position,
  cb.position;