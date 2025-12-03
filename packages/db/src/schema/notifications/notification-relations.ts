import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"
import { notificationPreferencesTable, sentNotificationsTable } from "./notification-schema"

export const notificationPreferencesRelations = relations(
  notificationPreferencesTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [notificationPreferencesTable.userId],
      references: [usersTable.id],
    }),
    agent: one(agentsTable, {
      fields: [notificationPreferencesTable.agentId],
      references: [agentsTable.id],
    }),
  }),
)

export const sentNotificationsRelations = relations(sentNotificationsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [sentNotificationsTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [sentNotificationsTable.agentId],
    references: [agentsTable.id],
  }),
}))
