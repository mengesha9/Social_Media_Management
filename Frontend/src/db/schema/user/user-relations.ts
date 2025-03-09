import { relations } from "drizzle-orm"
import { agentsTable } from "../agent/agent-schema"
import { subscriptionsTable } from "../stripe/subscriptions-schema"
import { usersTable } from "./user-schema"

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(agentsTable),
  subscription: one(subscriptionsTable, {
    fields: [usersTable.id],
    references: [subscriptionsTable.userId],
  }),
}))
