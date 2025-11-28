import {
  db,
  eq,
  and,
  gte,
  userEngagementPreferencesTable,
  incomingRepliesTable,
} from "@squib/db"
import logger from "@squib/logger"

export class UserPreferenceTracker {
  /**
   * Track user interaction with agent
   */
  async trackInteraction(params: {
    agentId: string
    platformUserId: string
    platformUsername: string
    interactionType: "reply" | "like" | "retweet" | "block" | "mute"
  }): Promise<void> {
    try {
      const existing = await db.query.userEngagementPreferencesTable.findFirst({
        where: and(
          eq(userEngagementPreferencesTable.agentId, params.agentId),
          eq(userEngagementPreferencesTable.platformUserId, params.platformUserId)
        ),
      })

      const isPositive = ["reply", "like", "retweet"].includes(params.interactionType)
      const isNegative = ["block", "mute"].includes(params.interactionType)

      if (existing) {
        // Update existing
        await db
          .update(userEngagementPreferencesTable)
          .set({
            totalInteractions: existing.totalInteractions + 1,
            lastInteractionAt: new Date(),
            positiveEngagements: existing.positiveEngagements + (isPositive ? 1 : 0),
            negativeEngagements: existing.negativeEngagements + (isNegative ? 1 : 0),
            autoResponseEnabled: !isNegative, // Disable if user blocks/mutes
            updatedAt: new Date(),
          })
          .where(eq(userEngagementPreferencesTable.id, existing.id))

        logger.info(
          `Updated engagement preferences for user ${params.platformUsername} (${params.interactionType})`
        )
      } else {
        // Create new
        await db.insert(userEngagementPreferencesTable).values({
          agentId: params.agentId,
          platformUserId: params.platformUserId,
          platformUsername: params.platformUsername,
          totalInteractions: 1,
          lastInteractionAt: new Date(),
          firstInteractionAt: new Date(),
          positiveEngagements: isPositive ? 1 : 0,
          negativeEngagements: isNegative ? 1 : 0,
          autoResponseEnabled: !isNegative,
        })

        logger.info(`Created engagement preferences for new user ${params.platformUsername}`)
      }
    } catch (error) {
      logger.error(`Error tracking interaction:`, error)
    }
  }

  /**
   * Check if agent should auto-respond to this user
   */
  async shouldAutoRespond(params: { agentId: string; platformUserId: string }): Promise<boolean> {
    try {
      const prefs = await db.query.userEngagementPreferencesTable.findFirst({
        where: and(
          eq(userEngagementPreferencesTable.agentId, params.agentId),
          eq(userEngagementPreferencesTable.platformUserId, params.platformUserId)
        ),
      })

      // Default to enabled if no preferences exist
      if (!prefs) return true

      // Check if auto-response is disabled
      if (!prefs.autoResponseEnabled) {
        logger.info(`Auto-response disabled for user ${prefs.platformUsername}`)
        return false
      }

      // Check daily limit
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const todayResponses = await db
        .select()
        .from(incomingRepliesTable)
        .where(
          and(
            eq(incomingRepliesTable.agentId, params.agentId),
            eq(incomingRepliesTable.authorId, params.platformUserId),
            eq(incomingRepliesTable.responseGenerated, true),
            gte(incomingRepliesTable.createdAt, today)
          )
        )

      const withinLimit = todayResponses.length < prefs.maxRepliesPerDay

      if (!withinLimit) {
        logger.info(
          `Daily limit reached for user ${prefs.platformUsername} (${todayResponses.length}/${prefs.maxRepliesPerDay})`
        )
      }

      return withinLimit
    } catch (error) {
      logger.error(`Error checking auto-respond eligibility:`, error)
      return false // Default to safe behavior
    }
  }

  /**
   * Disable auto-response for a specific user
   */
  async disableAutoResponse(agentId: string, platformUserId: string): Promise<void> {
    try {
      const prefs = await db.query.userEngagementPreferencesTable.findFirst({
        where: and(
          eq(userEngagementPreferencesTable.agentId, agentId),
          eq(userEngagementPreferencesTable.platformUserId, platformUserId)
        ),
      })

      if (prefs) {
        await db
          .update(userEngagementPreferencesTable)
          .set({
            autoResponseEnabled: false,
            updatedAt: new Date(),
          })
          .where(eq(userEngagementPreferencesTable.id, prefs.id))

        logger.info(`Disabled auto-response for user ${prefs.platformUsername}`)
      }
    } catch (error) {
      logger.error(`Error disabling auto-response:`, error)
    }
  }
}
