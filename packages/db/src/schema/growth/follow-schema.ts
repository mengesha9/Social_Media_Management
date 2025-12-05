import {
  boolean,
  index,
  integer,
  pgEnum,
  pgSchema,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

// Create agents schema reference (tables will be in public schema but reference agents schema)
const agentSchema = pgSchema("agents")

// ============================================================================
// ENUMS
// ============================================================================

export const followPolicyEnum = pgEnum("follow_policy", [
  "unfollow_all_after_grace",
  "non_reciprocators_only",
  "keep_mutual_engagers",
  "retain_whitelist_only",
  "never_unfollow",
])

export const followModeEnum = pgEnum("follow_mode", ["disabled", "manual_approval", "auto"])

export const followStatusEnum = pgEnum("follow_status", [
  "queued",
  "followed",
  "unfollowed",
  "failed",
  "skipped",
])

export const followSourceEnum = pgEnum("follow_source", [
  "post_engagers",
  "similar_followers",
  "topic_search",
  "manual_upload",
  "community",
])

export const candidateStatusEnum = pgEnum("candidate_status", [
  "pending",
  "followed",
  "skipped",
  "expired",
])

// ============================================================================
// TABLE 1: FOLLOW SETTINGS
// ============================================================================

export const followSettingsTable = pgTable("follow_settings", {
  // Primary key
  agentId: uuid("agent_id")
    .primaryKey()
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),

  // Feature toggle
  enabled: boolean("enabled").notNull().default(false),
  mode: followModeEnum("mode").notNull().default("disabled"),

  // Rate limits (daily)
  dailyFollowLimit: integer("daily_follow_limit").notNull().default(150),
  dailyUnfollowLimit: integer("daily_unfollow_limit").notNull().default(150),

  // Timing controls (in seconds)
  minDelaySeconds: integer("min_delay_seconds").notNull().default(30),
  maxDelaySeconds: integer("max_delay_seconds").notNull().default(120),

  // Unfollow policy
  unfollowPolicy: followPolicyEnum("unfollow_policy").notNull().default("unfollow_all_after_grace"),
  gracePeriodDays: integer("grace_period_days").notNull().default(7),

  // Discovery settings
  minRelevanceScore: real("min_relevance_score").notNull().default(0.6),
  maxTotalFollowing: integer("max_total_following").default(2000), // Safety cap

  // Safety controls
  pauseOnRateLimit: boolean("pause_on_rate_limit").notNull().default(true),
  pauseOnErrors: boolean("pause_on_errors").notNull().default(true),
  errorThreshold: integer("error_threshold").notNull().default(3),

  // State tracking
  isPaused: boolean("is_paused").notNull().default(false),
  pausedReason: text("paused_reason"),
  pausedAt: timestamp("paused_at", { withTimezone: true }),

  // Metrics (denormalized for quick access)
  totalFollowed: integer("total_followed").notNull().default(0),
  totalUnfollowed: integer("total_unfollowed").notNull().default(0),
  lastFollowAt: timestamp("last_follow_at", { withTimezone: true }),
  lastUnfollowAt: timestamp("last_unfollow_at", { withTimezone: true }),

  // Timestamps
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

// ============================================================================
// TABLE 2: FOLLOW ACTIVITY (Audit log of all follow/unfollow actions)
// ============================================================================

export const followActivityTable = pgTable(
  "follow_activity",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    // Relations
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),

    // Target user
    targetUserId: text("target_user_id").notNull(), // Twitter user ID
    targetUsername: text("target_username").notNull(),
    targetName: text("target_name"),
    targetBio: text("target_bio"),
    targetFollowerCount: integer("target_follower_count"),
    targetFollowingCount: integer("target_following_count"),

    // Tracking
    status: followStatusEnum("status").notNull().default("queued"),
    followedAt: timestamp("followed_at", { withTimezone: true }),
    unfollowedAt: timestamp("unfollowed_at", { withTimezone: true }),

    // Discovery metadata
    source: followSourceEnum("source").notNull(),
    discoveredFrom: text("discovered_from"), // e.g., "tweet_123" or "user_456"
    relevanceScore: real("relevance_score"), // 0-1 score

    // Relationship tracking
    didFollowBack: boolean("did_follow_back").default(false),
    checkedFollowBackAt: timestamp("checked_follow_back_at", { withTimezone: true }),

    // Whitelist
    isWhitelisted: boolean("is_whitelisted").notNull().default(false),
    whitelistedAt: timestamp("whitelisted_at", { withTimezone: true }),
    whitelistedReason: text("whitelisted_reason"), // "manual" | "high_engagement" | "mutual_follow"

    // Error tracking
    errorMessage: text("error_message"),
    retryCount: integer("retry_count").notNull().default(0),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    // Indexes for common queries
    agentStatusIdx: index("follow_activity_agent_status_idx").on(table.agentId, table.status),
    targetUserIdx: index("follow_activity_target_user_idx").on(table.agentId, table.targetUserId),
    followedAtIdx: index("follow_activity_followed_at_idx").on(table.followedAt),
    statusIdx: index("follow_activity_status_idx").on(table.status),
  }),
)

// ============================================================================
// TABLE 3: FOLLOW CANDIDATES (Staging pool of discovered users)
// ============================================================================

export const followCandidatesTable = pgTable(
  "follow_candidates",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    // Relations
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),

    // Target user
    targetUserId: text("target_user_id").notNull(),
    targetUsername: text("target_username").notNull(),
    targetName: text("target_name"),
    targetBio: text("target_bio"),
    targetProfileImageUrl: text("target_profile_image_url"),

    // User metrics (for filtering)
    followerCount: integer("follower_count"),
    followingCount: integer("following_count"),
    tweetCount: integer("tweet_count"),
    isVerified: boolean("is_verified").default(false),
    accountCreatedAt: timestamp("account_created_at", { withTimezone: true }),

    // Scoring (0-1 scale)
    relevanceScore: real("relevance_score").notNull(), // How relevant to agent's topics
    activityScore: real("activity_score"), // How active they are
    healthScore: real("health_score"), // Account health (follower/following ratio)
    engagementScore: real("engagement_score"), // How much they engage
    totalScore: real("total_score").notNull(), // Weighted average

    // Discovery metadata
    discoveryMethod: followSourceEnum("discovery_method").notNull(),
    discoveredFrom: text("discovered_from"), // Source tweet/user ID
    discoveryContext: text("discovery_context"), // Why we think they're relevant

    // Status
    status: candidateStatusEnum("status").notNull().default("pending"),

    // Activity tracking (linked to follow_activity)
    followActivityId: uuid("follow_activity_id").references(() => followActivityTable.id),

    // Expiration
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), // Auto-expire after 7 days

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    // Indexes for common queries
    agentStatusIdx: index("follow_candidates_agent_status_idx").on(table.agentId, table.status),
    scoreIdx: index("follow_candidates_score_idx").on(table.agentId, table.totalScore),
    targetUserIdx: index("follow_candidates_target_user_idx").on(table.agentId, table.targetUserId),
    expiresAtIdx: index("follow_candidates_expires_at_idx").on(table.expiresAt),
  }),
)

// ============================================================================
// TABLE 4: FOLLOW SIMILAR ACCOUNTS (Competitor / lookalike sources)
// ============================================================================

export const followSimilarAccountsTable = pgTable(
  "follow_similar_accounts",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),

    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),

    platform: text("platform").notNull().default("twitter"),
    targetAccountId: text("target_account_id").notNull(),
    targetUsername: text("target_username"),
    notes: text("notes"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    agentPlatformAccountIdx: index("follow_similar_accounts_agent_platform_account_idx").on(
      table.agentId,
      table.platform,
      table.targetAccountId,
    ),
  }),
)

// ============================================================================
// TYPE EXPORTS
// ============================================================================

export type FollowSettings = typeof followSettingsTable.$inferSelect
export type NewFollowSettings = typeof followSettingsTable.$inferInsert

export type FollowActivity = typeof followActivityTable.$inferSelect
export type NewFollowActivity = typeof followActivityTable.$inferInsert

export type FollowCandidate = typeof followCandidatesTable.$inferSelect
export type NewFollowCandidate = typeof followCandidatesTable.$inferInsert

export type FollowSimilarAccount = typeof followSimilarAccountsTable.$inferSelect
export type NewFollowSimilarAccount = typeof followSimilarAccountsTable.$inferInsert
