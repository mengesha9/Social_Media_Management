import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core"

export const articlesTable = pgTable("articles", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
