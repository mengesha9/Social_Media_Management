import { relations } from "drizzle-orm";
import {
  crmContactsTable,
  crmCompaniesTable,
  crmActivitiesTable,
  crmSyncLogsTable,
} from "./crm-schema";

// Company relations
export const crmCompaniesRelations = relations(
  crmCompaniesTable,
  ({ many }) => ({
    contacts: many(crmContactsTable),
    activities: many(crmActivitiesTable),
  })
);

// Contact relations
export const crmContactsRelations = relations(
  crmContactsTable,
  ({ one, many }) => ({
    company: one(crmCompaniesTable, {
      fields: [crmContactsTable.companyId],
      references: [crmCompaniesTable.id],
    }),
    activities: many(crmActivitiesTable),
  })
);

// Activity relations
export const crmActivitiesRelations = relations(
  crmActivitiesTable,
  ({ one }) => ({
    contact: one(crmContactsTable, {
      fields: [crmActivitiesTable.contactId],
      references: [crmContactsTable.id],
    }),
    company: one(crmCompaniesTable, {
      fields: [crmActivitiesTable.companyId],
      references: [crmCompaniesTable.id],
    }),
  })
);
