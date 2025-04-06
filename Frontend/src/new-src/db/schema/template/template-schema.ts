import { pgTable, text, uuid, timestamp, boolean } from "drizzle-orm/pg-core"
import { charactersTable } from "../character/character-schema"

export const templatesTable = pgTable("templates", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  name: text("name").notNull(),
  character: uuid("character")
    .notNull()
    .references(() => charactersTable.id),
  description: text("description").notNull(),
  type: text("type").notNull(), // same enumeration for client
  isHot: boolean("is_hot").notNull().default(false),
  category: text("category").notNull(), // same enumeration for client
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
