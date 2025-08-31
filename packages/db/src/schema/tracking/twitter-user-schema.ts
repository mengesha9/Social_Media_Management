import { jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core"

export const twitterUserTable = pgTable("twitter_user", {
  id: uuid("id").primaryKey().defaultRandom(),
  twitterId: text("twitter_id").notNull(),
  username: text("username").notNull(),
  name: text("name"),
  profileImageUrl: text("profile_image_url"),
  fullData: jsonb("full_data"),
})
