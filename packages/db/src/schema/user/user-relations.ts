import { relations } from "drizzle-orm"
import { agentsTable } from "../agent/agent-schema"
import { subscriptionsTable } from "../stripe/subscriptions-schema"
import { usersTable } from "./user-schema"
import {
  agentRuntimeSessionsTable,
  ongoingAgentRuntimeSessionsTable,
} from "../metrics/metrics-schema"
import { businessMetricsTable } from "./business-metrics-schema"
import { elizaAgentTable } from ".."

export const usersTableRelations = relations(usersTable, ({ many, one }) => ({
  agents: many(elizaAgentTable),
  subscriptions: many(subscriptionsTable),
  agentRuntimeSessions: many(agentRuntimeSessionsTable),
  ongoingAgentRuntimeSessions: many(ongoingAgentRuntimeSessionsTable),
  businessMetrics: one(businessMetricsTable, {
    fields: [usersTable.id],
    references: [businessMetricsTable.userId],
  }),
}))
