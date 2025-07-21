import {
  pgSchema,
  text,
  timestamp,
  uuid,
  jsonb,
  vector,
  real,
  index,
  unique,
  boolean,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "../character/character-schema"
import { actionsTable } from "../actions/action-schema"
import { relations } from "drizzle-orm"
import { AgentUserLog, CredentialsError } from "./sigma-types"
import {
  agentClientEnum,
  memoryTypeEnum,
  agentUserLogsLevelEnum,
  agentStatusEnum,
} from "../shared/enums-schema"
import { imageUploadsTable } from "../images/images-schema"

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
}

export type LinkedInCredentials = {
  client: (typeof agentClientEnum.enumValues)[1]
  name: string
  picture: string
  email: string
  linkedinId: string
  idToken: string
  accessToken: string
  expiresAt: Date
  tokenType: string
  scope: string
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
//   "maxPostsPerWeek": 700,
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
}

export type AgentSettings = TwitterAgentSettings | LinkedinAgentSettings

export type AgentCredentials = TwitterCredentials | LinkedInCredentials

// Memory system types
export type MemoryContent = {
  text: string
}

export type MemoryFeedback = {
  score?: number // -1 to 1, negative for poor feedback, positive for good
  type?: "helpful" | "irrelevant" | "outdated" | "inaccurate" | "excellent"
  reason?: string
  userId?: string
  timestamp?: Date
}

export type MemoryContext = {
  id: string
  platform: "twitter" | "linkedin" | "system"
  type:
    | "thread"
    | "conversation"
    | "user_interaction"
    | "post_chain"
    | "topic"
    | "event"
    | "creation_post"
    | "character_evolution"
    | "character_validation"
  metadata?: Record<string, any>
}

export type MemoryType = "message" | "post" | "interaction" | "knowledge" | "system"

export const agentsTable = agentSchema.table("agents", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  name: text("name").notNull(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  characterId: uuid("character_id").references(() => charactersTable.id, {
    onDelete: "cascade",
  }),
  client: agentClientEnum("client").notNull(),
  status: agentStatusEnum("status").notNull().default("stopped"),
  statusReason: text("status_reason"), // Reason for status change (e.g., "Stopped due to plan downgrade")
  lastActivity: timestamp("last_activity"),
  credentialsId: uuid("credentials_id").references(() => credentialsTable.id, {
    onDelete: "set null",
  }),
  isDraft: boolean("is_draft").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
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
}))

// ik this is shitty but i just want ts and to get this done quickly
export const credentialsTable = agentSchema.table("credentials", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  client: agentClientEnum("client").notNull(),
  data: jsonb("data").$type<AgentCredentials>().notNull(),
  lastError: jsonb("last_error").$type<CredentialsError>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const credentialsRelations = relations(credentialsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [credentialsTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [credentialsTable.id],
    references: [agentsTable.credentialsId],
  }),
}))

export const agentSettingsTable = agentSchema.table("agent_settings", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id").references(() => agentsTable.id, {
    onDelete: "cascade",
  }),
  settings: jsonb("settings").$type<AgentSettings>().notNull(),
})

export const memoriesTable = agentSchema.table(
  "memories",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, {
        onDelete: "cascade",
      })
      .notNull(),
    type: memoryTypeEnum("type").notNull(),
    content: jsonb("content").notNull(), // { text: string, metadata?: any }
    embedding: vector("embedding", { dimensions: 1024 }), // intfloat/multilingual-e5-large-instruct dimensions
    similarity: real("similarity"), // For search results
    platformId: text("platform_id"), // ID from the platform (tweet ID, post ID, etc.)
    parentId: uuid("parent_id"), // For threaded conversations - self-reference

    // Context scoping fields
    contextId: text("context_id"), // Thread ID, conversation ID, etc.
    contextType: text("context_type"), // "thread", "conversation", "user_interaction", "post_chain"
    userId: text("user_id"), // Reference to the user this memory is about

    // Temporal and feedback fields
    importance: real("importance").default(1.0), // Base importance score
    feedback: jsonb("feedback"), // User feedback data { score?: number, type?: string, reason?: string }
    accessCount: real("access_count").default(0), // How often this memory has been accessed
    lastAccessed: timestamp("last_accessed"),

    // Metadata for rich context
    metadata: jsonb("metadata"), // Platform-specific metadata, tags, etc.

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("memories_agent_id_idx").on(table.agentId),
    index("memories_context_idx").on(table.contextId, table.contextType),
    index("memories_created_at_idx").on(table.createdAt),
    index("memories_importance_idx").on(table.importance),
  ],
)

export const memoriesRelations = relations(memoriesTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [memoriesTable.agentId],
    references: [agentsTable.id],
  }),
  user: one(usersTable, {
    fields: [memoriesTable.userId],
    references: [usersTable.id],
  }),
  parent: one(memoriesTable, {
    fields: [memoriesTable.parentId],
    references: [memoriesTable.id],
  }),
}))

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
  (t) => [unique().on(t.agentId, t.key)],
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
export const agentLogsTable = agentSchema.table("agent_logs", {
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
})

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
