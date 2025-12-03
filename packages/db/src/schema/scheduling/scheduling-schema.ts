import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core"
import { actionTypeEnum, agentClientEnum } from "../shared/enums-schema"
import { agentsTable } from "../sigma/sigma-schema"

// Define the status enum for scheduled posts
export const scheduledPostStatusEnum = pgEnum("scheduled_post_status", [
  "pending",
  "executing",
  "completed",
  "failed",
  "cancelled",
])

// Persistent scheduling table for automated posting
export const scheduledPostsTable = pgTable("scheduled_posts", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  client: agentClientEnum("client").notNull(),
  actionType: actionTypeEnum("action_type").notNull(),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
  status: scheduledPostStatusEnum("status").notNull().default("pending"),
  frequencyConfig: jsonb("frequency_config").$type<FrequencyConfig>().notNull(),
  lastExecutedAt: timestamp("last_executed_at", { withTimezone: true }),
  nextScheduledAt: timestamp("next_scheduled_at", { withTimezone: true }),
  executionCount: integer("execution_count").notNull().default(0),
  maxExecutions: integer("max_executions"), // null = infinite
  isActive: boolean("is_active").notNull().default(true),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export type FrequencyConfig = {
  maxPerWeek: number // Actual weekly limit (7 * daily)
  maxPerDay: number // Daily limit from slider
  intervalMs: number // Milliseconds between posts
  randomOffset?: boolean
  quietHours?: {
    start: string // "22:00"
    end: string // "08:00"
  }
  timezone?: string
}
