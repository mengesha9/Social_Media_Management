import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const emailBouncesTable = pgTable("email_bounces", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  bounceType: text("bounce_type").notNull(), // 'hard', 'soft', 'complaint'
  bounceReason: text("bounce_reason"),
  bouncedAt: timestamp("bounced_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})

export type EmailBounce = typeof emailBouncesTable.$inferSelect
export type NewEmailBounce = typeof emailBouncesTable.$inferInsert
