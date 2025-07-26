import { relations } from "drizzle-orm"
import { dailyReportsTable } from "./daily-reports-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const dailyReportsRelations = relations(dailyReportsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [dailyReportsTable.agentId],
    references: [agentsTable.id]
  })
}))