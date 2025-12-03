import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"
import { dailyReportsTable } from "./daily-reports-schema"

export const dailyReportsRelations = relations(dailyReportsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [dailyReportsTable.agentId],
    references: [agentsTable.id],
  }),
}))
