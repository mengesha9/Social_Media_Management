import { MessageExample } from "../../types/agent"
import { sql } from "drizzle-orm"
import { pgTable, text, uuid, jsonb } from "drizzle-orm/pg-core"

export const charactersTable = pgTable("characters", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),
  // These are all forced arrays for better responses
  adjectives: text("adjectives").array().notNull(),
  bio: text("bio").array().notNull(),
  knowledge: text("knowledge").array().notNull(),
  lore: text("lore").array().notNull(),
  generalStyle: text("general_style").array().notNull(),
  chatStyle: text("chat_style").array().notNull(),
  postStyle: text("post_style").array().notNull(),
  topics: text("topics").array().notNull(), // lets make an enumeration for this
  postExamples: text("post_examples").array().notNull(),
  // not sure plugins is for yet
  plugins: text("plugins")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),

  messageExamples: jsonb("message_examples")
    .array()
    .notNull()
    .default(sql`'[]'::jsonb[]`)
    .$type<MessageExample[]>(),

  systemPrompt: text("system_prompt").notNull(), // Maybe not allow the user to change this (no george droyd posts, etc.)
})
