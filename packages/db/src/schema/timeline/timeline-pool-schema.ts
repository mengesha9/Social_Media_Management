import { boolean, integer, jsonb, pgTable, text, timestamp, uuid, index } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

// Timeline pooling system for sharing fetched tweets across agents
export const timelinePoolTable = pgTable(
  "timeline_pool",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    
    // Source information
    sourceAgentId: uuid("source_agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    fetchedByUsername: text("fetched_by_username").notNull(), // Username of the agent that fetched this
    
    // Timeline details
    timelineType: text("timeline_type").notNull(), // "home", "following"
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    
    // Tweet data
    tweetData: jsonb("tweet_data").$type<PooledTweet[]>().notNull(),
    tweetCount: integer("tweet_count").notNull().default(0),
    
    // Metadata
    apiCallsUsed: integer("api_calls_used").notNull().default(1), // Track API cost
    rateLimit: jsonb("rate_limit").$type<RateLimitInfo>(), // Store rate limit info from response
    
    // Sharing stats
    sharedWithAgents: jsonb("shared_with_agents").$type<string[]>().default([]), // Track which agents used this data
    shareCount: integer("share_count").notNull().default(0),
    
    // Expiry and cleanup
    isStale: boolean("is_stale").notNull().default(false),
    expiresAt: timestamp("expires_at", { withTimezone: true }), // Auto-expire old data
    
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("timeline_pool_source_agent_idx").on(table.sourceAgentId),
    index("timeline_pool_timeline_type_idx").on(table.timelineType),
    index("timeline_pool_fetched_at_idx").on(table.fetchedAt),
    index("timeline_pool_expires_at_idx").on(table.expiresAt),
    index("timeline_pool_is_stale_idx").on(table.isStale),
  ],
)

// Hot refresh tracking to prevent immediate timeline fetches
export const hotRefreshTrackingTable = pgTable(
  "hot_refresh_tracking",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    
    // Instance tracking
    instanceId: text("instance_id").notNull(), // Unique ID for each server instance
    startupTime: timestamp("startup_time", { withTimezone: true }).notNull().defaultNow(),
    
    // Last actions
    lastTimelineFetch: timestamp("last_timeline_fetch", { withTimezone: true }),
    lastAgentStart: timestamp("last_agent_start", { withTimezone: true }),
    
    // Hot refresh detection
    isHotRefresh: boolean("is_hot_refresh").notNull().default(false),
    consecutiveStarts: integer("consecutive_starts").notNull().default(0),
    
    // Cooldown management
    timelineFetchCooldownUntil: timestamp("timeline_fetch_cooldown_until", { withTimezone: true }),
    
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("hot_refresh_instance_id_idx").on(table.instanceId),
    index("hot_refresh_startup_time_idx").on(table.startupTime),
    index("hot_refresh_cooldown_idx").on(table.timelineFetchCooldownUntil),
  ],
)

// Types for the pooled timeline system
export type PooledTweet = {
  id: string
  text: string
  userId: string
  username: string
  userAvatar?: string
  userFollowers?: number
  
  // Engagement metrics
  retweets: number
  likes: number
  replies: number
  views?: number
  
  // Content
  photos: Array<{
    id: string
    url: string
    alt_text?: string
  }>
  videos: Array<{
    id: string
    preview: string
    url?: string
  }>
  urls: string[]
  mentions: Array<{
    id: string
    username: string
    name: string
  }>
  hashtags: string[]
  
  // Timeline metadata
  conversationId?: string
  inReplyToStatusId?: string
  isReply: boolean
  isRetweet: boolean
  isQuoted: boolean
  quotedStatusId?: string
  
  // Timestamps
  timestamp: number
  timeParsed: Date
  
  // URL and misc
  permanentUrl: string
  poll?: any
}

export type RateLimitInfo = {
  limit: number
  remaining: number
  resetTime: Date
  endpoint: string
}