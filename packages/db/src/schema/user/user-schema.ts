import {
  pgSchema,
  pgTable,
  text,
  timestamp,
  uuid,
  boolean,
  integer,
  pgEnum,
} from "drizzle-orm/pg-core";

const authSchema = pgSchema("auth");
export const users = authSchema.table("users", {
  id: uuid("id").primaryKey(),
});

export const userPlans = pgEnum("user_plans", ["free", "hourly", "monthly"]);

export const usersTable = pgTable("users", {
  id: uuid("id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  emailVerified: boolean("email_verified").notNull().default(false),
  stripeCustomerId: text("stripe_customer_id").notNull().unique(),
  plan: userPlans("plan").notNull().default("free"),
  timezone: text("timezone").notNull().default("America/New_York"),
  agentLimit: integer("agent_limit").notNull().default(1),
});

export const usersOnboardingTable = pgTable("user_onboarding", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull(),
  industry: text("industry").array().notNull(),
  hours: text("hours").notNull(),
  socialChannels: text("social_channels").array().notNull(),
  priorities: text("priorities").array().notNull(),
  hasBuiltFirstAgent: boolean("has_built_agent").notNull().default(false),
  hasStartedAgent: boolean("has_started_agent").notNull().default(false),
  hasMonitoredAgent: boolean("has_monitored_agent").notNull().default(false),
});

export const landingContactTable = pgTable("landing_contact", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  companyName: text("company_name").notNull(),
  jobTitle: text("job_title").notNull(),
  note: text("note").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const userEmailFooterTable = pgTable("user_email_footer", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
