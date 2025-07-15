import { pgTable, uuid, text, timestamp, integer } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const imageUploadsTable = pgTable("image_uploads", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),
  path: text("path").notNull(),
  size: integer("size").notNull(),
  ai_summary: text("ai_summary"),
  created_at: timestamp("created_at").notNull().defaultNow(),
  updated_at: timestamp("updated_at").notNull().defaultNow(),
})