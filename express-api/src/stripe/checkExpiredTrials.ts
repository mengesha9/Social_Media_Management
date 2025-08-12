import { db, eq, usersTable, and, lte } from "@squib/db"
import { Request, Response } from "express"
import { handleExcessAgents, stopAllRunningAgents } from "./utils/handleExcessAgents"
import logger from "@squib/logger"

/**
 * Checks for expired trials and converts users back to free plan
 * This should be called periodically by a scheduler
 */
export default async function checkExpiredTrials(req: Request, res: Response) {
  try {
    const now = new Date()
    
    // Find all users on trial plan with expired trial dates
    const expiredTrialUsers = await db.query.usersTable.findMany({
      where: and(
        eq(usersTable.plan, "trial"),
        lte(usersTable.trialEndsAt, now)
      ),
    })
    
    const results = []
    
    for (const user of expiredTrialUsers) {
      try {
        
        // Update user to free plan
        const [updatedUser] = await db
          .update(usersTable)
          .set({
            plan: "free",
            agentLimit: 1, // Free plan gets 1 agent
            concurrentAgentLimit: 0, // Free users can't run agents
            // Keep trial dates for historical record
          })
          .where(eq(usersTable.id, user.id))
          .returning({ id: usersTable.id, email: usersTable.email })
        
        if (updatedUser) {
          logger.info(`[checkExpiredTrials] Trial expired for user ${updatedUser.id} (${updatedUser.email}), converting to free plan`)
          
          // CRITICAL: Stop ALL running agents since free users (concurrentAgentLimit = 0) can't run any agents
          const stopResult = await stopAllRunningAgents(updatedUser.id, "Trial expired - free plan does not allow running agents")
          
          if (stopResult.stoppedCount > 0) {
            logger.info(`[checkExpiredTrials] Stopped ${stopResult.stoppedCount} running agents for user ${updatedUser.id}`)
          }
          
          // Also handle excess agents (free plan only allows 1)
          const agentResult = await handleExcessAgents(updatedUser.id, 1)
          
          results.push({
            userId: updatedUser.id,
            email: updatedUser.email,
            stoppedAgents: agentResult.stoppedCount,
            success: true
          })
          
          // TODO: Send email notification about trial expiration
          // You would call your email service here
        }
      } catch (userError) {
        logger.error(`[checkExpiredTrials] Error processing user ${user.id}:`, userError)
        const errorMessage = userError instanceof Error ? userError.message : String(userError)
        results.push({
          userId: user.id,
          email: user.email,
          error: errorMessage,
          success: false
        })
      }
    }
    
    return res.status(200).json({
      success: true,
      processedCount: results.length,
      results: results
    })
    
  } catch (error) {
    logger.error("[checkExpiredTrials] Error checking expired trials:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to check expired trials"
    })
  }
}