import { relations } from "drizzle-orm"
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSchema,
  real,
  text,
  timestamp,
  unique,
  uuid,
  vector,
} from "drizzle-orm/pg-core"
import { actionsTable } from "../actions/action-schema"
import { agencyBucketsTable, agencyTable, clientAgentAccessTable } from "../agency/agency-schema"
import { charactersTable } from "../character/character-schema"
import { documentUploadsTable } from "../documents/documents-schema"
import { imageUploadsTable } from "../images/images-schema"
import {
  agentClientEnum,
  agentStatusEnum,
  agentUserLogsLevelEnum,
  pendingSettingsStatusEnum,
  settingsTypeEnum,
} from "../shared/enums-schema"
import { usersTable } from "../user/user-schema"
import { videoUploadsTable } from "../videos/videos-schema"
import { AgentUserLog, CredentialsError } from "./sigma-types"

export const agentSchema = pgSchema("agents")

// {
//   "client": "twitter",
//   "username": "j_clem_dog",
//   "email": "jacobclement108@gmail.com",
//   "password": "Rougay06!"
// }

export type TwitterCredentials = {
  client: (typeof agentClientEnum.enumValues)[0]
  username: string
  email: string
  password: string
  twoFactorSecret?: string
  cookieData?: any
}

export type TwitterCredentialsOAuth = {
  client: (typeof agentClientEnum.enumValues)[0]
  username: string
  email: string
  profileImageUrl?: string
  oauthData: {
    clientId: string
    userId: string
    accessToken: string
    refreshToken?: string
    expiresAt: Date
    scope: string
  }
}

export type LinkedInCredentials = {
  client: (typeof agentClientEnum.enumValues)[1]
  name: string
  picture: string
  email: string
  linkedinId: string
  vanityName?: string // Profile URL slug (e.g., "john-doe" for linkedin.com/in/john-doe)
  idToken: string
  refreshToken: string
  refreshTokenExpiresAt: Date
  accessToken: string
  expiresAt: Date
  tokenType?: string
  scope: string
}

export type RedditCredentialsOAuth = {
  client: "reddit"
  username: string
  userId: string
  oauthData: {
    accessToken: string
    refreshToken: string
    expiresAt: Date
    scope: string
  }
}

export type BehaviorEnum = "auto" | "approval" | "disabled"

// {
//   "client": "twitter",
//   "likeBehavior": "approval",
//   "postBehavior": "approval",
//   "quoteBehavior": "approval",
//   "replyBehavior": "approval",
//   "repostBehavior": "approval",
//   "canPostImages": true,
//   "maxLikesPerWeek": 700,
//   "maxPostsPerWeek": 7000,
//   "maxQuotesPerWeek": 700,
//   "maxRepliesPerWeek": 700,
//   "maxRepostsPerWeek": 700,
//   "timelines": [
//     {
//       "name": "home",
//       "enabled": true
//     },
//     {
//       "name": "following",
//       "enabled": true
//     }
//   ]
// }

type TimelineOption = {
  name: "home" | "following" // will eventually be changed to string for custom timelines
  idType?: "user" | "community" // not implemented yet
  id?: string // not implemented yet
  weight?: number // not implemented yet
  enabled: boolean
}

export type KnowledgeGroundingMode = "loose" | "strict"

export type KnowledgeGroundingConfig = {
  enabled: boolean
  mode: KnowledgeGroundingMode
}

export type TwitterAgentSettings = {
  client: (typeof agentClientEnum.enumValues)[0]
  postBehavior: BehaviorEnum
  replyBehavior: BehaviorEnum
  repostBehavior: BehaviorEnum
  quoteBehavior: BehaviorEnum
  likeBehavior: BehaviorEnum
  maxPostsPerWeek: number
  maxRepliesPerWeek: number
  maxRepostsPerWeek: number
  maxQuotesPerWeek: number
  maxLikesPerWeek: number
  canPostImages: boolean

  timelines: TimelineOption[]

  // Community engagement settings (Pro feature)
  communityLikeEnabled?: boolean
  communityEngagementRate?: number // 0.1 to 0.5 (10% to 50%)
  communityDelayMinMinutes?: number // Min delay before liking
  communityDelayMaxMinutes?: number // Max delay before liking

  // Auto-reply frequency settings
  replyRate?: number // 0.0 to 1.0 (0% to 100%), default 1.0
  minConfidence?: number // 0.0 to 1.0, minimum topic similarity score, default 0.6
  dailyReplyCap?: number // Maximum replies per day (agent-wide), default 50

  knowledgeGrounding?: {
    auto?: KnowledgeGroundingConfig
    manual?: KnowledgeGroundingConfig
  }
  allowedLanguages?: string[]

  // Article discovery settings
  articleDiscoveryEnabled?: boolean
  articleDiscoverySearchTerms?: string[]
  articleDiscoveryMinHours?: number
  articleDiscoveryMaxHours?: number
  articleDiscoveryOnlyMode?: boolean
  articleDiscoveryRatio?: number

  dmBehavior?: BehaviorEnum
  maxDmsPerDay?: number
  maxDmsPerWeek?: number
}

// {
//   "client": "linkedin",
//   "postBehavior": "approval",
//   "replyBehavior": "approval",
//   "reactionBehavior": "approval",
//   "canPostImages": true,
//   "maxPostsPerWeek": 7,
//   "maxRepliesPerWeek": 7,
//   "maxReactionsPerWeek": 7
// }

export type LinkedinAgentSettings = {
  client: (typeof agentClientEnum.enumValues)[1]
  postBehavior: BehaviorEnum | "draft"
  replyBehavior: BehaviorEnum
  reactionBehavior: BehaviorEnum
  maxPostsPerWeek: number
  maxRepliesPerWeek: number
  maxReactionsPerWeek: number
  canPostImages: boolean

  // Community engagement settings (Pro feature)
  communityLikeEnabled?: boolean
  communityEngagementRate?: number // 0.1 to 0.5 (10% to 50%)
  communityDelayMinMinutes?: number // Min delay before liking
  communityDelayMaxMinutes?: number // Max delay before liking

  // Auto-reply frequency settings
  replyRate?: number // 0.0 to 1.0 (0% to 100%), default 1.0
  minConfidence?: number // 0.0 to 1.0, minimum topic similarity score, default 0.6
  dailyReplyCap?: number // Maximum replies per day (agent-wide), default 50

  knowledgeGrounding?: {
    auto?: KnowledgeGroundingConfig
    manual?: KnowledgeGroundingConfig
  }

  articleDiscoveryEnabled?: boolean
  articleDiscoverySearchTerms?: string[]
  articleDiscoveryMinHours?: number
  articleDiscoveryMaxHours?: number
  articleDiscoveryOnlyMode?: boolean
  articleDiscoveryRatio?: number

  // Track if keywords were auto-generated on first agent start (one-time only)
  keywordsAutoGenerated?: boolean
}

export type RedditAgentSettings = {
  client: "reddit"
  postBehavior: BehaviorEnum
  commentBehavior: BehaviorEnum
  upvoteBehavior: BehaviorEnum
  maxPostsPerDay: number
  maxPostsPerWeek: number
  maxCommentsPerDay: number
  maxCommentsPerWeek: number
  maxUpvotesPerDay: number
  maxUpvotesPerWeek: number
  targetSubreddits: string[]
  karmaTargets: {
    beginner: string[]
    primary: string[]
  }
  minKarmaToEngage: number
  avoidNSFW: boolean
  engagementLevel: "low" | "medium" | "high"
  sortBy?: "hot" | "new" | "rising" | "top"
  preferredSort?: "hot" | "new" | "rising" | "top" | "controversial"

  // Community engagement settings (Pro feature)
  communityUpvoteEnabled?: boolean
  communityEngagementRate?: number // 0.1 to 0.5 (10% to 50%)
  communityDelayMinMinutes?: number // Min delay before upvoting
  communityDelayMaxMinutes?: number // Max delay before upvoting

  // Auto-reply frequency settings
  replyRate?: number // 0.0 to 1.0 (0% to 100%), default 1.0
  minConfidence?: number // 0.0 to 1.0, minimum topic similarity score, default 0.6
  dailyReplyCap?: number // Maximum replies per day (agent-wide), default 50

  // Article discovery settings
  articleDiscoveryEnabled?: boolean
  articleDiscoverySearchTerms?: string[]
  articleDiscoveryMinHours?: number
  articleDiscoveryMaxHours?: number
  articleDiscoveryOnlyMode?: boolean
  articleDiscoveryRatio?: number
}

export type AgentSettings = TwitterAgentSettings | LinkedinAgentSettings | RedditAgentSettings

export type AgentCredentials =
  | TwitterCredentials
  | TwitterCredentialsOAuth
  | LinkedInCredentials
  | RedditCredentialsOAuth

export type CadenceDayPreference = {
  day: string
  weight: number
}

export type CadenceHourBlockPreference = {
  startHour: number
  endHour: number
  weight: number
}

export type CadenceTypeDistribution = {
  original: number
  reply: number
  comment: number
  repost: number
  engagement: number
}

export type CadenceSnapshot = {
  version: number
  timeframeWeeks: number
  timezone: string
  dataWindow: {
    start: string
    end: string
  }
  sampleSize: number
  avgPostsPerWeek: number
  avgRepliesPerWeek: number
  avgEngagementsPerWeek: number
  preferredDays: CadenceDayPreference[]
  preferredHourBlocks: CadenceHourBlockPreference[]
  typeDistribution: CadenceTypeDistribution
  platformMix: Record<string, number>
  quietHours?: { start: string; end: string } | null
  confidenceScore: number
  mode: "authentic" | "engagement_max"
  source: "memories" | "fallback"
}

// Memory system types - Simplified for efficiency
export type MemoryAction =
  | "post"
  | "reply"
  | "like"
  | "repost"
  | "quote"
  | "knowledge"
  | "interaction"
  | "fetch"

export type MemoryStatus = "pending" | "approved" | "rejected" | "executed"

export const agentTypeEnum = pgEnum("agent_type", ["engagement_only", "full_access", "agency"])

export type MemoryFeedback = {
  score: number // -1 to 1, negative for poor feedback, positive for good
  reason?: string
  keywords?: string[]
  type?: string
  userId?: string
  timestamp?: Date | string
  analysis?: Record<string, unknown>
}

export const agentsTable = agentSchema.table("agents", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  name: text("name").notNull(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  characterId: uuid("character_id").references(() => charactersTable.id, {
    onDelete: "cascade",
  }),
  type: agentTypeEnum("type").notNull().default("engagement_only"),
  client: agentClientEnum("client").notNull(),
  status: agentStatusEnum("status").notNull().default("stopped"),
  statusReason: text("status_reason"), // Reason for status change (e.g., "Stopped due to plan downgrade")
  lastActivity: timestamp("last_activity"),
  credentialsId: uuid("credentials_id").references(() => credentialsTable.id, {
    onDelete: "set null",
  }),
  agencyBucketId: uuid("agency_bucket_id").references(() => agencyBucketsTable.id, {
    onDelete: "cascade",
  }),
  isDraft: boolean("is_draft").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  proxyCountry: text("proxy_country"),
  proxyState: text("proxy_state"),
  proxyCity: text("proxy_city"),
  proxyZip: text("proxy_zip"),
  proxyLocationSelected: boolean("proxy_location_selected").notNull().default(false),
  firstStartOnboardingCompleted: boolean("first_start_onboarding_completed")
    .notNull()
    .default(false),
})

export const agentRelations = relations(agentsTable, ({ many, one }) => ({
  user: one(usersTable, {
    fields: [agentsTable.userId],
    references: [usersTable.id],
  }),
  character: one(charactersTable, {
    fields: [agentsTable.characterId],
    references: [charactersTable.id],
  }),
  credentials: one(credentialsTable, {
    fields: [agentsTable.credentialsId],
    references: [credentialsTable.id],
  }),
  settings: one(agentSettingsTable, {
    fields: [agentsTable.id],
    references: [agentSettingsTable.agentId],
  }),
  logs: many(agentLogsTable),
  memories: many(memoriesTable),
  actions: many(actionsTable),
  images: many(imageUploadsTable),
  documents: many(documentUploadsTable),
  videos: many(videoUploadsTable),
  agencyBucket: one(agencyBucketsTable, {
    fields: [agentsTable.agencyBucketId],
    references: [agencyBucketsTable.id],
  }),
  clientAccess: many(clientAgentAccessTable),
}))

// ik this is shitty but i just want ts and to get this done quickly
export const credentialsTable = agentSchema.table("credentials", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  agencyId: uuid("agency_id").references(() => agencyTable.id, {
    onDelete: "cascade",
  }),
  client: agentClientEnum("client").notNull(),
  data: jsonb("data").$type<AgentCredentials>().notNull(),
  lastError: jsonb("last_error").$type<CredentialsError>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const credentialsRelations = relations(credentialsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [credentialsTable.userId],
    references: [usersTable.id],
  }),
  agency: one(agencyTable, {
    fields: [credentialsTable.agencyId],
    references: [agencyTable.id],
  }),
  agent: one(agentsTable, {
    fields: [credentialsTable.id],
    references: [agentsTable.credentialsId],
  }),
  oauthTokens: many(oauthTokensTable),
  quotaUsage: one(quotaUsageTable, {
    fields: [credentialsTable.id],
    references: [quotaUsageTable.credentialsId],
  }),
}))

export const oauthTokensTable = agentSchema.table(
  "oauth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    credentialsId: uuid("credentials_id").references(() => credentialsTable.id, {
      onDelete: "cascade",
    }),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token"),
    tokenType: text("token_type").default("bearer"),
    expiresAt: timestamp("expires_at"),
    scope: text("scope"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("oauth_tokens_credentials_created_at_idx").on(t.credentialsId, t.createdAt)],
)

// Latest token selection semantics:
// We treat oauthTokensTable as append-only history. To get the live token set,
// select by credentialsId ordered by createdAt DESC LIMIT 1.
// Supporting index: oauth_tokens_credentials_created_at_idx (credentials_id, created_at)

export const oauthTokensRelations = relations(oauthTokensTable, ({ one }) => ({
  credentials: one(credentialsTable, {
    fields: [oauthTokensTable.credentialsId],
    references: [credentialsTable.id],
  }),
}))

export const quotaUsageTable = agentSchema.table("quota_usage", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  credentialsId: uuid("credentials_id")
    .references(() => credentialsTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  monthlyReads: integer("monthly_reads").default(0).notNull(),
  monthlyWrites: integer("monthly_writes").default(0).notNull(),
  intervalTweets: integer("interval_tweets").default(0).notNull(),
  intervalStartTime: timestamp("interval_start_time").defaultNow().notNull(),
  monthStartTime: timestamp("month_start_time").defaultNow().notNull(),
  endpointUsage: jsonb("endpoint_usage"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const quotaUsageRelations = relations(quotaUsageTable, ({ one }) => ({
  credentials: one(credentialsTable, {
    fields: [quotaUsageTable.credentialsId],
    references: [credentialsTable.id],
  }),
}))

export const agentSettingsTable = agentSchema.table(
  "agent_settings",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id").references(() => agentsTable.id, {
      onDelete: "cascade",
    }),
    settings: jsonb("settings").$type<AgentSettings>().notNull(),
  },
  (table) => [
    // Index Advisor recommendation - improves agent data joins 8x
    index("agent_settings_agent_id_idx").on(table.agentId),
  ],
)

export const memoriesTable = agentSchema.table(
  "memories",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),

    // Core fields
    action: text("action").notNull(), // "post", "reply", "like", etc.
    content: text("content").notNull(), // The actual content
    platform: text("platform").notNull(), // "twitter", "linkedin", etc.

    // Semantic search
    embedding: vector("embedding", { dimensions: 1024 }), // Rich embedding with ALL context

    // Essential metadata
    status: text("status").notNull().default("pending"), // "pending", "approved", "rejected", "executed"
    feedback: jsonb("feedback").$type<MemoryFeedback>(), // Simple feedback object

    // References
    platformId: text("platform_id"), // Original tweet/post ID if applicable
    targetUserId: text("target_user_id"), // User this action is about/to

    // Simple search helpers
    tags: jsonb("tags").$type<string[]>(), // ["exciting", "cars", "approved"] for filtering

    // Timestamps
    createdAt: timestamp("created_at").defaultNow().notNull(),
    executedAt: timestamp("executed_at"),
  },
  (table) => [
    // Existing indexes
    index("memories_agent_id_idx").on(table.agentId),
    index("memories_action_idx").on(table.action),
    index("memories_platform_idx").on(table.platform),
    index("memories_status_idx").on(table.status),
    index("memories_created_at_idx").on(table.createdAt),

    // NEW: Index Advisor recommendation - 134x improvement!
    index("memories_platform_id_idx").on(table.platformId),

    // NEW: Composite indexes for common query patterns
    index("memories_agent_action_platform_status_idx").on(
      table.agentId,
      table.action,
      table.platform,
      table.status,
    ),
  ],
)

export const memoriesRelations = relations(memoriesTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [memoriesTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const cadenceSnapshotsTable = agentSchema.table(
  "cadence_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    platform: agentClientEnum("platform").notNull(),
    snapshot: jsonb("snapshot").$type<CadenceSnapshot>().notNull(),
    dataWindowStart: timestamp("data_window_start").notNull(),
    dataWindowEnd: timestamp("data_window_end").notNull(),
    sampleSize: integer("sample_size").notNull().default(0),
    confidenceScore: real("confidence_score").notNull().default(0),
    source: text("source").notNull().default("memories"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("cadence_snapshots_agent_platform_idx").on(table.agentId, table.platform),
    index("cadence_snapshots_platform_idx").on(table.platform),
  ],
)

export const cacheTable = agentSchema.table(
  "cache",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id").references(() => agentsTable.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    expiresAt: timestamp("expires_at"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    unique().on(t.agentId, t.key),
    // Performance index for cache lookups
    index("cache_agent_id_idx").on(t.agentId),
  ],
)

// for user facing logs
export const agentUserLogsTable = agentSchema.table("agent_user_logs", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id").references(() => agentsTable.id, {
    onDelete: "cascade",
  }),
  level: agentUserLogsLevelEnum("level").notNull(),
  data: jsonb("data").$type<AgentUserLog>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

// Agent activity logs for monitoring and debugging
export const agentLogsTable = agentSchema.table(
  "agent_logs",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    level: text("level").notNull(), // error, warn, info, debug, fatal
    message: text("message").notNull(),
    data: jsonb("data"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    // Index Advisor recommendation - improves agent data joins 8x
    index("agent_logs_agent_id_idx").on(table.agentId),
  ],
)

export const agentLogsRelations = relations(agentLogsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentLogsTable.agentId],
    references: [agentsTable.id],
  }),
}))

// Agent ownership locks for Docker Swarm coordination
export const agentLocksTable = agentSchema.table("agent_locks", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, {
      onDelete: "cascade",
    })
    .notNull()
    .unique(),
  instanceId: text("instance_id").notNull(), // Unique identifier for each Docker instance
  lockKey: text("lock_key").notNull(), // PostgreSQL advisory lock key
  acquiredAt: timestamp("acquired_at").defaultNow().notNull(),
  lastHeartbeat: timestamp("last_heartbeat").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
})

export const agentLocksRelations = relations(agentLocksTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentLocksTable.agentId],
    references: [agentsTable.id],
  }),
}))

// Add new fields to agents table for better coordination
export const agentCoordinationTable = agentSchema.table("agent_coordination", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, {
      onDelete: "cascade",
    })
    .notNull()
    .unique(),
  ownerInstanceId: text("owner_instance_id"), // Which instance currently owns this agent
  lastStatusUpdate: timestamp("last_status_update").defaultNow().notNull(),
  failoverCount: real("failover_count").default(0).notNull(), // Track how many times ownership has changed
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const agentCoordinationRelations = relations(agentCoordinationTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentCoordinationTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const agentQuietHoursStateTable = agentSchema.table("agent_quiet_hours_state", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, {
      onDelete: "cascade",
    })
    .notNull()
    .unique(),
  wasAutoStopped: boolean("was_auto_stopped").default(false).notNull(),
  statusBeforeQuietHours: text("status_before_quiet_hours"),
  autoStoppedAt: timestamp("auto_stopped_at"),
  lastQuietHoursStart: timestamp("last_quiet_hours_start"),
  lastQuietHoursEnd: timestamp("last_quiet_hours_end"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const agentQuietHoursStateRelations = relations(agentQuietHoursStateTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentQuietHoursStateTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const agentPendingSettingsTable = agentSchema.table(
  "agent_pending_settings",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    settingsType: settingsTypeEnum("settings_type").notNull(),
    settings: jsonb("settings").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    appliedAt: timestamp("applied_at"),
    status: pendingSettingsStatusEnum("status").default("pending").notNull(),
  },
  (table) => [
    index("agent_pending_settings_agent_id_idx").on(table.agentId),
    index("agent_pending_settings_status_idx").on(table.status),
  ],
)

export const agentPendingSettingsRelations = relations(agentPendingSettingsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [agentPendingSettingsTable.agentId],
    references: [agentsTable.id],
  }),
}))
