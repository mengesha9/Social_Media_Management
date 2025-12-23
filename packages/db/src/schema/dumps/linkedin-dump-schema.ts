import { relations } from "drizzle-orm"
import { index, jsonb, pgTable, text, timestamp, uuid, vector } from "drizzle-orm/pg-core"

export const linkedinPostDumpTable = pgTable(
  "linkedin_post_dump",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    postedAt: timestamp("posted_at").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: 1024 }), // embedding for post content

    postId: text("post_id").notNull(),
    authorId: uuid("author_id")
      .references(() => linkedinAuthorDumpTable.id)
      .notNull(),

    createdAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    // Index Advisor recommendation - improves query cost from 84.42 to 70.79
    index("linkedin_post_posted_at_idx").on(table.postedAt.desc()),
    index("linkedin_post_posted_author_idx").on(table.postedAt.desc(), table.authorId),
  ],
)

export type LinkedinAuthorExperience = {
  company: string
  isCurrent: boolean
  title?: string
  startDate?: Date
  endDate?: Date
  location?: string
  description?: string
}

export type LinkedinAuthorEducation = {
  name: string
  title?: string
  startDate?: Date
  endDate?: Date
  description?: string
}

export const linkedinAuthorDumpTable = pgTable("linkedin_author_dump", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  name: text("name").notNull(),
  title: text("title").notNull(),
  authorURL: text("author_url"),
  avatar: text("avatar"),
  experience: jsonb("experience").notNull().default([]),
  education: jsonb("education").notNull().default([]),
  embedding: vector("embedding", { dimensions: 1024 }), // embedding for author profile
  createdAt: timestamp("updated_at").notNull().defaultNow(),
})

export const linkedinAuthorDumpRelations = relations(linkedinAuthorDumpTable, ({ many }) => ({
  posts: many(linkedinPostDumpTable),
}))

export const linkedinPostDumpRelations = relations(linkedinPostDumpTable, ({ one }) => ({
  author: one(linkedinAuthorDumpTable, {
    fields: [linkedinPostDumpTable.authorId],
    references: [linkedinAuthorDumpTable.id],
  }),
}))
