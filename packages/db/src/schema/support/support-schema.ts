import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const supportTypeEnum = pgEnum("support_type", [
  "Bug",
  "Question",
  "Complaint",
  "Feature Request",
  "Other",
])

export const supportTable = pgTable("support", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id),
  message: text("message"),
  status: text("status").notNull().default("pending"),
  supportType: supportTypeEnum("support_type").notNull().default("Other"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
