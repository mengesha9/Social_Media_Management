import {
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { agentsTable } from "../agent/agent-schema"
import { ActionMetadata } from "../../types/agent"

export const actionStatusEnum = pgEnum("status", [
  "rejected",
  "pending",
  "scheduled",
  "approved",
])
export const actionTypeEnum = pgEnum("action_type", [
  "post",
  "reply",
  "like",
  "repost",
])

export const actionsTable = pgTable("actions", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  client: text("client").notNull(),
  type: actionTypeEnum("type").notNull(),
  status: actionStatusEnum("status").notNull(),
  data: jsonb("data").$type<ActionMetadata>().notNull(),
  postAt: timestamp("post_at"),
  rejectionReason: text("rejection_reason"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
