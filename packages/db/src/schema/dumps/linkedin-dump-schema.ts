import { relations } from "drizzle-orm"
import { index, jsonb, pgTable, text, timestamp, uuid, vector } from "drizzle-orm/pg-core"
import { linkedinScrapeJobsTable } from "./linkedin-scrape-jobs-schema"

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

    sourceType: text("source_type").notNull().default("manual"), // 'manual' | 'scraped'
    sourceJobId: uuid("source_job_id").references(() => linkedinScrapeJobsTable.id, {
      onDelete: "set null",
    }), // FK to linkedin_scrape_jobs, nullable

    createdAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("linkedin_post_dump_source_job_id_idx").on(table.sourceJobId),
    index("linkedin_post_dump_source_type_idx").on(table.sourceType),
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
  scrapeJob: one(linkedinScrapeJobsTable, {
    fields: [linkedinPostDumpTable.sourceJobId],
    references: [linkedinScrapeJobsTable.id],
  }),
}))
