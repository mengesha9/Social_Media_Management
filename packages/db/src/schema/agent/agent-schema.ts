import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  boolean,
  pgEnum,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "../character/character-schema"
import { AgentAuthData, AgentFrequencyLimit } from "../../types/agent"
import { CLIENTS, MODEL_PROVIDERS } from "../../constants/build"

export const agentClientsEnum = pgEnum("agent_clients", CLIENTS)
export const agentModelProvidersEnum = pgEnum(
  "agent_model_providers",
  MODEL_PROVIDERS
)

// !! this should be the only real table that we use for now

export const agentConnectorTable = pgTable("agent_connectors", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

// for now we are going to dump this all into one huge table, then we will break it up as appropriate
export const agentsTable = pgTable("agent_data", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),

  // basic information
  name: text("name").notNull(),
  clients: agentClientsEnum("clients").array().notNull(),
  modelProvider: agentModelProvidersEnum("model_provider").notNull(),
  voiceModel: text("voice_model").notNull(),

  characterId: uuid("character_id")
    .references(() => charactersTable.id, { onDelete: "cascade" })
    .notNull(),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const agentBehaviorLimitsTable = pgTable("agent_behavior_limits", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  requiresPostApproval: boolean("requires_post_approval")
    .notNull()
    .default(true),
  requiresReplyApproval: boolean("requires_reply_approval")
    .notNull()
    .default(true),
  requiresRepostApproval: boolean("requires_repost_approval")
    .notNull()
    .default(true),
  requiresLikeApproval: boolean("requires_like_approval")
    .notNull()
    .default(true),

  postFrequency: jsonb("post_frequency").$type<AgentFrequencyLimit>(),
  replyFrequency: jsonb("reply_frequency").$type<AgentFrequencyLimit>(),
  repostFrequency: jsonb("repost_frequency").$type<AgentFrequencyLimit>(),
  likeFrequency: jsonb("like_frequency").$type<AgentFrequencyLimit>(),
  // add more here as needed as jsonb to allow flexibility (reactions, no reposts, etc.)
  // make sure is the same name as the client so twitter -> "twitter" not "X"
})

export const agentAuthTable = pgTable("agent_auth", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  twitter: jsonb("twitter").$type<AgentAuthData>(),
  // add more here as needed as jsonb to allow flexibility (no username etc.)
  // make sure is the same name as the client so twitter -> "twitter" not "X"
})

export const agentBackgroundDataTable = pgTable("agent_background_data", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  twitterAccounts: text("twitter_accounts").notNull().default(""),
  websites: text("websites").notNull().default(""),
})
