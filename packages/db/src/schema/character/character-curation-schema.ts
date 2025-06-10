import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  uuid,
  jsonb,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";
import { charactersTable } from "./character-schema";
import { relations } from "drizzle-orm";

export type CurationStatus = "pending" | "approved" | "rejected";

export const characterCurationPostsTable = pgTable("character_curation_posts", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  characterId: uuid("character_id")
    .notNull()
    .references(() => charactersTable.id, {
      onDelete: "cascade",
    }),

  // The adjective/category this post was generated for
  adjective: text("adjective").notNull(),

  // The generated post content
  content: text("content").notNull(),

  // Curation status
  status: text("status").$type<CurationStatus>().default("pending").notNull(),

  // Rejection reason if rejected
  rejectionReason: text("rejection_reason"),

  // Whether this post is selected for the final character
  isSelected: boolean("is_selected").default(false).notNull(),

  // Metadata for tracking iterations, scores, etc.
  metadata: jsonb("metadata")
    .$type<{
      iteration?: number;
      cosineScore?: number;
      generationModel?: string;
      [key: string]: any;
    }>()
    .default(sql`'{}'::jsonb`),

  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),

  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

export const characterCurationPostsRelations = relations(
  characterCurationPostsTable,
  ({ one }) => ({
    character: one(charactersTable, {
      fields: [characterCurationPostsTable.characterId],
      references: [charactersTable.id],
    }),
  })
);
