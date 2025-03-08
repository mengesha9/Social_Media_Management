import { relations } from "drizzle-orm"
import { agentsTable } from "../agent/agent-schema"
import { subscriptionsTable } from "../stripe/subscriptions-schema"
import { usersTable } from "./user-schema"

export const usersTableRelations = relations(usersTable, ({ many }) => ({
  agents: many(agentsTable),
  subscriptions: many(subscriptionsTable),
}))
