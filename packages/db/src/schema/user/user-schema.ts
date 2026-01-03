import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { agencyTable } from "../agency/agency-schema"

const authSchema = pgSchema("auth")
export const users = authSchema.table("users", {
  id: uuid("id").primaryKey(),
})

export const userPlans = pgEnum("user_plans", ["free", "trial", "standard", "pro"])
export const billingIntervals = pgEnum("billing_intervals", ["monthly", "yearly"])
export const analyticsCardViewOptions = pgEnum("analytics_card_view_options", [
  "total_count",
  "count_with_filters",
  "approval_count",
  "approval_rate",
  "pending_count",
])

export type AnalyticsCardViewOptions = (typeof analyticsCardViewOptions.enumValues)[number]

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
  agentLimit: integer("agent_limit").notNull().default(1),
  concurrentAgentLimit: integer("concurrent_agent_limit").notNull().default(0),
  trialStartedAt: timestamp("trial_started_at"),
  trialEndsAt: timestamp("trial_ends_at"),
  hasUsedTrial: boolean("has_used_trial").notNull().default(false),
  trialAvailability: boolean("trial_availability").notNull().default(true),
  billingInterval: billingIntervals("billing_interval").notNull().default("monthly"),
  agencyId: uuid("agency_id").references(() => agencyTable.id, { onDelete: "set null" }),
  emailPreferences: jsonb("email_preferences")
    .$type<{
      retention?: boolean
      marketing?: boolean
      weekly_digest?: boolean
      product_updates?: boolean
      first_action?: boolean
      reauth_notifications?: boolean
    }>()
    .default({
      retention: true,
      marketing: true,
      weekly_digest: true,
      product_updates: true,
      first_action: true,
      reauth_notifications: true,
    }),
  unsubscribeToken: uuid("unsubscribe_token"),
  isAdmin: boolean("is_admin").notNull().default(false),
})

// this will be a dump for tracking users data
export const userMetadataTable = pgTable("user_metadata", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  timezone: text("timezone").notNull().default("America/New_York"), // Timezone like America/New_York, Europe/London, Asia/Tokyo etc.

  // This is for proxy selection
  country: text("country").notNull().default("us"), // Country code like us, uk, de etc.
  state: text("state"), // State code like ca, ny, in, etc.
  city: text("city"), // City name like new york, london, berlin etc.
  zip: text("zip"), // Zip code like 10001, 10002, 10003 etc.

  // Quiet hours configuration (auto-stop agents during specified times)
  quietHoursEnabled: boolean("quiet_hours_enabled").notNull().default(true),
  quietHoursStart: text("quiet_hours_start").notNull().default("02:00"),
  quietHoursEnd: text("quiet_hours_end").notNull().default("05:00"),
  quietHoursInheritGlobal: boolean("quiet_hours_inherit_global").notNull().default(true),

  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  analyticsCardView: analyticsCardViewOptions("analytics_card_view")
    .array()
    .notNull()
    .default(["total_count", "count_with_filters", "approval_count"]),
})

export const globalSettingsTable = pgTable("global_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
  description: text("description"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
