import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"

export default async function getUserInfo(
  userId: string,
  optionalProperties: {
    withOnboarding?: boolean
    platform?: "twitter" | "linkedin"
    agentId?: string
  } = { withOnboarding: false },
) {
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
      with: {
        onboarding: optionalProperties.withOnboarding ? true : undefined,
      },
    })

    if (!user) {
      return {
        data: null,
        error: "User not found",
      }
    }

    // If onboarding is requested, find the specific onboarding record
    if (
      optionalProperties.withOnboarding &&
      "onboarding" in user &&
      user.onboarding &&
      Array.isArray(user.onboarding)
    ) {
      let selectedOnboarding = null

      // Priority 1: If agentId is provided, find onboarding for that specific agent
      if (optionalProperties.agentId) {
        selectedOnboarding = user.onboarding.find(
          (onboarding: { agentId: string; platform: string }) =>
            onboarding.agentId === optionalProperties.agentId,
        )
      }

      // Priority 2: If platform is specified but no agent-specific onboarding found, filter by platform
      if (!selectedOnboarding && optionalProperties.platform) {
        selectedOnboarding = user.onboarding.find(
          (onboarding: { agentId: string; platform: string }) =>
            onboarding.platform === optionalProperties.platform,
        )
      }

      // Priority 3: For backward compatibility, return the first onboarding if no specific match found
      if (!selectedOnboarding) {
        selectedOnboarding = user.onboarding[0] || null
      }

      return {
        data: {
          ...user,
          onboarding: selectedOnboarding,
        },
        error: null,
      }
    }

    return {
      data: user,
      error: null,
    }
  } catch (error) {
    logger.error("Error getting user info:", error)
    return {
      data: null,
      error: "Error getting user info",
    }
  }
}
