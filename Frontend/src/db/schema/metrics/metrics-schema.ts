import {
  integer,
  uuid,
  timestamp,
  pgTable,
  text,
  decimal,
} from "drizzle-orm/pg-core"
import { agentsTable } from "../agent/agent-schema"
import { usersTable } from "../user/user-schema"
import { subscriptionsTable } from "../stripe/subscriptions-schema"

export const agentMetricsTable = pgTable("agent_metrics", {
  time: timestamp("time").notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  client: text("client").notNull(),
  likesSentCount: integer("likes_sent_count").notNull().default(0),
  postsSentCount: integer("posts_sent_count").notNull().default(0),
  repliesSentCount: integer("replies_sent_count").notNull().default(0),
  repostsSentCount: integer("reposts_sent_count").notNull().default(0),
  likesReceivedCount: integer("likes_received_count").notNull().default(0),
  repliesReceivedCount: integer("replies_received_count").notNull().default(0),
  repostsReceivedCount: integer("reposts_received_count").notNull().default(0),
})

export const agentRuntimeSessionsTable = pgTable("agent_runtime_sessions", {
  id: uuid("id").primaryKey().defaultRandom().notNull(),
  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
    .notNull(),
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time"),
  status: text("status").notNull().default("running"),
  lastHealthCheck: timestamp("last_health_check").notNull(),
  healthCheckFailures: integer("health_check_failures").notNull().default(0),
  customerId: text("customer_id"),
  hoursLogged: decimal("hours_logged", { precision: 10, scale: 2 })
    .notNull()
    .default("0"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
