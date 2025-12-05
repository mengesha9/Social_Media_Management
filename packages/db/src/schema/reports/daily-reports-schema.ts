import { sql } from "drizzle-orm"
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const dailyReportsTable = pgTable("daily_reports", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  agentId: uuid("agent_id").notNull(),
  reportDate: timestamp("report_date").notNull(),

  // Report segments - stored as markdown text
  culturalReport: text("cultural_report").notNull(),
  feedReport: text("feed_report").notNull(),
  sentimentReport: text("sentiment_report").notNull(),

  // Metadata
  selectedTweetIds: jsonb("selected_tweet_ids").notNull().$type<string[]>(),
  totalTweetsAnalyzed: integer("total_tweets_analyzed").notNull(),
  generationDuration: integer("generation_duration_ms"),

  createdAt: timestamp("created_at")
    .notNull()
    .default(sql`now()`),
  updatedAt: timestamp("updated_at")
    .notNull()
    .default(sql`now()`),
})

export type DailyReport = typeof dailyReportsTable.$inferSelect
export type NewDailyReport = typeof dailyReportsTable.$inferInsert
