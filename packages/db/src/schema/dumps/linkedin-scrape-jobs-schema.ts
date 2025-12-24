import { relations } from "drizzle-orm"
import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { linkedinScrapeJobStatusEnum } from "../shared/enums-schema"
import { linkedinPostDumpTable } from "./linkedin-dump-schema"
import { linkedinKeywordSearchesTable } from "./linkedin-keyword-searches-schema"
import { linkedinScrapeLogsTable } from "./linkedin-scrape-logs-schema"

export const linkedinScrapeJobsTable = pgTable(
  "linkedin_scrape_jobs",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    keywordSearchId: uuid("keyword_search_id")
      .references(() => linkedinKeywordSearchesTable.id, { onDelete: "cascade" })
      .notNull(),
    status: linkedinScrapeJobStatusEnum("status").notNull().default("running"),
    postsScraped: integer("posts_scraped").notNull().default(0),
    postsInserted: integer("posts_inserted").notNull().default(0), // After deduplication
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
    accountLabel: text("account_label"), // Which account/cookie was used (do NOT store cookies)
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    index("linkedin_scrape_jobs_keyword_search_id_idx").on(table.keywordSearchId),
    index("linkedin_scrape_jobs_status_idx").on(table.status),
    index("linkedin_scrape_jobs_started_at_idx").on(table.startedAt),
  ],
)

export const linkedinScrapeJobsRelations = relations(linkedinScrapeJobsTable, ({ one, many }) => ({
  keywordSearch: one(linkedinKeywordSearchesTable, {
    fields: [linkedinScrapeJobsTable.keywordSearchId],
    references: [linkedinKeywordSearchesTable.id],
  }),
  logs: many(linkedinScrapeLogsTable),
  posts: many(linkedinPostDumpTable),
}))
