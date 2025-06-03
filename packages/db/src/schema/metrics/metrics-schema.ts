import { integer, uuid, timestamp, pgTable, text, jsonb } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { elizaAgentTable } from "../eliza/eliza-schema"
import { Tweet } from "../../types/agent"

// gonna change alot about agent runtime sessions later tho
export const agentMetricsTable = pgTable("agent_metrics", {
  time: timestamp("time").notNull(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  client: text("client").notNull(),
  likesSentCount: integer("likes_sent_count").notNull().default(0),
  postsSentCount: integer("posts_sent_count").notNull().default(0),
  repliesSentCount: integer("replies_sent_count").notNull().default(0),
  repostsSentCount: integer("reposts_sent_count").notNull().default(0),
  // quotesSentCount: integer("quotes_sent_count").notNull().default(0),
  followerCount: integer("follower_count").notNull().default(0),
  followingCount: integer("following_count").notNull().default(0),
  likesReceivedCount: integer("likes_received_count").notNull().default(0),
  repliesReceivedCount: integer("replies_received_count").notNull().default(0),
  repostsReceivedCount: integer("reposts_received_count").notNull().default(0),
})

// this table is used for ongoing sessions
export const ongoingAgentRuntimeSessionsTable = pgTable(
  "ongoing_agent_runtime_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => elizaAgentTable.id, { onDelete: "cascade" })
      .notNull(),
    userId: uuid("user_id")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    userTimeZone: text("user_time_zone").notNull(),
    startTime: timestamp("start_time").notNull(),
    lastHealthCheck: timestamp("last_health_check").notNull(),
    healthCheckFailures: integer("health_check_failures").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  }
)

// this is where we actually store the records of the runtime sessions
export const agentRuntimeSessionsTable = pgTable("agent_runtime_sessions", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  loggedMinutes: integer("logged_minutes").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const agentTopTweetsTable = pgTable("agent_top_tweets", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  tweet: text("tweet").notNull(),
  likesCount: integer("likes_count").notNull().default(0),
  repliesCount: integer("replies_count").notNull().default(0),
  repostsCount: integer("reposts_count").notNull().default(0),
  postedAt: timestamp("posted_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  tweetUrl: text("tweet_url").notNull(),
})

export const agentShutdownEventsTable = pgTable("agent_shutdown_events", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  shutdownTime: timestamp("shutdown_time").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const agentTweetDataDumpTable = pgTable("agent_tweet_data_dump", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  userName: text("user_name"),
  authorId: text("author_id"),
  type: text("type"),
  tweetCreatedAt: timestamp("tweet_created_at"),
  tweetId: text("tweet_id").notNull().unique(),
  tweetData: jsonb("tweet_data").$type<Tweet>().notNull(),
  createdAt: timestamp("scraped_at").notNull().defaultNow(),
})