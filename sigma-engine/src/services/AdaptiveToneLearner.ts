import type { ToneDistribution, ToneLabel } from "@squib/db"
import { and, charactersTable, db, eq, gte, toneAnalyticsTable } from "@squib/db"
import { logger } from "@squib/logger"

type TonePerformanceAnalysis = {
  currentWeights: ToneDistribution
  recommendedWeights: ToneDistribution
  reasoning: string[]
  statistics: Record<
    string,
    {
      generatedCount: number
      selectedCount: number
      publishedCount: number
      selectionRate: number
      publishRate: number
      avgEngagement: number
    }
  >
}

export class AdaptiveToneLearner {
  async analyzeTonePerformance(
    agentId: string,
    timeframe: "week" | "month" = "month",
  ): Promise<TonePerformanceAnalysis | null> {
    const startDate =
      timeframe === "week"
        ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
        : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

    const analytics = await db.query.toneAnalyticsTable.findMany({
      where: and(
        eq(toneAnalyticsTable.agentId, agentId),
        gte(toneAnalyticsTable.createdAt, startDate),
      ),
    })

    if (analytics.length < 10) {
      logger.info("Not enough data for tone analysis", {
        agentId,
        dataPoints: analytics.length,
        minRequired: 10,
      })
      return null
    }

    const toneStats: Record<
      string,
      {
        generated: number
        selected: number
        published: number
        totalEngagement: number
        engagementCount: number
      }
    > = {}

    for (const record of analytics) {
      const tone = record.toneLabel
      if (!toneStats[tone]) {
        toneStats[tone] = {
          generated: 0,
          selected: 0,
          published: 0,
          totalEngagement: 0,
          engagementCount: 0,
        }
      }

      toneStats[tone].generated++
      if (record.wasSelected) toneStats[tone].selected++
      if (record.wasPublished) toneStats[tone].published++

      const engagementRate = record.engagementMetrics?.engagementRate
      if (engagementRate !== undefined && engagementRate !== null) {
        toneStats[tone].totalEngagement += engagementRate
        toneStats[tone].engagementCount++
      }
    }

    const statistics: Record<string, any> = {}
    const toneScores: Record<string, number> = {}
    const reasoning: string[] = []

    for (const [tone, stats] of Object.entries(toneStats)) {
      const selectionRate = stats.generated > 0 ? stats.selected / stats.generated : 0
      const publishRate = stats.selected > 0 ? stats.published / stats.selected : 0
      const avgEngagement =
        stats.engagementCount > 0 ? stats.totalEngagement / stats.engagementCount : 0

      statistics[tone] = {
        generatedCount: stats.generated,
        selectedCount: stats.selected,
        publishedCount: stats.published,
        selectionRate,
        publishRate,
        avgEngagement,
      }

      const score = selectionRate * 60 + avgEngagement * 40

      toneScores[tone] = score

      if (selectionRate > 0.5) {
        reasoning.push(
          `${tone}: High user preference (${(selectionRate * 100).toFixed(0)}% selection rate)`,
        )
      }
      if (avgEngagement > 0.05) {
        reasoning.push(`${tone}: Strong engagement (${(avgEngagement * 100).toFixed(2)}% avg rate)`)
      }
      if (selectionRate < 0.1 && stats.generated > 3) {
        reasoning.push(
          `${tone}: Low selection rate (${(selectionRate * 100).toFixed(0)}%) - consider reducing`,
        )
      }
    }

    const total = Object.values(toneScores).reduce((sum, val) => sum + val, 0)
    const recommendedWeights: ToneDistribution = {}

    if (total > 0) {
      for (const [tone, score] of Object.entries(toneScores)) {
        recommendedWeights[tone as ToneLabel] = Math.round((score / total) * 100)
      }
    }

    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agentId),
    })

    logger.info("Analyzed tone performance", {
      agentId,
      timeframe,
      dataPoints: analytics.length,
      tones: Object.keys(toneStats),
      topTone: Object.entries(toneScores).sort(([, a], [, b]) => b - a)[0]?.[0],
    })

    return {
      currentWeights: (character?.toneWeights as ToneDistribution) || {},
      recommendedWeights,
      reasoning,
      statistics,
    }
  }

  async applyRecommendedWeights(
    agentId: string,
    timeframe: "week" | "month" = "month",
  ): Promise<void> {
    const analysis = await this.analyzeTonePerformance(agentId, timeframe)

    if (!analysis) {
      throw new Error("Not enough data to apply recommended weights")
    }

    await db
      .update(charactersTable)
      .set({ toneWeights: analysis.recommendedWeights })
      .where(eq(charactersTable.agentId, agentId))

    logger.info("Applied adaptive tone weights", {
      agentId,
      newWeights: analysis.recommendedWeights,
      reasoning: analysis.reasoning,
    })
  }
}
