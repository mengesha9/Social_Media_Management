import { relations } from "drizzle-orm"
import {
  agentRuntimeSessionsTable,
  ongoingAgentRuntimeSessionsTable,
} from "./metrics-schema"
import { usersTable } from "../user/user-schema"

export const agentRuntimeSessionsRelations = relations(
  agentRuntimeSessionsTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [agentRuntimeSessionsTable.userId],
      references: [usersTable.id],
    }),
  })
)

export const ongoingAgentRuntimeSessionsRelations = relations(
  ongoingAgentRuntimeSessionsTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [ongoingAgentRuntimeSessionsTable.userId],
      references: [usersTable.id],
    }),
  })
)
