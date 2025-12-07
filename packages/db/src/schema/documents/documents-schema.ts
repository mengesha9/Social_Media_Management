import { relations } from "drizzle-orm"
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export type DocumentSummary = {
  // Core content elements
  title: string | null
  main_topics: string[]
  key_concepts: string[]

  // Document structure
  document_type:
    | "report"
    | "article"
    | "manual"
    | "guide"
    | "presentation"
    | "contract"
    | "email"
    | "other"
  language: string
  word_count: number
  page_count: number | null

  // Content analysis
  tone: "formal" | "informal" | "technical" | "conversational" | "academic" | "business" | "mixed"
  complexity: "beginner" | "intermediate" | "advanced" | "expert"
  purpose:
    | "informational"
    | "instructional"
    | "persuasive"
    | "reference"
    | "entertainment"
    | "other"

  // Key information
  important_facts: string[] | null
  key_quotes: string[] | null
  action_items: string[] | null

  // Contextual elements
  dates_mentioned: string[] | null
  people_mentioned: string[] | null
  companies_mentioned: string[] | null
  locations_mentioned: string[] | null

  // Content quality
  readability_score: number | null // 0-100, higher = more readable
  technical_terms: string[] | null
  acronyms: string[] | null

  // Document metadata
  author: string | null
  creation_date: string | null
  last_modified: string | null

  // Notable elements
  tables_present: boolean
  images_present: boolean
  links_present: boolean
  contact_info: string[] | null
}

export const documentUploadsTable = pgTable(
  "document_uploads",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    agentId: uuid("agent_id").references(() => agentsTable.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    path: text("path").notNull(),
    parsedPath: text("parsed_path"), // Path to the parsed text file
    size: integer("size").notNull(),
    mimeType: text("mime_type").notNull(), // e.g., "application/pdf", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ai_summary: jsonb("ai_summary").$type<DocumentSummary>(),
    canUse: boolean("can_use").notNull().default(true),
    isParsed: boolean("is_parsed").notNull().default(false),
    parseError: text("parse_error"), // Store any parsing errors
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    // Index Advisor recommendation - improves agent data joins 8x
    index("document_uploads_agent_id_idx").on(table.agentId),
  ],
)

export const documentRelations = relations(documentUploadsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [documentUploadsTable.agentId],
    references: [agentsTable.id],
  }),
}))
