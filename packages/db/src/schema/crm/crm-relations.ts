import { relations } from "drizzle-orm";
import {
  crmContactsTable,
  crmCompaniesTable,
  crmActivitiesTable,
  crmSyncLogsTable,
  crmContactLifecycleHistoryTable,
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
    lifecycleHistory: many(crmContactLifecycleHistoryTable),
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

// Lifecycle history relations
export const crmContactLifecycleHistoryRelations = relations(
  crmContactLifecycleHistoryTable,
  ({ one }) => ({
    contact: one(crmContactsTable, {
      fields: [crmContactLifecycleHistoryTable.contactId],
      references: [crmContactsTable.id],
    }),
    syncLog: one(crmSyncLogsTable, {
      fields: [crmContactLifecycleHistoryTable.syncLogId],
      references: [crmSyncLogsTable.id],
    }),
  })
);

// Sync log relations
export const crmSyncLogsRelations = relations(crmSyncLogsTable, ({ many }) => ({
  lifecycleHistoryEntries: many(crmContactLifecycleHistoryTable),
}));
