import { relations } from "drizzle-orm"
import {
  agencyJoinRequestsTable,
  agencyTable,
  agencyUserRolesTable,
  bucketToUsersTable,
  clientAgentAccessTable,
} from "../agency/agency-schema"
import { charactersTable } from "../character/character-schema"
import { onboardingTable } from "../onboarding/onboarding-schema"
import { agentsTable, credentialsTable } from "../sigma/sigma-schema"
import { postFeedbackDisplayTable } from "../tracking/post-feedback-schema"
import { userMetadataTable, userPreferences, usersTable } from "./user-schema"

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(agentsTable),
  onboarding: many(onboardingTable),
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
  agency: one(agencyTable, {
    fields: [usersTable.agencyId],
    references: [agencyTable.id],
  }),
  organization: one(agencyTable, {
    fields: [usersTable.agencyId],
    references: [agencyTable.id],
  }),
  joinRequests: one(agencyJoinRequestsTable, {
    fields: [usersTable.id],
    references: [agencyJoinRequestsTable.userId],
  }),
  bucketMemberships: many(bucketToUsersTable),
  agencyRole: one(agencyUserRolesTable, {
    fields: [usersTable.id],
    references: [agencyUserRolesTable.userId],
  }),
  clientAgentAccess: many(clientAgentAccessTable),
}))

export const userMetadataRelations = relations(userMetadataTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [userMetadataTable.userId],
    references: [usersTable.id],
  }),
}))
