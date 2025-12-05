import { relations } from "drizzle-orm"
import { agentsTable } from "../sigma/sigma-schema"
import { postFeedbackDisplayTable } from "../tracking/post-feedback-schema"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "./character-schema"

export const characterRelations = relations(charactersTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [charactersTable.userId],
    references: [usersTable.id],
  }),
  agent: one(agentsTable, {
    fields: [charactersTable.agentId],
    references: [agentsTable.id],
  }),
  postFeedbackDisplay: many(postFeedbackDisplayTable),
}))
