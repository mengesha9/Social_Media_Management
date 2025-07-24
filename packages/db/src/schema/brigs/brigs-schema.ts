import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core"
import { charactersTable } from "../character/character-schema"

export const brigsTable = pgTable("brigs", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  characterId: uuid("character_id")
    .references(() => charactersTable.id, { onDelete: "cascade" })
    .notNull(),

  // when the test was taken
  createdAt: timestamp("created_at").notNull().defaultNow(),

  // the final 4-letter MBTI type, e.g. "ENFP"
  mbti: text("mbti").notNull(),

  // individual scores for each pole
  energy: text("energy"),
  mind: text("mind"),
  nature: text("nature"),
  tactics: text("tactics"),
  identity: text("identity"),

  // optional: raw responses keyed by question id
  responses: jsonb("responses").$type<Record<string, any>>().notNull().default({}),

  personality: text("personality"),
  role: text("role"),
})
