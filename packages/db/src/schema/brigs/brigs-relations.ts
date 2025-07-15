import { relations } from "drizzle-orm"
import { brigsTable } from "./brigs-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const brigsRelations = relations(brigsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [brigsTable.agentId],
    references: [agentsTable.id],
  }),
}))
