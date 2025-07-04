import { charactersTable } from "../character/character-schema"
import {
  boolean,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { postFeedbackType } from "./post-feedback-schema"
import { relations } from "drizzle-orm"

type FeedbackData = {
  instructions: {
    originalFeedback: string
    refinedInstruction: string
    category:
      | "style"
      | "topics"
      | "tone"
      | "content"
      | "knowledge"
      | "personality"
    severity: "low" | "medium" | "high"
  }[]
}

export const agentFeedbackCategoryEnum = pgEnum("agent_feedback_category", [
  "style",
  "topics",
  "tone",
  "content",
  "knowledge",
  "personality",
])

export const agentFeedbackSeverityEnum = pgEnum("agent_feedback_severity", [
  "low",
  "medium",
  "high",
])

// things in this table have already been formatted by the ai for the agent
export const agentFeedbackTable = pgTable("agent_feedback", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  charactersTable: uuid("character_id")
    .references(() => charactersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  userFeedback: text("user_feedback").notNull(),
  refinedInstructions: text("refined_instructions").notNull(), // refined by llm to be relevant to context of the post or action
  category: agentFeedbackCategoryEnum("category").notNull(), // target property
  severity: agentFeedbackSeverityEnum("severity").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export const agentFeedbackRelations = relations(
  agentFeedbackTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [agentFeedbackTable.userId],
      references: [usersTable.id],
    }),
    character: one(charactersTable, {
      fields: [agentFeedbackTable.charactersTable],
      references: [charactersTable.id],
    }),
  })
)
