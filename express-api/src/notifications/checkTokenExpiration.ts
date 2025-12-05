import { agentsTable, db, desc, isNotNull, oauthTokensTable } from "@squib/db"
import { sendReauthEmail } from "./sendReauthEmail"

/**
 * Check for tokens that are expiring soon (within 24 hours) or already expired
 * and send appropriate email notifications
 */
export async function checkTokenExpiration() {
  try {
    const now = new Date()
    const graceWindow = 24 * 60 * 60 * 1000
    const expirationThreshold = new Date(now.getTime() + graceWindow)

    // Get all agents with credentials
    const agents = await db.query.agentsTable.findMany({
      where: isNotNull(agentsTable.credentialsId),
      with: {
        credentials: {
          with: {
            oauthTokens: {
              orderBy: [desc(oauthTokensTable.createdAt)],
              limit: 1,
            },
          },
        },
        user: true,
      },
    })

    const agentsWithCredentials = agents.filter((agent) => {
      return !!(agent as any).credentials && !!agent.credentialsId
    }) as Array<
      (typeof agents)[0] & {
        credentials: { oauthTokens: Array<{ expiresAt: Date | null; refreshToken: string | null }> }
      }
    >

    let expiringSoonCount = 0
    let expiredCount = 0
    let errors = 0

    for (const agent of agentsWithCredentials) {
      try {
        if (
          !agent.credentials ||
          !agent.credentials.oauthTokens ||
          agent.credentials.oauthTokens.length === 0
        ) {
          continue
        }

        if (!agent.userId) {
          continue
        }

        const latestToken = agent.credentials.oauthTokens[0]
        if (!latestToken.expiresAt) {
          continue
        }

        const expiresAt = new Date(latestToken.expiresAt)
        const hasRefreshToken = !!latestToken.refreshToken
        const isExpired = expiresAt <= now
        const isExpiringSoon = expiresAt <= expirationThreshold && expiresAt > now

        if (!isExpired && !isExpiringSoon) {
          continue
        }

        if (isExpired && !hasRefreshToken) {
          const platform = agent.client as "twitter" | "linkedin" | "reddit" | "instagram"
          const reason = "Token expired and no refresh token available"

          const result = await sendReauthEmail(
            agent.userId,
            agent.id,
            platform,
            "reauth_needed",
            reason,
          )

          if (result.success) {
            expiredCount++
          } else {
            errors++
          }
        } else if (isExpiringSoon && hasRefreshToken) {
          const platform = agent.client as "twitter" | "linkedin" | "reddit" | "instagram"
          const timeRemainingMs = expiresAt.getTime() - now.getTime()
          const hoursRemaining = Math.floor(timeRemainingMs / (1000 * 60 * 60))
          const timeRemaining =
            hoursRemaining > 0
              ? `${hoursRemaining} ${hoursRemaining === 1 ? "hour" : "hours"}`
              : "less than an hour"

          const result = await sendReauthEmail(
            agent.userId!,
            agent.id,
            platform,
            "expiring_soon",
            undefined,
            timeRemaining,
          )

          if (result.success) {
            expiringSoonCount++
          } else {
            errors++
          }
        }
      } catch (error) {
        errors++
      }
    }

    return {
      success: true,
      expiringSoonCount,
      expiredCount,
      errors,
      totalAgentsChecked: agentsWithCredentials.length,
    }
  } catch (error) {
    return {
      success: false,
      error: "Failed to check token expiration",
    }
  }
}
