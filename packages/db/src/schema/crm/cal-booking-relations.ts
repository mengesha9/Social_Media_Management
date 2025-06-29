import { relations } from "drizzle-orm";
import { calBookingsTable } from "./cal-booking-schema";
import { crmContactsTable } from "./crm-schema";

export const calBookingsRelations = relations(calBookingsTable, ({ one }) => ({
  contact: one(crmContactsTable, {
    fields: [calBookingsTable.contactId],
    references: [crmContactsTable.id],
  }),
}));

export const crmContactsCalRelations = relations(
  crmContactsTable,
  ({ many }) => ({
    calBookings: many(calBookingsTable),
  })
);
