import { pgTable, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const userTrackingTable = pgTable("user_tracking", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
