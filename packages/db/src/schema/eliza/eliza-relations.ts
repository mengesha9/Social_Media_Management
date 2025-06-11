import { relations } from "drizzle-orm";
import { elizaAgentTable } from "./eliza-schema";
import { usersTable } from "../../schema";

export const elizaAgentRelations = relations(elizaAgentTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [elizaAgentTable.userId],
    references: [usersTable.id],
  }),
}));
