import {
  boolean,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from ".."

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

  wasApproved: boolean("was_approved").notNull(),
  feedback: text("feedback"),
  createdAt: timestamp("created_at").defaultNow(),
})
