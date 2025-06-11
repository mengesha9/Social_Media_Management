import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { usersTable } from "../user/user-schema";

export const blogTable = pgTable(
  "blogs",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    // Content (Required)
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    content: text("content").notNull(),
    excerpt: text("excerpt"), // Manual only

    // SEO (Manual input - no automation)
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    keywords: text("keywords"), // Simple text field, not array

    // Images
    featuredImage: text("featured_image"),
    featuredImageAlt: text("featured_image_alt"),

    // Publishing
    authorId: uuid("author_id").references(() => usersTable.id),
    publishedAt: timestamp("published_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
    isPublished: boolean("is_published").default(false),

    // Simple taxonomy
    category: text("category"),
    tags: text("tags"),

    // Timestamps
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    publishedIdx: index("idx_blogs_published").on(table.publishedAt),
    slugIdx: index("idx_blogs_slug").on(table.slug),
  })
);

// Optional Redirects
export const blogRedirectsTable = pgTable("blog_redirects", {
  oldSlug: text("old_slug").primaryKey(),
  newSlug: text("new_slug").notNull(),
});
