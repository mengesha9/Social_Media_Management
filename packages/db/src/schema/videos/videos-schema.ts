import { relations } from "drizzle-orm"
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export type VideoSummary = {
  // Core visual elements
  subjects: string[]
  setting: {
    location: string
    environment: string
    time_of_day: "morning" | "afternoon" | "evening" | "night" | "unknown" | null
    weather: string | null
  }

  // Video characteristics
  duration: number | null // Duration in seconds
  quality: "high" | "medium" | "low" | "unknown"
  resolution: {
    width: number | null
    height: number | null
  }

  // Content analysis
  mood: string
  activity: string
  relationships: string | null

  // Notable details
  people_present: string[] | null
  text_visible: string[] | null
  brand_elements: string[] | null
  audio_present: boolean
  has_speech: boolean
}

export const videoUploadsTable = pgTable(
  "video_uploads",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    agentId: uuid("agent_id").references(() => agentsTable.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    path: text("path").notNull(),
    size: integer("size").notNull(),
    mimeType: text("mime_type").notNull(), // e.g., "video/mp4", "video/quicktime"
    duration: integer("duration"), // Duration in seconds
    ai_summary: jsonb("ai_summary").$type<VideoSummary>(),
    canUse: boolean("can_use").notNull().default(true),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    // Index Advisor recommendation - improves agent data joins 8x
    index("video_uploads_agent_id_idx").on(table.agentId),
  ],
)

export const videoRelations = relations(videoUploadsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [videoUploadsTable.agentId],
    references: [agentsTable.id],
  }),
}))
