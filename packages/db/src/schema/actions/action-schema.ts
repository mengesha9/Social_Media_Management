import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import {
  agentClientEnum,
  actionStatusEnum,
  actionTypeEnum,
} from "../shared/enums-schema"
import { agentsTable } from "../sigma/sigma-schema"
import { Action } from "./action-types"

export const actionsTable = pgTable("actions", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  client: agentClientEnum("client").notNull(),
  type: actionTypeEnum("type").notNull(),
  status: actionStatusEnum("status").notNull(),
  data: jsonb("data").$type<Action>().notNull(),
  postAt: timestamp("post_at"),
  rejectionReason: text("rejection_reason"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
