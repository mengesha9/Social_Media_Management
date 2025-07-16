import { relations } from "drizzle-orm"
import { userPreferences, userMetadataTable, usersTable } from "./user-schema"
import { onboardingTable } from "../onboarding/onboarding-schema"
import { postFeedbackDisplayTable } from "../tracking/post-feedback-schema"
import { agentsTable, credentialsTable } from "../sigma/sigma-schema"
import { charactersTable } from "../character/character-schema"

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(agentsTable),
  onboarding: one(onboardingTable, {
    fields: [usersTable.id],
    references: [onboardingTable.userId],
  }),
  credentials: many(credentialsTable),
  postFeedbackDisplay: many(postFeedbackDisplayTable),
  preferences: one(userPreferences, {
    fields: [usersTable.id],
    references: [userPreferences.userId],
  }),
  metadata: one(userMetadataTable, {
    fields: [usersTable.id],
    references: [userMetadataTable.userId],
  }),
  characters: many(charactersTable),
}))
