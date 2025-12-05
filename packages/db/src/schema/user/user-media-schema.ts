import { relations } from "drizzle-orm"
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { usersTable } from "./user-schema"

export const userMediaTable = pgTable("user_media", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  path: text("path").notNull(),
  size: integer("size").notNull(),
  mimeType: text("mime_type").notNull(),
  bucketId: text("bucket_id").notNull().default("user-media"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})

export const userMediaRelations = relations(userMediaTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [userMediaTable.userId],
    references: [usersTable.id],
  }),
}))
