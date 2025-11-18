import { relations } from "drizzle-orm"
import { tonePresetsTable, toneAnalyticsTable } from "./tone-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const tonePresetsRelations = relations(tonePresetsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [tonePresetsTable.agentId],
    references: [agentsTable.id],
  }),
}))

export const toneAnalyticsRelations = relations(toneAnalyticsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [toneAnalyticsTable.agentId],
    references: [agentsTable.id],
  }),
}))



