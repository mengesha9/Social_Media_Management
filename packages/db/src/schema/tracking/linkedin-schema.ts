import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"

export const linkedinProfilesTable = pgTable("linkedin_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  profileId: text("profile_id").notNull(),
  profileName: text("profile_name").notNull(),
  profileUrl: text("profile_url").notNull(),
  data: jsonb("data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
})
