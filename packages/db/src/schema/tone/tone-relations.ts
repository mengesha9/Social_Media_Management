import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"
import { toneAnalyticsTable, tonePresetsTable } from "./tone-schema"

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
