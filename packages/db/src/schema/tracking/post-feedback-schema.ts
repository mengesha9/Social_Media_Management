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

export const postFeedbackType = pgEnum("post_feedback_type", ["post", "reply"])

export const postFeedbackTable = pgTable("post_feedback", {
  id: text("id").primaryKey().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id)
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

export const TEMP_postFeedbackDisplayTable = pgTable(
  "temp_post_feedback_display",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    userId: uuid("user_id")
      .references(() => usersTable.id)
      .notNull(),
    type: postFeedbackType("type").notNull(),
    replyingTo: text("replying_to"),
    post: text("post").notNull(),
    display: boolean("display").notNull(),
    thought: text("thought").notNull(),
    adjectiveExamples: text("adjective_examples").array().notNull(),
    selectedAdjective: text("selected_adjective").notNull(),
    topic: text("topic").notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  }
)
