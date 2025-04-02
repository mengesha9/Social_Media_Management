import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "../character/character-schema"

// Changes being made
// - buildStep is being removed

// for now we are going to dump this all into one huge table, then we will break it up as appropriate
export const agentsTable = pgTable("agent_data", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),

  // basic information
  name: text("name").notNull(),
  clients: text("clients").array().notNull(),
  modelProvider: text("model_provider").notNull(),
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

  postFrequency: jsonb("post_frequency").$type<{
    min: number
    max: number
  }>(),
  replyFrequency: jsonb("reply_frequency").$type<{
    min: number
    max: number
  }>(),
  repostFrequency: jsonb("repost_frequency").$type<{
    min: number
    max: number
  }>(),
  likeFrequency: jsonb("like_frequency").$type<{
    min: number
    max: number
  }>(),
  // add more here as needed as jsonb to allow flexibility (reactions, no reposts, etc.)
  // make sure is the same name as the client so twitter -> "twitter" not "X"
})

export const agentAuthTable = pgTable("agent_auth", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  twitter: jsonb("twitter").$type<{
    username: string
    password: string
    email: string
  }>(),
  // add more here as needed as jsonb to allow flexibility (no username etc.)
  // make sure is the same name as the client so twitter -> "twitter" not "X"
})

export const agentBackgroundDataTable = pgTable("agent_background_data", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  linkedIn: text("linked_in"),
  website: text("website"),
})
