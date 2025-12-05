import type { EngagementMetrics, ToneLabel } from "@squib/db"
import { and, db, eq, toneAnalyticsTable } from "@squib/db"
import { logger } from "@squib/logger"

type PostVariation = {
  tone?: {
    label: string
    [key: string]: any
  }
  [key: string]: any
}

export class ToneAnalyticsTracker {
  async trackVariantGeneration(
    agentId: string,
    actionId: string,
    variants: PostVariation[],
    platform: "twitter" | "linkedin" | "reddit",
  ): Promise<void> {
    const records = variants
      .filter((v) => v.tone?.label)
      .map((variant) => ({
        agentId,
        actionId,
        platform,
        toneLabel: variant.tone!.label as ToneLabel,
        wasSelected: false,
        wasPublished: false,
      }))

    if (records.length === 0) return

    await db.insert(toneAnalyticsTable).values(records)

    logger.info("Tracked tone variant generation", {
      agentId,
      actionId,
      platform,
      variantCount: records.length,
      tones: records.map((r) => r.toneLabel),
    })
  }

  async trackVariantSelection(actionId: string, selectedToneLabel: ToneLabel): Promise<void> {
    await db
      .update(toneAnalyticsTable)
      .set({ wasSelected: true })
      .where(
        and(
          eq(toneAnalyticsTable.actionId, actionId),
          eq(toneAnalyticsTable.toneLabel, selectedToneLabel),
        ),
      )

    logger.info("Tracked tone variant selection", { actionId, selectedTone: selectedToneLabel })
  }

  async trackVariantPublished(actionId: string): Promise<void> {
    await db
      .update(toneAnalyticsTable)
      .set({ wasPublished: true })
      .where(
        and(eq(toneAnalyticsTable.actionId, actionId), eq(toneAnalyticsTable.wasSelected, true)),
      )

    logger.info("Tracked tone variant published", { actionId })
  }

  async updateEngagementMetrics(
    actionId: string,
    metrics: {
      likes?: number
      comments?: number
      shares?: number
      impressions?: number
    },
  ): Promise<void> {
    const engagementRate =
      metrics.impressions && metrics.impressions > 0
        ? ((metrics.likes || 0) + (metrics.comments || 0) + (metrics.shares || 0)) /
          metrics.impressions
        : undefined

    const engagementMetrics: EngagementMetrics = {
      ...metrics,
      engagementRate,
    }

    await db
      .update(toneAnalyticsTable)
      .set({ engagementMetrics })
      .where(eq(toneAnalyticsTable.actionId, actionId))

    logger.info("Updated engagement metrics for tone analytics", {
      actionId,
      engagementRate,
    })
  }
}
