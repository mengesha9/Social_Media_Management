"use server"

import { db, desc, eq, toneAnalyticsTable } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

type ToneLabel =
  | "professional"
  | "conversational"
  | "inspirational"
  | "educational"
  | "playful"
  | "philosophical"
  | "tactical"

type ToneDistribution = Partial<Record<ToneLabel, number>>

export type TonePerformanceAnalysis = {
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

export async function getToneAnalytics(agentId: string, timeframe: "week" | "month" = "month") {
  try {
    // Verify user owns this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    const ownsAgent = user.agents.some((agent: any) => agent.id === agentId)
    if (!ownsAgent) {
      return { data: null, error: "Agent not found" }
    }

    const cutoffDate = new Date()
    if (timeframe === "week") {
      cutoffDate.setDate(cutoffDate.getDate() - 7)
    } else {
      cutoffDate.setDate(cutoffDate.getDate() - 30)
    }

    // Get analytics data
    const analytics = await db.query.toneAnalyticsTable.findMany({
      where: eq(toneAnalyticsTable.agentId, agentId),
      orderBy: desc(toneAnalyticsTable.createdAt),
    })

    // If not enough data, return null
    if (analytics.length < 10) {
      return { data: null, error: null }
    }

    // Calculate statistics per tone
    const statistics: Record<string, any> = {}
    const toneGroups = analytics.reduce((acc: any, record: any) => {
      const tone = record.toneLabel
      if (!acc[tone]) {
        acc[tone] = []
      }
      acc[tone].push(record)
      return acc
    }, {})

    for (const [tone, records] of Object.entries(toneGroups) as any) {
      const generatedCount = records.length
      const selectedCount = records.filter((r: any) => r.wasSelected).length
      const publishedCount = records.filter((r: any) => r.wasPublished).length
      const selectionRate = generatedCount > 0 ? selectedCount / generatedCount : 0
      const publishRate = selectedCount > 0 ? publishedCount / selectedCount : 0
      const avgEngagement =
        records.reduce((sum: number, r: any) => sum + (r.engagementScore || 0), 0) / records.length

      statistics[tone] = {
        generatedCount,
        selectedCount,
        publishedCount,
        selectionRate,
        publishRate,
        avgEngagement,
      }
    }

    // Simple recommendations: favor tones with higher selection rates
    const currentWeights: ToneDistribution = {}
    const recommendedWeights: ToneDistribution = {}

    Object.entries(statistics).forEach(([tone, stats]: any) => {
      currentWeights[tone as ToneLabel] = Math.round(
        (stats.generatedCount / analytics.length) * 100,
      )
      // Recommend based on selection rate
      const score = stats.selectionRate * 0.6 + stats.avgEngagement * 0.4
      recommendedWeights[tone as ToneLabel] = Math.round(score * 100)
    })

    const reasoning = [
      "Recommendations based on selection patterns and engagement metrics",
      "Higher weights assigned to tones with better selection rates",
      "Engagement scores factored into recommendations",
    ]

    const analysis: TonePerformanceAnalysis = {
      currentWeights,
      recommendedWeights,
      reasoning,
      statistics,
    }

    return { data: analysis, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch tone analytics" }
  }
}
