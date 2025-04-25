import { relations } from "drizzle-orm"
import { subscriptionsTable } from "./subscriptions-schema"
import { usersTable } from "../user/user-schema"

export const subscriptionsTableRelations = relations(
  subscriptionsTable,
  ({ one }) => ({
    user: one(usersTable, {
      fields: [subscriptionsTable.userId],
      references: [usersTable.id],
    }),
  })
)
