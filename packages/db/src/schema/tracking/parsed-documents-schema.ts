import { relations } from "drizzle-orm"
import {
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { businessesTable } from "./business-tracking-schema"

export const parseStatusEnum = pgEnum("parse_status_enum", [
  "pending",
  "processing",
  "completed",
  "failed",
])

export type ParsedDocumentMetadata = {
  pageCount?: number
  wordCount?: number
  createdDate?: string
  modifiedDate?: string
  author?: string
  title?: string
  [key: string]: any
}

export const parsedDocumentsTable = pgTable("parsed_documents", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  businessId: uuid("business_id")
    .references(() => businessesTable.id, {
      onDelete: "cascade",
    })
    .notNull(),
  
  sourceFilePath: text("source_file_path").notNull(),
  sourceFileName: text("source_file_name").notNull(),
  
  content: text("content").default(""),
  summary: text("summary").default(""),
  
  metadata: jsonb("metadata").$type<ParsedDocumentMetadata>().default({}),
  
  parseStatus: parseStatusEnum("parse_status").notNull().default("pending"),
  parseError: text("parse_error"),
  
  parsedAt: timestamp("parsed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const parsedDocumentsRelations = relations(parsedDocumentsTable, ({ one }) => ({
  business: one(businessesTable, {
    fields: [parsedDocumentsTable.businessId],
    references: [businessesTable.id],
  }),
})) 