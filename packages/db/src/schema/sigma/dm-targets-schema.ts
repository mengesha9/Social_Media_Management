import { relations } from "drizzle-orm"
import { index, jsonb, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { dmListsTable } from "./dm-lists-schema"
import { agentSchema } from "./sigma-schema"

export const dmTargetsTable = agentSchema.table(
  "dm_targets",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    listId: uuid("list_id")
      .references(() => dmListsTable.id, { onDelete: "cascade" })
      .notNull(),
    handle: text("handle").notNull(),
    name: text("name"),
    profileUrl: text("profile_url"),
    status: text("status").notNull().default("pending"),
    recentPostContext: jsonb("recent_post_context"),
    userId: text("user_id"),
    sentAt: timestamp("sent_at"),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("dm_targets_list_id_idx").on(table.listId),
    index("dm_targets_handle_idx").on(table.handle),
    index("dm_targets_status_idx").on(table.status),
    unique("dm_targets_list_handle_unique").on(table.listId, table.handle),
  ],
)

export const dmTargetsRelations = relations(dmTargetsTable, ({ one }) => ({
  list: one(dmListsTable, {
    fields: [dmTargetsTable.listId],
    references: [dmListsTable.id],
  }),
}))
