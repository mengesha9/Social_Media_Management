import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../agent/agent-schema"
import { ActionMetadata } from "@/types/agent"

export const actionsTable = pgTable("actions", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  client: text("client").notNull(),
  type: text("type", {
    enum: ["post", "reply", "like", "repost"],
  }).notNull(),
  status: text("status", {
    enum: ["rejected", "pending", "approved"],
  }).notNull(),
  data: jsonb("data").$type<ActionMetadata>().notNull(),
  rejectionReason: text("rejection_reason"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
