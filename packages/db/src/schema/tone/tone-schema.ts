import { pgTable, text, uuid, jsonb, timestamp, boolean, index } from "drizzle-orm/pg-core"
import { agentsTable } from "../sigma/sigma-schema"

export const toneLabels = [
  "professional",
  "conversational",
  "inspirational",
  "educational",
  "playful",
  "philosophical",
  "tactical",
] as const

export type ToneLabel = (typeof toneLabels)[number]

export type ToneAttributes = {
  formality: number
  emotion: number
  directness: number
  complexity: number
}

export type ToneDistribution = Partial<Record<ToneLabel, number>>

export type PlatformOverrides = {
  twitter?: ToneDistribution
  linkedin?: ToneDistribution
  reddit?: ToneDistribution
}

export const tonePresetsTable = pgTable(
  "tone_presets",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    toneDistribution: jsonb("tone_distribution").$type<ToneDistribution>().notNull(),
    primaryTone: text("primary_tone").$type<ToneLabel>().notNull(),
    secondaryTone: text("secondary_tone").$type<ToneLabel>().notNull(),
    platformOverrides: jsonb("platform_overrides").$type<PlatformOverrides>().default({}),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("tone_presets_agent_id_idx").on(t.agentId),
    index("tone_presets_active_idx").on(t.isActive),
  ],
)

export type EngagementMetrics = {
  likes?: number
  comments?: number
  shares?: number
  impressions?: number
  engagementRate?: number
}

export const toneAnalyticsTable = pgTable(
  "tone_analytics",
  {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    agentId: uuid("agent_id")
      .references(() => agentsTable.id, { onDelete: "cascade" })
      .notNull(),
    actionId: uuid("action_id").notNull(),
    platform: text("platform").$type<"twitter" | "linkedin" | "reddit">().notNull(),
    toneLabel: text("tone_label").$type<ToneLabel>().notNull(),
    wasSelected: boolean("was_selected").notNull(),
    wasPublished: boolean("was_published").default(false).notNull(),
    engagementMetrics: jsonb("engagement_metrics").$type<EngagementMetrics>().default({}),
    contextTags: text("context_tags").array().default([]),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("tone_analytics_agent_idx").on(t.agentId),
    index("tone_analytics_tone_idx").on(t.toneLabel),
    index("tone_analytics_created_idx").on(t.createdAt),
  ],
)

