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

const authSchema = pgSchema("auth")
export const users = authSchema.table("users", {
  id: uuid("id").primaryKey(),
})

export const userPlans = pgEnum("user_plans", ["free", "monthly"])
export const analyticsCardViewOptions = pgEnum("analytics_card_view_options", [
  "total_count",
  "count_with_filters",
  "approval_count",
  "approval_rate",
  "pending_count",
])

export type AnalyticsCardViewOptions =
  (typeof analyticsCardViewOptions.enumValues)[number]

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

export const userProxyTable = pgTable("user_proxy", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  locationRegion: text("location_region").notNull(),
  locationCountry: text("location_country").notNull(),
  proxyPool: text("proxy_pool").notNull(),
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
