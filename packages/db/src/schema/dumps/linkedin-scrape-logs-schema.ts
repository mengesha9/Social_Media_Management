import { relations } from "drizzle-orm"
import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { linkedinScrapeLogLevelEnum } from "../shared/enums-schema"
import { linkedinScrapeJobsTable } from "./linkedin-scrape-jobs-schema"

export const linkedinScrapeLogsTable = pgTable(
  "linkedin_scrape_logs",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    jobId: uuid("job_id")
      .references(() => linkedinScrapeJobsTable.id, { onDelete: "cascade" })
      .notNull(),
    level: linkedinScrapeLogLevelEnum("level").notNull(),
    message: text("message").notNull(),
    metadata: jsonb("metadata"), // Additional context as JSON
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("linkedin_scrape_logs_job_id_idx").on(table.jobId),
    index("linkedin_scrape_logs_created_at_idx").on(table.createdAt),
  ],
)

export const linkedinScrapeLogsRelations = relations(linkedinScrapeLogsTable, ({ one }) => ({
  job: one(linkedinScrapeJobsTable, {
    fields: [linkedinScrapeLogsTable.jobId],
    references: [linkedinScrapeJobsTable.id],
  }),
}))
