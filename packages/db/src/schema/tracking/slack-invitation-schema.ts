import { pgTable, uuid, text, timestamp, jsonb, pgEnum } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const invitationTypeEnum = pgEnum("invitation_type", ["email", "slack_id"])
export const invitationStatusEnum = pgEnum("invitation_status", ["pending", "sent", "failed"])

export const slackConnectInvitationsTable = pgTable("slack_connect_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  email: text("email"),
  slackUserId: text("slack_user_id"),
  invitationType: invitationTypeEnum("invitation_type").notNull(),
  status: invitationStatusEnum("status").notNull().default("pending"),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  sentAt: timestamp("sent_at"),
})
