import { db, eq, agentsTable, usersTable } from "@squib/db"
import fetch from "node-fetch"

/**
 * Calls the Sigma engine to stop an agent
 */
async function stopAgentInSigmaEngine(agentId: string): Promise<boolean> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET
  
  if (!sigmaUrl || !sigmaSecret) {
    console.error("[stopAgentInSigmaEngine] Missing SIGMA_URL or SIGMA_SECRET env vars")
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
      console.error(`[stopAgentInSigmaEngine] Failed to stop agent ${agentId}: ${response.status} ${response.statusText}`)
      return false
    }
    
    console.log(`[stopAgentInSigmaEngine] Successfully stopped agent ${agentId} in Sigma engine`)
    return true
  } catch (error) {
    console.error(`[stopAgentInSigmaEngine] Error stopping agent ${agentId}:`, error)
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

    console.log(`[handleExcessAgents] User ${userId} has ${userAgents.length} agents, new limit is ${newAgentLimit}`)

    // If user has more agents than allowed, stop the excess ones
    if (userAgents.length > newAgentLimit) {
      const agentsToStop = userAgents.slice(newAgentLimit)
      
      console.log(`[handleExcessAgents] Stopping ${agentsToStop.length} excess agents for user ${userId}`)
      
      // Stop each excess agent
      for (const agent of agentsToStop) {
        if (agent.status === "running" || agent.status === "starting") {
          // First, stop the agent in Sigma engine
          const stoppedInEngine = await stopAgentInSigmaEngine(agent.id)
          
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
          
          if (stoppedInEngine) {
            console.log(`[handleExcessAgents] Successfully stopped agent ${agent.id} (${agent.name}) in both Sigma engine and database`)
          } else {
            console.log(`[handleExcessAgents] Stopped agent ${agent.id} (${agent.name}) in database only - Sigma engine stop failed`)
          }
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
    console.error("[handleExcessAgents] Error handling excess agents:", error)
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