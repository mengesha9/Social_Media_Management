import { relations } from "drizzle-orm"
import { userPreferences, usersTable } from "./user-schema"
import { elizaAgentTable } from "../eliza/eliza-schema"
import { onboardingTable } from "../onboarding/onboarding-schema"
import { postFeedbackDisplayTable } from "../tracking/post-feedback-schema"

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(elizaAgentTable),
  onboarding: one(onboardingTable, {
    fields: [usersTable.id],
    references: [onboardingTable.userId],
  }),
  postFeedbackDisplay: many(postFeedbackDisplayTable),
  preferences: one(userPreferences, {
    fields: [usersTable.id],
    references: [userPreferences.userId],
  }),
}))
