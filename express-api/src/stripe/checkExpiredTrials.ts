import { db, eq, usersTable, and, lte } from "@squib/db"
import { Request, Response } from "express"
import { handleExcessAgents } from "./utils/handleExcessAgents"

/**
 * Checks for expired trials and converts users back to free plan
 * This should be called periodically by a scheduler
 */
export default async function checkExpiredTrials(req: Request, res: Response) {
  console.log("[checkExpiredTrials] Checking for expired trials...")
  
  try {
    const now = new Date()
    
    // Find all users on trial plan with expired trial dates
    const expiredTrialUsers = await db.query.usersTable.findMany({
      where: and(
        eq(usersTable.plan, "trial"),
        lte(usersTable.trialEndsAt, now)
      ),
    })
    
    console.log(`[checkExpiredTrials] Found ${expiredTrialUsers.length} users with expired trials`)
    
    const results = []
    
    for (const user of expiredTrialUsers) {
      try {
        console.log(`[checkExpiredTrials] Processing expired trial for user ${user.id} (${user.email})`)
        
        // Update user to free plan
        const [updatedUser] = await db
          .update(usersTable)
          .set({
            plan: "free",
            agentLimit: 1, // Free plan gets 1 agent
            // Keep trial dates for historical record
          })
          .where(eq(usersTable.id, user.id))
          .returning({ id: usersTable.id, email: usersTable.email })
        
        if (updatedUser) {
          // Stop excess agents (free plan only allows 1)
          const agentResult = await handleExcessAgents(updatedUser.id, 1)
          
          results.push({
            userId: updatedUser.id,
            email: updatedUser.email,
            stoppedAgents: agentResult.stoppedCount,
            success: true
          })
          
          console.log(`[checkExpiredTrials] Successfully converted user ${updatedUser.id} to free plan and stopped ${agentResult.stoppedCount} agents`)
          
          // TODO: Send email notification about trial expiration
          // You would call your email service here
        }
      } catch (userError) {
        console.error(`[checkExpiredTrials] Error processing user ${user.id}:`, userError)
        const errorMessage = userError instanceof Error ? userError.message : String(userError)
        results.push({
          userId: user.id,
          email: user.email,
          error: errorMessage,
          success: false
        })
      }
    }
    
    console.log(`[checkExpiredTrials] Completed processing ${results.length} expired trials`)
    
    return res.status(200).json({
      success: true,
      processedCount: results.length,
      results: results
    })
    
  } catch (error) {
    console.error("[checkExpiredTrials] Error checking expired trials:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to check expired trials"
    })
  }
}