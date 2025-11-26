import { pgTable, uuid, text, boolean, timestamp } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"
import { agentsTable } from "../sigma/sigma-schema"

export const flowgladCheckoutsTable = pgTable("flowglad_checkouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  flowgladCheckoutSessionId: text("flowglad_checkout_session_id").notNull().unique(),
  nonce: uuid("nonce").notNull().defaultRandom().unique(),
  checkoutSucceeded: boolean("checkout_succeeded").notNull().default(false),
  agentCreated: boolean("agent_created").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  agentId: uuid("agent_id").references(() => agentsTable.id, { onDelete: "set null" }),
})
