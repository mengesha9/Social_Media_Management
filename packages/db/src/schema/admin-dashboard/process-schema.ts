import { boolean, integer, pgTable, timestamp } from "drizzle-orm/pg-core"
import { uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { elizaAgentTable } from "../eliza/eliza-schema"
import { businessesTable } from "../tracking/business-tracking-schema"

export const processTable = pgTable("onboarding_process", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),

  agentId: uuid("agent_id").references(() => elizaAgentTable.id, {
    onDelete: "cascade",
  }),

  businessId: uuid("business_id").references(() => businessesTable.id, {
    onDelete: "cascade",
  }),

  displayBusinessInterest: boolean("display_business_interest")
    .notNull()
    .default(false),
  step: integer("step").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
