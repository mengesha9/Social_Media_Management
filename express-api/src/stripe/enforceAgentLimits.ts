import { db, eq, usersTable, agentsTable, and } from "@squib/db"
import { Request, Response } from "express"
import fetch from "node-fetch"
import { stopAllRunningAgents } from "./utils/handleExcessAgents"
import logger from "@squib/logger"

/**
 * Enforces agent limits based on user plans
 * This should be called periodically by the scheduler to catch any missed webhooks
 * or race conditions
 */
export default async function enforceAgentLimits(_req: Request, res: Response) {
  try {
    logger.info("[enforceAgentLimits] Starting periodic agent limit enforcement check")
    
    // Find all users with concurrentAgentLimit = 0 (free users or expired plans)
    const usersWithNoRunningAllowed = await db.query.usersTable.findMany({
      where: eq(usersTable.concurrentAgentLimit, 0),
    })
    
    logger.info(`[enforceAgentLimits] Found ${usersWithNoRunningAllowed.length} users with concurrentAgentLimit = 0`)
    
    const results = []
    
    for (const user of usersWithNoRunningAllowed) {
      try {
        // Check if this user has any running agents
        const runningAgents = await db.query.agentsTable.findMany({
          where: and(
            eq(agentsTable.userId, user.id),
            eq(agentsTable.status, "running")
          ),
        })
        
        if (runningAgents.length > 0) {
          logger.warn(`[enforceAgentLimits] User ${user.id} (${user.email}) has ${runningAgents.length} running agents but concurrentAgentLimit is 0`)
          
          // Stop all running agents for this user
          const stopResult = await stopAllRunningAgents(
            user.id, 
            `Plan enforcement - ${user.plan === "free" ? "Free plan" : "Expired plan"} does not allow running agents`
          )
          
          results.push({
            userId: user.id,
            email: user.email,
            plan: user.plan,
            stoppedAgents: stopResult.stoppedCount,
            success: true,
            message: `Stopped ${stopResult.stoppedCount} agents`
          })
          
          logger.info(`[enforceAgentLimits] Successfully stopped ${stopResult.stoppedCount} agents for user ${user.id}`)
        }
      } catch (userError) {
        logger.error(`[enforceAgentLimits] Error processing user ${user.id}:`, userError)
        const errorMessage = userError instanceof Error ? userError.message : String(userError)
        results.push({
          userId: user.id,
          email: user.email,
          plan: user.plan,
          error: errorMessage,
          success: false
        })
      }
    }
    
    // Also check for users on paid plans whose agents exceed their concurrent limit
    const paidUsers = await db.query.usersTable.findMany({
      where: and(
        eq(usersTable.plan, "standard"),
        // Standard users have concurrentAgentLimit = 1
      ),
    })
    
    for (const user of paidUsers) {
      try {
        const runningAgents = await db.query.agentsTable.findMany({
          where: and(
            eq(agentsTable.userId, user.id),
            eq(agentsTable.status, "running")
          ),
        })
        
        // If user has more running agents than their limit allows
        if (runningAgents.length > user.concurrentAgentLimit) {
          logger.warn(`[enforceAgentLimits] User ${user.id} has ${runningAgents.length} running agents but limit is ${user.concurrentAgentLimit}`)
          
          // Stop the excess agents (keep the oldest ones running)
          const agentsToStop = runningAgents
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, runningAgents.length - user.concurrentAgentLimit)
          
          for (const agent of agentsToStop) {
            // Stop agent in Sigma engine
            const sigmaUrl = process.env.SIGMA_URL
            const sigmaSecret = process.env.SIGMA_SECRET
            
            if (sigmaUrl && sigmaSecret) {
              try {
                const response = await fetch(`${sigmaUrl}/agents/stop/${agent.id}`, {
                  method: 'POST',
                  headers: {
                    'X-Sigma-Secret': sigmaSecret,
                    'Content-Type': 'application/json'
                  }
                })
                
                if (!response.ok) {
                  logger.error(`[enforceAgentLimits] Failed to stop agent ${agent.id} in Sigma engine`)
                }
              } catch (error) {
                logger.error(`[enforceAgentLimits] Error stopping agent ${agent.id} in Sigma:`, error)
              }
            }
            
            // Update database
            await db
              .update(agentsTable)
              .set({ 
                status: "stopped",
                statusReason: `Exceeded concurrent agent limit (max: ${user.concurrentAgentLimit})`,
                lastActivity: new Date()
              })
              .where(eq(agentsTable.id, agent.id))
          }
          
          results.push({
            userId: user.id,
            email: user.email,
            plan: user.plan,
            stoppedAgents: agentsToStop.length,
            success: true,
            message: `Stopped ${agentsToStop.length} excess agents`
          })
        }
      } catch (userError) {
        logger.error(`[enforceAgentLimits] Error processing paid user ${user.id}:`, userError)
      }
    }
    
    const totalStopped = results.reduce((sum, r) => sum + (r.stoppedAgents || 0), 0)
    
    logger.info(`[enforceAgentLimits] Enforcement check complete. Total agents stopped: ${totalStopped}`)
    
    return res.status(200).json({
      success: true,
      processedUsers: results.length,
      totalAgentsStopped: totalStopped,
      results: results
    })
    
  } catch (error) {
    logger.error("[enforceAgentLimits] Error enforcing agent limits:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to enforce agent limits"
    })
  }
}