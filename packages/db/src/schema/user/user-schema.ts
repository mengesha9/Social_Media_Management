import { relations } from "drizzle-orm"
import {
  boolean,
  integer,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { elizaAgentTable } from "../eliza/eliza-schema"
import { businessesTable } from "../tracking/business-tracking-schema"
import { processTable } from "../admin-dashboard/process-schema"

const authSchema = pgSchema("auth")
export const users = authSchema.table("users", {
  id: uuid("id").primaryKey(),
})

export const userPlans = pgEnum("user_plans", ["free", "monthly"])

export const usersTable = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  emailVerified: boolean("email_verified").notNull().default(false),
  stripeCustomerId: text("stripe_customer_id").notNull(),
  plan: userPlans("plan").notNull().default("free"),
  timezone: text("timezone").notNull().default("America/New_York"),
  agentLimit: integer("agent_limit").notNull().default(1),
})
