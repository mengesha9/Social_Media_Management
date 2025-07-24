import { db, eq, and, notificationPreferencesTable, sentNotificationsTable, actionsTable, agentsTable, isNotNull } from "@squib/db"
import { sendAgentFirstActionEmail } from "./sendAgentFirstActionEmail"
import logger from "@squib/logger"

export async function checkAndSendFirstActionNotifications() {
  try {
    // Get all notification preferences for "first_action" that are enabled
    const activePreferences = await db.query.notificationPreferencesTable.findMany({
      where: and(
        eq(notificationPreferencesTable.type, "first_action"),
        eq(notificationPreferencesTable.enabled, true)
      ),
      with: {
        agent: true,
      }
    })

    logger.info(`[checkFirstActions] Found ${activePreferences.length} active notification preferences`)

    let emailsSent = 0
    let errors = 0

    for (const preference of activePreferences) {
      try {
        // Check if we've already sent a notification for this agent/user
        const alreadySent = await db.query.sentNotificationsTable.findFirst({
          where: and(
            eq(sentNotificationsTable.userId, preference.userId),
            eq(sentNotificationsTable.agentId, preference.agentId),
            eq(sentNotificationsTable.type, "first_action")
          ),
        })

        if (alreadySent) {
          continue
        }

        // Check if the agent has any approved actions
        const firstAction = await db.query.actionsTable.findFirst({
          where: and(
            eq(actionsTable.agentId, preference.agentId),
            eq(actionsTable.status, "approved")
          ),
          orderBy: (actions, { asc }) => [asc(actions.createdAt)],
        })

        if (!firstAction) {
          continue
        }

        // Send the notification email
        logger.info(`[checkFirstActions] Sending first action notification for agent ${preference.agentId}`)
        
        const result = await sendAgentFirstActionEmail(
          preference.userId,
          preference.agentId,
          firstAction.id,
          false // Don't force resend in scheduled checks
        )

        if (result.success) {
          emailsSent++
          
          // Disable the preference after sending
          await db.update(notificationPreferencesTable)
            .set({ enabled: false, updatedAt: new Date() })
            .where(eq(notificationPreferencesTable.id, preference.id))
        } else {
          errors++
          logger.error(`[checkFirstActions] Failed to send email for preference ${preference.id}: ${result.error}`)
        }
      } catch (error) {
        errors++
        logger.error(`[checkFirstActions] Error processing preference ${preference.id}:`, error)
      }
    }

    const summary = {
      checked: activePreferences.length,
      emailsSent,
      errors,
    }

    logger.info(`[checkFirstActions] Completed: ${JSON.stringify(summary)}`)
    return summary
  } catch (error) {
    logger.error("[checkFirstActions] Fatal error:", error)
    throw error
  }
}