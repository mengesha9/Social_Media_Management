import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const inboundContactTable = pgTable("inbound_contact", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  email: text("email").notNull(),
  name: text("name"),
  message: text("message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
