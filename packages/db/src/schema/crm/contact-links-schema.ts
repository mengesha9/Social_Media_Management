import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  unique,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "../user/user-schema";
import { crmContactsTable } from "./crm-schema";
import { inboundContactTable } from "../tracking/inbound-contact-schema";

// Enums for contact types
export const contactTypeEnum = pgEnum("contact_type", ["crm", "user", "inbound"]);

// Contact links table - tracks manual linking between different contact types
export const contactLinksTable = pgTable("contact_links", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  
  // Primary contact (the "main" contact)
  primaryContactType: contactTypeEnum("primary_contact_type").notNull(),
  primaryContactId: uuid("primary_contact_id").notNull(),
  
  // Linked contact (contact being linked to primary)
  linkedContactType: contactTypeEnum("linked_contact_type").notNull(),
  linkedContactId: uuid("linked_contact_id").notNull(),
  
  // Link management
  createdAt: timestamp("created_at").notNull().defaultNow(),
  createdBy: uuid("created_by").notNull().references(() => usersTable.id),
  
  // Notes for manual review and context
  notes: text("notes"),
  
  // Update tracking
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  // Unique constraint to prevent duplicate links
  uniqueLink: unique("unique_contact_link").on(
    table.primaryContactType, 
    table.primaryContactId, 
    table.linkedContactType, 
    table.linkedContactId
  ),
  
  // Indexes for performance
  primaryContactIdx: index("contact_links_primary_idx").on(table.primaryContactType, table.primaryContactId),
  linkedContactIdx: index("contact_links_linked_idx").on(table.linkedContactType, table.linkedContactId),
  createdByIdx: index("contact_links_created_by_idx").on(table.createdBy),
  createdAtIdx: index("contact_links_created_at_idx").on(table.createdAt),
}));

// Type exports for TypeScript
export type ContactLink = typeof contactLinksTable.$inferSelect;
export type NewContactLink = typeof contactLinksTable.$inferInsert;
export type ContactType = typeof contactTypeEnum.enumValues[number];