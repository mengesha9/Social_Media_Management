import { usersTable } from "../../schema";
import { jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";

export const userCookiesTable = pgTable("user_cookies", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  userId: uuid("user_id")
    .references(() => usersTable.id, { onDelete: "cascade" })
    .notNull(),
  twitterCookie: text("twitter_cookie"),
})
