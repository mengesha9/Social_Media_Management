import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export const brigsTable = pgTable("brigs", {
  id: uuid("id").primaryKey().notNull().defaultRandom(),

  agentId: uuid("agent_id")
    .references(() => agentsTable.id, { onDelete: "cascade" })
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
