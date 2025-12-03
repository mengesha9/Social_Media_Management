import { integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { agentsTable, credentialsTable } from "../sigma/sigma-schema"

export const agentMetricsTable = pgTable(
  "agent_metrics",
  {
    time: timestamp("time").notNull(),
    credentialsId: uuid("credentials_id")
      .references(() => credentialsTable.id, { onDelete: "cascade" })
      .notNull(),
    followerCount: integer("follower_count").notNull().default(0),
    likesSentCount: integer("likes_sent_count").notNull().default(0),
    postsSentCount: integer("posts_sent_count").notNull().default(0),
    repliesSentCount: integer("replies_sent_count").notNull().default(0),
    repostsSentCount: integer("reposts_sent_count").notNull().default(0),
    quotesSentCount: integer("quotes_sent_count").notNull().default(0),
  },
  (table) => ({
    uniqueTimeCredentials: unique().on(table.time, table.credentialsId),
  }),
)

export const agentTopTweetsTable = pgTable("agent_top_tweets", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  tweet: text("tweet").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  repliesCount: integer("replies_count").notNull().default(0),
  repostsCount: integer("reposts_count").notNull().default(0),
  postedAt: timestamp("posted_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  tweetUrl: text("tweet_url").notNull(),
})
