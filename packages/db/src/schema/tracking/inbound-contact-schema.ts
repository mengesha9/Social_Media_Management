import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const inboundLocationEnum = pgEnum("inbound_location", [
  "footer",
  "contact-page",
])

export const inboundContactTable = pgTable("inbound_contact", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  location: inboundLocationEnum("location").notNull(),

  email: text("email").notNull(),

  firstName: text("first_name"),
  lastName: text("last_name"),
  companyName: text("company_name"),
  jobTitle: text("job_title"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
})
