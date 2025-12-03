import { jsonb, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const invitationStatusEnum = pgEnum("invitation_status", ["pending", "sent", "failed"])
export const dismissalPreferenceEnum = pgEnum("dismissal_preference", [
  "never_again",
  "remind_later",
  "active",
])

export const slackConnectInvitationsTable = pgTable("slack_connect_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  email: text("email"),
  status: invitationStatusEnum("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  sentAt: timestamp("sent_at"),
  dismissalPreference: dismissalPreferenceEnum("dismissal_preference").default("active"),
})
