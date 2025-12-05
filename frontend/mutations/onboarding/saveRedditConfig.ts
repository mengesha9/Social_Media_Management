"use server"

import { db, eq, onboardingTable } from "@squib/db"
import logger from "@squib/logger"

export default async function saveRedditConfig(
  agentId: string,
  values: {
    targetSubreddits: string[]
    engagementLevel: "low" | "medium" | "high"
    avoidNSFW: boolean
  },
) {
  try {
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })
    if (!onboarding) return { error: "Onboarding not found" }

    const additional = {
      ...(onboarding.additionalReferencesInfo
        ? JSON.parse(onboarding.additionalReferencesInfo)
        : {}),
      targetSubreddits: values.targetSubreddits,
      engagementLevel: values.engagementLevel,
      avoidNSFW: values.avoidNSFW,
      preferredSort: "hot",
    }

    await db
      .update(onboardingTable)
      .set({ additionalReferencesInfo: JSON.stringify(additional), updatedAt: new Date() })
      .where(eq(onboardingTable.id, onboarding.id))

    logger.info("Saved Reddit onboarding config", {
      agentId,
      engagementLevel: values.engagementLevel,
    })
    return { error: null }
  } catch (error) {
    logger.error("Failed to save Reddit onboarding config", { agentId, error })
    return { error: "Failed to save Reddit config" }
  }
}
