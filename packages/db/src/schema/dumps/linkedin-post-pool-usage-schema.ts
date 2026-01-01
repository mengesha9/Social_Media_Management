import { relations } from "drizzle-orm"
import { index, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"
import { linkedinPostDumpTable } from "./linkedin-dump-schema"

/**
 * Tracks which agents have used which posts from the shared LinkedIn post pool.
 * This prevents agents from re-engaging with posts they've already processed
 * and enables efficient "unused posts only" queries.
 */
export const linkedinPostPoolUsageTable = pgTable(
  "linkedin_post_pool_usage",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    postId: uuid("post_id")
      .references(() => linkedinPostDumpTable.id, { onDelete: "cascade" })
      .notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
    usageType: text("usage_type").notNull(), // 'engaged' | 'skipped' | 'queued'
  },
  (table) => [
    unique("linkedin_post_pool_usage_unique").on(table.postId, table.agentId),
    index("linkedin_post_pool_usage_agent_idx").on(table.agentId),
    index("linkedin_post_pool_usage_post_idx").on(table.postId),
  ],
)

export const linkedinPostPoolUsageRelations = relations(linkedinPostPoolUsageTable, ({ one }) => ({
  post: one(linkedinPostDumpTable, {
    fields: [linkedinPostPoolUsageTable.postId],
    references: [linkedinPostDumpTable.id],
  }),
  agent: one(agentsTable, {
    fields: [linkedinPostPoolUsageTable.agentId],
    references: [agentsTable.id],
  }),
}))
