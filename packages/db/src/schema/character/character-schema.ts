import { MessageExample } from "../../types/agent"
import { pgTable, text, uuid, jsonb, timestamp, AnyPgColumn } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { ToneLabel, ToneDistribution } from "../tone/tone-schema"

export const charactersTable = pgTable("characters", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),

  system: text("system").notNull().default(""),

  bio: text("bio").array().notNull().default([]),
  lore: text("lore").array().notNull().default([]),
  adjectives: text("adjectives").array().notNull().default([]),
  knowledge: text("knowledge").array().notNull().default([]),
  postExamples: text("post_examples").array().notNull().default([]),
  topics: text("topics").array().notNull().default([]),
  messageExamples: jsonb("message_examples").$type<MessageExample[][]>().default([]).notNull(),
  previousId: uuid("previous_id").references((): AnyPgColumn => charactersTable.id, {
    onDelete: "set null",
  }),
  agentId: uuid("agent_id").references((): AnyPgColumn => agentsTable.id, {
    onDelete: "cascade",
  }),
  feedbackApplied: text("feedback_applied").array().notNull().default([]),
  style: jsonb("style")
    .$type<{
      all: string[]
      chat: string[]
      post: string[]
    }>()
    .notNull()
    .default({ all: [], chat: [], post: [] }),
  postLengthConstraints: jsonb("post_length_constraints")
    .$type<{ min: number; max: number }>()
    .notNull()
    .default({ min: 24, max: 280 }),
  replyLengthConstraints: jsonb("reply_length_constraints")
    .$type<{ min: number; max: number }>()
    .notNull()
    .default({ min: 24, max: 280 }),
  dailyTopics: jsonb("daily_topics")
    .$type<
      | { topics: Array<{ topic: string; expiresAt: string }>; setAt: string }
      | { topics: string[]; setAt: string; expiresAt: string }
      | null
    >()
    .default(null),
  dailyEngagementRules: jsonb("daily_engagement_rules")
    .$type<Array<{ topic: string; guideline: string }>>()
    .default([]),
  ephemeralContext: jsonb("ephemeral_context")
    .$type<{
      text: string
      createdAt: string
      expiresAt: string
      usedInPosts?: string[]
    } | null>()
    .default(null),
  preferredTones: jsonb("preferred_tones")
    .$type<ToneLabel[]>()
    .default(["professional", "conversational", "educational"]),
  toneWeights: jsonb("tone_weights")
    .$type<ToneDistribution>()
    .default({
      professional: 30,
      conversational: 30,
      educational: 20,
      inspirational: 10,
      playful: 5,
      philosophical: 3,
      tactical: 2,
    }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
