import { relations } from "drizzle-orm"
import { jsonb, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentSchema, agentsTable } from "./sigma-schema"

export const dailyTopicsTable = agentSchema.table("daily_topics", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, {
      onDelete: "cascade",
    })
    .unique(),
  topics: jsonb("topics").$type<Array<{ topic: string; expiresAt: string }>>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
})

export const dailyTopicsRelations = relations(dailyTopicsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [dailyTopicsTable.agentId],
    references: [agentsTable.id],
  }),
}))
