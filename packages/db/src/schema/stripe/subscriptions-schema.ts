import {
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const subscriptionStatuses = pgEnum("subscription_status", [
  "active",
  "canceled",
])

export const paymentStatuses = pgEnum("payment_status", ["paid", "failed"])

export const subscriptionsTable = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  subscriptionId: text("subscription_id").notNull(),
  customerId: text("customer_id").notNull(), // this is the stripe customer id
  itemId: text("item_id").notNull(),
  priceId: text("price_id").notNull(),
  paymentStatus: paymentStatuses("payment_status").notNull(), // reflects whether payment was successful
  subscriptionStatus: subscriptionStatuses("subscription_status").notNull(),

  periodEnd: timestamp("period_end").notNull(), // this is when the subscription will be billed next
  canceledAt: timestamp("canceled_at"), // when either payment fails, or the user cancels the subscription
  minutesUsed: integer("minutes_used").notNull().default(0), // this is the number of minutes the user has used the subscription, it will be used to bill hourly users

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
