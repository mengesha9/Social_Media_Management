import { db, eq, agentsTable, usersTable } from "@squib/db"
import fetch from "node-fetch"
import logger from "@squib/logger"

/**
 * Calls the Sigma engine to stop an agent
 */
async function stopAgentInSigmaEngine(agentId: string): Promise<boolean> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET
  
  if (!sigmaUrl || !sigmaSecret) {
    logger.error("[stopAgentInSigmaEngine] Missing SIGMA_URL or SIGMA_SECRET env vars")
    return false
  }
  
  try {
    const response = await fetch(`${sigmaUrl}/agents/stop/${agentId}`, {
      method: 'POST',
      headers: {
        'X-Sigma-Secret': sigmaSecret,
        'Content-Type': 'application/json'
      }
    })
    
    if (!response.ok) {
      logger.error(`[stopAgentInSigmaEngine] Failed to stop agent ${agentId}: ${response.status} ${response.statusText}`)
      return false
    }
    
    return true
  } catch (error) {
    logger.error(`[stopAgentInSigmaEngine] Error stopping agent ${agentId}:`, error)
    return false
  }
}

/**
 * Handles excess agents when a user's plan is downgraded
 * Stops agents that exceed the new agent limit
 */
export async function handleExcessAgents(userId: string, newAgentLimit: number) {
  try {
    // Get all user's agents ordered by creation date (keep oldest ones)
    const userAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      orderBy: (agents, { asc }) => [asc(agents.createdAt)],
    })

    // If user has more agents than allowed, stop the excess ones
    if (userAgents.length > newAgentLimit) {
      const agentsToStop = userAgents.slice(newAgentLimit)
      
      // Stop each excess agent
      for (const agent of agentsToStop) {
        if (agent.status === "running" || agent.status === "starting") {
          // First, stop the agent in Sigma engine
          await stopAgentInSigmaEngine(agent.id)
          
          // Always update database status, even if Sigma engine call failed
          // This ensures the agent can't be started again
          await db
            .update(agentsTable)
            .set({ 
              status: "stopped",
              // Add a note about why it was stopped
              statusReason: "Stopped due to plan downgrade"
            })
            .where(eq(agentsTable.id, agent.id))
          
          // Agent stopped (logged in stopAgentInSigmaEngine if needed)
        }
      }
      
      return {
        stoppedCount: agentsToStop.length,
        stoppedAgents: agentsToStop.map(a => ({ id: a.id, name: a.name }))
      }
    }
    
    return {
      stoppedCount: 0,
      stoppedAgents: []
    }
  } catch (error) {
    logger.error("[handleExcessAgents] Error handling excess agents:", error)
    throw error
  }
}

/**
 * Stops ALL running agents for a user when their concurrentAgentLimit is 0
 * This is used when a user's plan expires or is downgraded to free
 */
export async function stopAllRunningAgents(userId: string, reason: string = "Plan does not allow running agents") {
  try {
    logger.info(`[stopAllRunningAgents] Stopping all running agents for user ${userId}. Reason: ${reason}`)
    
    // Get all user's running agents
    const runningAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
    })
    
    // Filter to only agents that are actually running or starting
    // Exclude agents that are already stopped or in the process of stopping
    const agentsToStop = runningAgents.filter(agent => 
      agent.status === "running" || agent.status === "starting"
    )
    
    logger.info(`[stopAllRunningAgents] Found ${agentsToStop.length} running agents to stop for user ${userId}`)
    
    if (agentsToStop.length === 0) {
      return {
        stoppedCount: 0,
        stoppedAgents: []
      }
    }
    
    const stoppedAgents = []
    
    // Stop each running agent
    for (const agent of agentsToStop) {
      // Check current status again to prevent race conditions
      const currentAgent = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agent.id),
      })
      
      // Skip if agent was already stopped by another process
      if (!currentAgent || (currentAgent.status !== "running" && currentAgent.status !== "starting")) {
        logger.info(`[stopAllRunningAgents] Agent ${agent.id} already stopped, skipping`)
        continue
      }
      
      logger.info(`[stopAllRunningAgents] Stopping agent ${agent.id} (${agent.name})`)
      
      // Immediately mark as stopped to prevent race conditions
      // We use statusReason to indicate it's being stopped
      await db
        .update(agentsTable)
        .set({ 
          status: "stopped",
          statusReason: `[In Progress] ${reason}`,
          lastActivity: new Date()
        })
        .where(eq(agentsTable.id, agent.id))
      
      // Then stop the agent in Sigma engine
      const stoppedInEngine = await stopAgentInSigmaEngine(agent.id)
      
      if (!stoppedInEngine) {
        logger.warn(`[stopAllRunningAgents] Failed to stop agent ${agent.id} in Sigma engine, but agent is marked as stopped`)
      }
      
      // Update the status reason to indicate completion
      await db
        .update(agentsTable)
        .set({ 
          statusReason: reason,
          lastActivity: new Date()
        })
        .where(eq(agentsTable.id, agent.id))
      
      stoppedAgents.push({ id: agent.id, name: agent.name })
      logger.info(`[stopAllRunningAgents] Agent ${agent.id} marked as stopped in database`)
    }
    
    logger.info(`[stopAllRunningAgents] Successfully stopped ${stoppedAgents.length} agents for user ${userId}`)
    
    return {
      stoppedCount: stoppedAgents.length,
      stoppedAgents: stoppedAgents
    }
  } catch (error) {
    logger.error(`[stopAllRunningAgents] Error stopping all agents for user ${userId}:`, error)
    throw error
  }
}

/**
 * Gets the count of active agents for a user
 */
export async function getActiveAgentCount(userId: string): Promise<number> {
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, userId),
  })
  
  return agents.length
}

/**
 * Checks if a user can create more agents based on their plan limit
 */
export async function canCreateAgent(userId: string): Promise<{ canCreate: boolean; currentCount: number; limit: number; message?: string }> {
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
  })
  
  if (!user) {
    return {
      canCreate: false,
      currentCount: 0,
      limit: 0,
      message: "User not found"
    }
  }
  
  const currentCount = await getActiveAgentCount(userId)
  
  const canCreate = currentCount < user.agentLimit
  
  return {
    canCreate,
    currentCount,
    limit: user.agentLimit,
    message: canCreate 
      ? undefined 
      : `You've reached your agent limit of ${user.agentLimit}. ${user.plan === 'standard' ? 'Upgrade to Pro for up to 10 agents.' : 'Contact support for additional agents.'}`
  }
}