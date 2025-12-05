import { boolean, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"
import { usersTable } from "../user/user-schema"

// Notification preferences table
export const notificationPreferencesTable = pgTable(
  "notification_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    type: text("type").notNull(), // "first_action", "daily_summary", "weekly_summary", etc.
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [unique().on(table.userId, table.agentId, table.type)],
)

// Track sent notifications to avoid duplicates
export const sentNotificationsTable = pgTable(
  "sent_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .references(() => usersTable.id, { onDelete: "cascade" })
      .notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    type: text("type").notNull(), // "first_action", etc.
    metadata: jsonb("metadata"), // Store additional context like action ID, post content preview, etc.
    sentAt: timestamp("sent_at").notNull().defaultNow(),
  },
  (table) => [
    unique().on(table.userId, table.agentId, table.type), // Ensures only one notification per type per agent per user
  ],
)
