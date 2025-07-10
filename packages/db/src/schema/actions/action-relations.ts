import { relations } from "drizzle-orm"
import { actionsTable } from "./action-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const actionsRelations = relations(actionsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [actionsTable.agentId],
    references: [agentsTable.id],
  }),
}))
