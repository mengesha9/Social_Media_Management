import { relations } from "drizzle-orm";
import { usersTable } from "../../schema";
import { businessesTable } from "./business-tracking-schema";
import { businessFinancialsTable } from "./business-tracking-schema";

export const businessRelations = relations(businessesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [businessesTable.userId],
    references: [usersTable.id],
  }),
  financials: one(businessFinancialsTable, {
    fields: [businessesTable.id],
    references: [businessFinancialsTable.businessId],
  }),
}));
