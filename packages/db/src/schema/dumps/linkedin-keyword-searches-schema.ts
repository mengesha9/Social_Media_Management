import { relations } from "drizzle-orm"
import { boolean, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { linkedinScrapeJobsTable } from "./linkedin-scrape-jobs-schema"

export const linkedinKeywordSearchesTable = pgTable(
  "linkedin_keyword_searches",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    userId: uuid("user_id")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    keywords: text("keywords").notNull(),
    searchUrl: text("search_url").notNull(), // Store constructed LinkedIn search URL for traceability
    sortBy: text("sort_by").notNull().default("recent"), // "recent" or "relevant"
    pollingIntervalMinutes: integer("polling_interval_minutes").notNull(), // Minimum 10
    maxResultsPerScrape: integer("max_results_per_scrape").notNull(), // Clamped 1..10
    nextScheduledAt: timestamp("next_scheduled_at").notNull(),
    lastScrapedAt: timestamp("last_scraped_at"),
    isActive: boolean("is_active").notNull().default(true),
    totalPostsScraped: integer("total_posts_scraped").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("linkedin_keyword_searches_user_id_idx").on(table.userId),
    index("linkedin_keyword_searches_next_scheduled_at_idx").on(table.nextScheduledAt),
    index("linkedin_keyword_searches_is_active_idx").on(table.isActive),
  ],
)

export const linkedinKeywordSearchesRelations = relations(
  linkedinKeywordSearchesTable,
  ({ many }) => ({
    scrapeJobs: many(linkedinScrapeJobsTable),
  }),
)
