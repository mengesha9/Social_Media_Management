import { relations } from "drizzle-orm";
import { contactLinksTable } from "./contact-links-schema";
import { usersTable } from "../user/user-schema";
import { crmContactsTable } from "./crm-schema";
import { inboundContactTable } from "../tracking/inbound-contact-schema";

export const contactLinksRelations = relations(contactLinksTable, ({ one }) => ({
  // User who created the link
  createdByUser: one(usersTable, {
    fields: [contactLinksTable.createdBy],
    references: [usersTable.id],
  }),
  
  // Note: We can't create direct relations to the dynamic contact references
  // since they depend on the contact type. These will be handled in the service layer.
}));

export const contactLinksToUsersRelations = relations(usersTable, ({ many }) => ({
  createdContactLinks: many(contactLinksTable),
}));