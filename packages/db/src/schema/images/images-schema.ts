import { relations } from "drizzle-orm"
import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export type ImageSummary = {
  // Core visual elements
  subjects: string[]

  setting: {
    location: string
    environment: string
    time_of_day: "morning" | "afternoon" | "evening" | "night" | "unknown" | null
    weather: string | null
  }

  // Visual characteristics
  composition: {
    viewpoint: "close-up" | "medium shot" | "wide shot" | "aerial" | "ground level" | "other"
    angle: "straight on" | "from below" | "from above" | "side view" | "diagonal" | "other"
    focal_point: string
  }

  colors: {
    dominant_colors: string[]
    color_mood: "warm" | "cool" | "vibrant" | "muted" | "monochrome" | "mixed"
  }

  lighting: {
    type: "natural" | "artificial" | "mixed"
    quality: "bright" | "dim" | "dramatic" | "soft" | "harsh"
    direction: "front-lit" | "back-lit" | "side-lit" | "top-lit" | "mixed"
  }

  // Emotional and contextual elements
  mood: string
  activity: string
  relationships: string | null

  // Technical details
  style: "photograph" | "illustration" | "artwork" | "screenshot" | "digital art" | "other"
  quality: "sharp" | "blurry" | "grainy" | "professional" | "candid" | "filtered"

  // Contextual hints
  cultural_elements: string[] | null
  time_indicators: string[] | null

  // Notable details
  interesting_details: string[] | null
  text_visible: string[] | null
  brand_elements: string[] | null
}

export type GenerationMetadata = {
  type: "ai_generated"
  provider: "replicate" | "openai" | "dall-e"
  model: string
  userPrompt: string
  generatedAt: string
  sourceImageId?: string | null
  styleTemplate?: "corporate" | "lifestyle" | "product" | "abstract" | null
  variantIndex?: number
}

export const imageUploadsTable = pgTable(
  "image_uploads",
  {
    id: uuid("id").primaryKey().notNull().defaultRandom(),
    agentId: uuid("agent_id").references(() => agentsTable.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    path: text("path").notNull(),
    size: integer("size").notNull(),
    ai_summary: jsonb("ai_summary").$type<ImageSummary>(),
    generation_metadata: jsonb("generation_metadata").$type<GenerationMetadata>(),
    canUse: boolean("can_use").notNull().default(true),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    // Index Advisor recommendation - improves agent data joins 8x
    index("image_uploads_agent_id_idx").on(table.agentId),
  ],
)

export const imageRelations = relations(imageUploadsTable, ({ one }) => ({
  agent: one(agentsTable, {
    fields: [imageUploadsTable.agentId],
    references: [agentsTable.id],
  }),
}))
