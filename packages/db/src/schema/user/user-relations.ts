import { relations } from "drizzle-orm";
import { usersTable } from "./user-schema";

import { elizaAgentTable } from "..";
import { businessesTable } from "../tracking/business-tracking-schema";
import { processTable } from "../admin-dashboard/process-schema";
import { charactersTable } from "../character/character-schema";

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(elizaAgentTable),
  characters: many(charactersTable),
  business: one(businessesTable, {
    fields: [usersTable.id],
    references: [businessesTable.userId],
  }),
  onboardingProcess: one(processTable, {
    fields: [usersTable.id],
    references: [processTable.userId],
  }),
}));
