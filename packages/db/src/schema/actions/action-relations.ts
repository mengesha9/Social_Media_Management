import { relations } from "drizzle-orm"
import { actionsTable } from "./action-schema"
import { elizaAgentTable } from "../eliza/eliza-schema"

export const actionsRelations = relations(actionsTable, ({ one }) => ({
  agent: one(elizaAgentTable, {
    fields: [actionsTable.agentId],
    references: [elizaAgentTable.id],
  }),
}))
