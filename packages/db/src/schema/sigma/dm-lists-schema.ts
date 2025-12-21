import { relations } from "drizzle-orm"
import { boolean, index, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { dmTargetsTable } from "./dm-targets-schema"
import { agentSchema, agentsTable } from "./sigma-schema"

export const dmListsTable = agentSchema.table(
  "dm_lists",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    messagingFocus: text("messaging_focus"),
    autoDiscoverTargets: boolean("auto_discover_targets").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("dm_lists_agent_id_idx").on(table.agentId)],
)

export const dmListsRelations = relations(dmListsTable, ({ one, many }) => ({
  agent: one(agentsTable, {
    fields: [dmListsTable.agentId],
    references: [agentsTable.id],
  }),
  targets: many(dmTargetsTable),
}))
