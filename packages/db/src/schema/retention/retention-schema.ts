import { boolean, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const retentionEmailsTable = pgTable("retention_emails", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  emailType: text("email_type").notNull(), // "no_draft_5_days", "inactive_30_days", etc.
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  success: boolean("success").notNull().default(true),
  error: text("error"),
})
