import { relations } from "drizzle-orm"
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { businessesTable } from "./business-tracking-schema"

export const filesTable = pgTable("files", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }).notNull(),
  businessId: uuid("business_id").references(() => businessesTable.id, {
    onDelete: "cascade",
  }),
  
  // File metadata
  name: text("name").notNull(),
  path: text("path").notNull(), // Supabase storage path
  size: integer("size").notNull(), // Size in bytes
  mimeType: text("mime_type").notNull(),
  
  // File categorization
  category: text("category").notNull().default("inspiration"), // e.g., "inspiration", "document", etc.
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const filesRelations = relations(filesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [filesTable.userId],
    references: [usersTable.id],
  }),
  business: one(businessesTable, {
    fields: [filesTable.businessId],
    references: [businessesTable.id],
  }),
})) 