import { relations } from 'drizzle-orm';
import { elizaAgentTable } from '../eliza/eliza-schema';
import { businessesTable } from '../tracking/business-tracking-schema';
import { usersTable } from '../user/user-schema';
import { processTable } from './process-schema';

export const processRelations = relations(processTable, ({ one }) => ({
  agent: one(elizaAgentTable, {
    fields: [processTable.agentId],
    references: [elizaAgentTable.id],
  }),
  user: one(usersTable, {
    fields: [processTable.userId],
    references: [usersTable.id],
  }),
  business: one(businessesTable, {
    fields: [processTable.businessId],
    references: [businessesTable.id],
  }),
}));
