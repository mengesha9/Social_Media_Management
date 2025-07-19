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
import { charactersTable } from "../character/character-schema"
import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"

export const postFeedbackType = pgEnum("post_feedback_type", ["post", "reply"])

export const postFeedbackTable = pgTable("post_feedback", {
  id: text("id").primaryKey().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  type: postFeedbackType("type").notNull(),
  replyingTo: text("replying_to"),
  post: text("post").notNull(),
  thought: text("thought").notNull(),
  adjective: text("adjective").notNull(),
  topic: text("topic").notNull(),
  style: jsonb("style")
    .$type<{
      post: string[]
      all: string[]
    }>()
    .notNull(),

  wasApproved: boolean("was_approved"),
  feedback: text("feedback"),
  createdAt: timestamp("created_at").defaultNow(),
})

export const postFeedbackDisplayTable = pgTable("temp_post_feedback_display", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  characterId: uuid("character_id")
    .references(() => charactersTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  type: postFeedbackType("type").notNull(),
  replyingTo: text("replying_to"),
  post: text("post").notNull(),
  thought: text("thought").notNull(),
  selectedAdjective: text("selected_adjective").notNull(),
  topic: text("topic").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
})

export const postFeedbackDisplayRelations = relations(
  postFeedbackDisplayTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [postFeedbackDisplayTable.userId],
      references: [usersTable.id],
    }),
    character: one(charactersTable, {
      fields: [postFeedbackDisplayTable.characterId],
      references: [charactersTable.id],
    }),
    agent: one(agentsTable, {
      fields: [postFeedbackDisplayTable.agentId],
      references: [agentsTable.id],
    }),
  })
)
