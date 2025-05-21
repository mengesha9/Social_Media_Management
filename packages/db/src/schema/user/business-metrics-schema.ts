import {
  pgTable,
  text,
  uuid,
  timestamp,
} from "drizzle-orm/pg-core"
import { users } from "./user-schema"

export const businessMetricsTable = pgTable("business_metrics", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => users.id, { onDelete: "cascade" })
    .notNull()
    .unique(), // One business metrics record per user
  
  // Financial metrics (stored as enum string values)
  annualRecurringRevenue: text("annual_recurring_revenue").notNull(),
  averageContractValue: text("average_contract_value").notNull(),
  lifetimeValue: text("lifetime_value").notNull(),
  
  // Referral information
  referralSource: text("referral_source"),
  
  // Timestamps
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}) 