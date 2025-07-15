import { MessageExample } from "../../types/agent"
import { pgTable, text, uuid, jsonb, AnyPgColumn } from "drizzle-orm/pg-core"
import { usersTable } from "../user/user-schema"

export const charactersTable = pgTable("characters", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  userId: uuid("user_id").references(() => usersTable.id, {
    onDelete: "cascade",
  }),
  name: text("name").notNull(),

  system: text("system").notNull().default(""),

  bio: text("bio").array().notNull().default([]),
  lore: text("lore").array().notNull().default([]),
  adjectives: text("adjectives").array().notNull().default([]),
  knowledge: text("knowledge").array().notNull().default([]),
  postExamples: text("post_examples").array().notNull().default([]),
  topics: text("topics").array().notNull().default([]),
  messageExamples: jsonb("message_examples").$type<MessageExample[][]>().default([]).notNull(),
  previousId: uuid("previous_id").references((): AnyPgColumn => charactersTable.id, {
    onDelete: "set null",
  }),
  feedbackApplied: text("feedback_applied").array().notNull().default([]),
  style: jsonb("style")
    .$type<{
      all: string[]
      chat: string[]
      post: string[]
    }>()
    .notNull()
    .default({ all: [], chat: [], post: [] }),
})
