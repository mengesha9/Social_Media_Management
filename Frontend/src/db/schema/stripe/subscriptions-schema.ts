import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { agentsTable } from "../agent/agent-schema"

export const subscriptionsTable = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id)
    .notNull(),
  email: text("email").notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id)
    .notNull(),
  subscriptionId: text("subscription_id").notNull(),
  customerId: text("customer_id").notNull(),
  subscriptionItemId: text("subscription_item_id").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  endAt: timestamp("end_at").notNull(),
})
