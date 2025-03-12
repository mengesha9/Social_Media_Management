import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const subscriptionsTable = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  email: text("email").notNull(),
  subscriptionId: text("subscription_id").notNull(),
  customerId: text("customer_id").notNull(),
  subscriptionItemId: text("subscription_item_id").notNull(),
  priceId: text("price_id").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  endAt: timestamp("end_at"),
  canceledAt: timestamp("canceled_at"),
  hoursUsed: integer("hours_used").notNull().default(0),
  minutesUsed: integer("minutes_used").notNull().default(0),
  lastUsageSync: timestamp("last_usage_sync").notNull().defaultNow(),
})
