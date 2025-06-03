import {
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { Tweet } from "../../types/agent"
import { elizaAgentTable } from "../eliza/eliza-schema"

export const actionStatusEnum = pgEnum("status", [
  "rejected",
  "pending",
  "scheduled",
  "approved",
])

export const actionTypeEnum = pgEnum("action_type", [
  "post",
  "quote",
  "reply",
  "like",
  "repost",
])

export type ActionData = {
  postContent?: string
  replyContent?: string
  quoteContent?: string
  posted?: any
  tweet: Tweet
}

export const actionsTable = pgTable("actions", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => elizaAgentTable.id, { onDelete: "cascade" })
    .notNull(),
  client: text("client").notNull(),
  type: actionTypeEnum("type").notNull(),
  status: actionStatusEnum("status").notNull(),
  data: jsonb("data").$type<ActionData>().notNull(),
  postAt: timestamp("post_at"),
  rejectionReason: text("rejection_reason"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
