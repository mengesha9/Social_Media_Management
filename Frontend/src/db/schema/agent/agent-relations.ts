import { relations } from "drizzle-orm"
import {
  agentAuthTable,
  agentBackgroundDataTable,
  agentBehaviorLimitsTable,
  agentsTable,
} from "./agent-schema"
import { charactersTable } from "../character/character-schema"
import { actionsTable } from "../actions/action-schema"
import { usersTable } from "../user/user-schema"

export const agentsTableRelations = relations(agentsTable, ({ one, many }) => ({
  actions: many(actionsTable, {
    relationName: "actions",
  }),
  agentBehaviorLimits: one(agentBehaviorLimitsTable, {
    fields: [agentsTable.id],
    references: [agentBehaviorLimitsTable.agentId],
  }),
  character: one(charactersTable, {
    fields: [agentsTable.characterId],
    references: [charactersTable.id],
  }),
  auth: one(agentAuthTable, {
    fields: [agentsTable.id],
    references: [agentAuthTable.agentId],
  }),
  backgroundData: one(agentBackgroundDataTable, {
    fields: [agentsTable.id],
    references: [agentBackgroundDataTable.agentId],
  }),
  user: one(usersTable, {
    fields: [agentsTable.userId],
    references: [usersTable.id],
  }),
}))
