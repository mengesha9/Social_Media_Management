import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"
import { actionsTable } from "./action-schema"

export const actionsRelations = relations(actionsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [actionsTable.agentId],
    references: [agentsTable.id],
  }),
}))
