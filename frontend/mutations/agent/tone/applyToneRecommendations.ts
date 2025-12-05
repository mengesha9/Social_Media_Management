"use server"

import { getToneAnalytics } from "@/fetches/agent/getToneAnalytics"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, charactersTable, db, eq, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"

export async function applyToneRecommendations(
  agentId: string,
  timeframe: "week" | "month" = "month",
) {
  try {
    // Verify user owns this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!agent) {
      return { data: null, error: "Agent not found" }
    }

    // Get tone analytics
    const { data: analytics, error: analyticsError } = await getToneAnalytics(agentId, timeframe)
    if (analyticsError || !analytics) {
      return { data: null, error: "Not enough tone data to generate recommendations" }
    }

    // Update character's tone weights with recommended weights
    await db
      .update(charactersTable)
      .set({
        toneWeights: analytics.recommendedWeights,
      })
      .where(eq(charactersTable.agentId, agentId))

    return { data: true, error: null }
  } catch (error) {
    logger.error("Error applying tone recommendations", {
      error: error instanceof Error ? error.message : String(error),
      agentId,
      timeframe,
    })
    return { data: null, error: "Failed to apply recommendations" }
  }
}
