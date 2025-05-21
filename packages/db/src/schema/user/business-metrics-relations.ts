import { relations } from "drizzle-orm"
import { usersTable } from "./user-schema"
import { businessMetricsTable } from "./business-metrics-schema"

export const businessMetricsRelations = relations(businessMetricsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [businessMetricsTable.userId],
    references: [usersTable.id],
  }),
}))

// Add the relation to the users table relations as well
export const usersBusinessMetricsRelations = relations(usersTable, ({ one }) => ({
  businessMetrics: one(businessMetricsTable, {
    fields: [usersTable.id],
    references: [businessMetricsTable.userId],
  }),
})) 