import { MessageExample } from "../../types/agent"
import { pgTable, text, uuid, jsonb } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const charactersTable = pgTable("characters", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),

  system: text("system").notNull().default(""), // Maybe not allow the user to change this (no george droyd posts, etc.)

  // These are all forced arrays for better responses
  bio: text("bio").array().notNull().default([]),
  lore: text("lore").array().notNull().default([]),
  adjectives: text("adjectives").array().notNull().default([]),
  knowledge: text("knowledge").array().notNull().default([]),
  postExamples: text("post_examples").array().notNull().default([]),
  topics: text("topics").array().notNull().default([]), // lets make an enumeration for this
  postLengthConstraints: jsonb("post_length_constraints")
    .$type<{
      min: number
      max: number
    }>()
    .notNull()
    .default({ min: 24, max: 280 }), // hard limits in characters
  replyLengthConstraints: jsonb("reply_length_constraints")
    .$type<{
      min: number
      max: number
    }>()
    .notNull()
    .default({ min: 24, max: 280 }), // hard limits in characters
  messageExamples: jsonb("message_examples")
    .$type<MessageExample[][]>()
    .default([])
    .notNull(),
  style: jsonb("style")
    .$type<{
      all: string[]
      chat: string[]
      post: string[]
    }>()
    .notNull()
    .default({ all: [], chat: [], post: [] }),
})
