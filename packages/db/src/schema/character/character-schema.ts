import { MessageExample } from "../../types/agent"
import { sql } from "drizzle-orm"
import { pgTable, text, uuid, jsonb, timestamp } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

type CharacterCredentials = {
  twitter: {
    username: string
    email: string
    password: string
  }
}

export const charactersTable = pgTable("characters", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),

  credentials: jsonb("credentials").$type<CharacterCredentials>(),

  // for jobname
  name: text("name").notNull(),
  username: text("username").notNull(),
  websites: text("websites").notNull(),

  error: text("error"),

  finishedAt: timestamp("finished_at"),

  system: text("system").notNull(), // Maybe not allow the user to change this (no george droyd posts, etc.)

  // These are all forced arrays for better responses
  bio: text("bio").array().notNull(),
  lore: text("lore").array().notNull(),
  adjectives: text("adjectives").array().notNull(),
  knowledge: text("knowledge").array().notNull(),
  postExamples: text("post_examples").array().notNull(),
  topics: text("topics").array().notNull(), // lets make an enumeration for this
  messageExamples: jsonb("message_examples")
    .$type<MessageExample[][]>()
    .default(sql`'[]'::jsonb`)
    .notNull(),
  style: jsonb("style")
    .$type<{
      all: string[]
      chat: string[]
      post: string[]
    }>()
    .notNull(),
})
