import {
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  integer,
} from "drizzle-orm/pg-core"
import { subscriptionsTable } from "../stripe/subscriptions-schema"

const authSchema = pgSchema("auth")
export const users = authSchema.table("users", {
  id: uuid("id").primaryKey(),
})

export const usersTable = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  emailVerified: boolean("email_verified").notNull().default(false),
  plan: text("plan").notNull().default("free"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  agentLimit: integer("agent_limit").notNull().default(1),
})

export const usersOnboardingTable = pgTable("user_onboarding", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  industry: text("industry").array().notNull(),
  hours: text("hours").notNull(),
  socialChannels: text("social_channels").array().notNull(),
  priorities: text("priorities").array().notNull(),
  hasViewedTemplates: boolean("has_viewed_templates").notNull().default(false),
  hasMonitoredAgent: boolean("has_monitored_agent").notNull().default(false),
})
