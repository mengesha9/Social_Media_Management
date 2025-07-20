import { relations } from "drizzle-orm"
import { usersTable } from "../user/user-schema"
import { charactersTable } from "./character-schema"
import { postFeedbackDisplayTable } from "../tracking/post-feedback-schema"
import { agentsTable } from "../sigma/sigma-schema"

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
