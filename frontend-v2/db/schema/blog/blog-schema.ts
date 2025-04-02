import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  boolean,
  integer,
  pgView,
  bigserial,
  pgEnum,
  bigint,
  primaryKey,
  uniqueIndex,
  index,
  unique,
} from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const blogCategoriesTable = pgTable(
  "blog_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    slug: text("slug").notNull().unique(),
  },
  (table) => [index("idx_categories_slug").on(table.slug)]
)

export const blogRelatedPostsTable = pgTable(
  "blog_related_posts",
  {
    blogId: uuid("blog_id")
      .notNull()
      .references(() => blogsTable.id, {
        onDelete: "cascade",
      }),
    relatedId: uuid("related_id")
      .notNull()
      .references(() => blogsTable.id, {
        onDelete: "cascade",
      }),
  },
  (table) => [
    primaryKey({ columns: [table.blogId, table.relatedId] }),
    index("idx_related_posts_blog_id").on(table.blogId),
  ]
)

export const blogTagsTable = pgTable(
  "blog_tags",
  {
    blogId: uuid("blog_id")
      .notNull()
      .references(() => blogsTable.id, {
        onDelete: "cascade",
      }),

    tagId: uuid("tag_id")
      .notNull()
      .references(() => tagsLibraryTable.id, {
        onDelete: "cascade",
      }),
  },
  (table) => [
    primaryKey({ columns: [table.blogId, table.tagId] }),
    index("idx_blog_tags_blog_id").on(table.blogId),
  ]
)

export const tagsLibraryTable = pgTable(
  "tags_library",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
  },
  (table) => [
    unique("tags_name_key").on(table.name),
    index("idx_tags_name").on(table.name),
  ]
)

export const blogUsersTable = pgTable(
  "blog_users",
  {
    blogId: uuid("blog_id")
      .notNull()
      .references(() => blogsTable.id, {
        onDelete: "cascade",
      }),
    userId: uuid("user_id")
      .notNull()
      .references(() => blogUserProfilesTable.id, {
        onDelete: "cascade",
      }),
    role: text("role"),
  },
  (table) => [
    primaryKey({ columns: [table.blogId, table.userId] }),
    index("idx_blog_users_blog_id").on(table.blogId),
    sql`check (role = any (array['author'::text, 'contributor'::text]))`,
  ]
)

export const blogUserProfilesTable = pgTable(
  "blog_user_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    profileImage: text("profile_image"),
  },
  (table) => [
    unique("blog_users_profiles_slug_key").on(table.slug),
    index("idx_blog_users_profiles_slug").on(table.slug),
  ]
)

export const blogsTable = pgTable(
  "blogs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    heroImage: text("hero_image"),
    heroAltText: text("hero_alt_text"),
    images: jsonb("images").default([]),
    category_id: uuid("category_id").references(() => blogCategoriesTable.id, {
      onDelete: "cascade",
    }),
    content: jsonb("content").notNull().default({}),
    created_at: timestamp("created_at", { withTimezone: false }).defaultNow(),
    published_at: timestamp("published_at", { withTimezone: false }),
    updated_at: timestamp("updated_at", { withTimezone: false }).defaultNow(),
    is_published: boolean("is_published").default(false),
    word_count: integer("word_count").default(0),
    reading_time: integer("reading_time").default(0),
  },
  (table) => [
    uniqueIndex("blogs_slug_key").on(table.slug),
    index("idx_blogs_slug").on(table.slug),
  ]
)

export const contentBlockTypeEnum = pgEnum("content_block_type", [
  "text",
  "list",
  "image",
  "video",
  "FAQ",
  "icon",
])

export const contentTypeEnum = pgEnum("content_type", [
  "header-1",
  "header-2",
  "header-3",
  "header-4",
  "paragraph",
  "subtitle",
  "list",
  "image",
  "video",
  "icon",
  "FAQ",
])

export const blogContentBlocksTable = pgTable(
  "content_blocks",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sectionId: bigint("section_id", { mode: "number" }).references(
      () => blogSectionsTable.id,
      {
        onDelete: "cascade",
      }
    ),
    type: contentBlockTypeEnum("type").notNull(),
    contentType: contentTypeEnum("content_type").notNull(),
    content: jsonb("content").notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_content_blocks_section_id").on(table.sectionId),
    index("idx_content_blocks_position").on(table.position),
  ]
)

export const blogPagesTable = pgTable(
  "pages",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    position: integer("position").notNull(),
    published: boolean("published").default(false),
    category: text("category"),
    icon: text("icon"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    unique("pages_slug_key").on(table.slug),
    index("idx_pages_slug").on(table.slug),
    index("idx_pages_position").on(table.position),
  ]
)

export const blockTypeEnum = pgEnum("block_type", [
  "heading",
  "card",
  "block",
  "content",
  "grid",
  "positive-message",
  "info-message",
])

export const blogSectionsTable = pgTable(
  "sections",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    pageId: bigint("page_id", { mode: "number" }).references(
      () => blogPagesTable.id,
      {
        onDelete: "cascade",
      }
    ),
    type: blockTypeEnum("type").notNull(),
    slug: text("slug"),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    index("idx_sections_page_id").on(table.pageId),
    index("idx_sections_position").on(table.position),
  ]
)

export const pageContentView = pgView("page_content", {
  page_id: bigint("page_id", { mode: "number" }),
  page_title: text("page_title"),
  page_slug: text("page_slug"),
  category: text("category"),
  icon: text("icon"),
  published: boolean("published"),
  section_id: bigint("section_id", { mode: "number" }),
  section_type: blockTypeEnum("section_type"),
  section_slug: text("section_slug"),
  section_position: integer("section_position"),
  content_block_id: bigint("content_block_id", { mode: "number" }),
  content_type: contentBlockTypeEnum("content_type"),
  content_subtype: contentTypeEnum("content_subtype"),
  content: jsonb("content"),
  content_position: integer("content_position"),
}).as(sql`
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
      cb.position as content_position
    FROM pages p
    LEFT JOIN sections s ON s.page_id = p.id
    LEFT JOIN content_blocks cb ON cb.section_id = s.id
    ORDER BY p.position, s.position, cb.position
  `)
