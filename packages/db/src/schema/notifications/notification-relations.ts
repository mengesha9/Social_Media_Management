import { relations } from "drizzle-orm"
import { notificationPreferencesTable, sentNotificationsTable } from "./notification-schema"
import { usersTable } from "../user/user-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const notificationPreferencesRelations = relations(notificationPreferencesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [notificationPreferencesTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [notificationPreferencesTable.agentId],
    references: [agentsTable.id],
  }),
}))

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