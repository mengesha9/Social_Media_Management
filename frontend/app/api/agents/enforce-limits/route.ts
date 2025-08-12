import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable, agentsTable, and } from "@squib/db"
import logger from "@squib/logger"

/**
 * Checks and enforces agent limits for the current user
 * Automatically stops agents if user's plan doesn't allow them to run
 */
export async function POST(_request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !authUser) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Get user's current plan and limits
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, authUser.id),
    })

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      )
    }

    logger.info(`[enforce-limits] Checking agent limits for user ${user.id}, plan: ${user.plan}, concurrentAgentLimit: ${user.concurrentAgentLimit}`)

    // Check if user's plan allows running agents
    if (user.concurrentAgentLimit === 0) {
      // User on free plan or expired - should not have any running agents
      const runningAgents = await db.query.agentsTable.findMany({
        where: and(
          eq(agentsTable.userId, user.id),
          eq(agentsTable.status, "running")
        ),
      })

      if (runningAgents.length > 0) {
        logger.warn(`[enforce-limits] User ${user.id} on ${user.plan} plan has ${runningAgents.length} running agents - stopping them`)
        
        const stoppedAgents = []
        
        // Stop all running agents
        for (const agent of runningAgents) {
          try {
            // Call the agent API to stop the agent
            const agentApiUrl = process.env.AGENT_API_URL || "http://localhost:8080"
            
            // Get a new session for the auth token
            const { data: { session } } = await supabase.auth.getSession()
            
            const response = await fetch(`${agentApiUrl}/sigma/stop/${agent.id}`, {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${session?.access_token || ""}`,
                "Content-Type": "application/json",
              },
            })

            if (!response.ok) {
              logger.error(`[enforce-limits] Failed to stop agent ${agent.id} via API: ${response.status}`)
            }

            // Update database regardless of API call result
            await db
              .update(agentsTable)
              .set({
                status: "stopped",
                statusReason: `Stopped - ${user.plan === "free" ? "Free plan" : "Expired plan"} does not allow running agents`,
                lastActivity: new Date(),
              })
              .where(eq(agentsTable.id, agent.id))

            stoppedAgents.push({
              id: agent.id,
              name: agent.name,
            })
            
            logger.info(`[enforce-limits] Stopped agent ${agent.id} (${agent.name}) for user ${user.id}`)
          } catch (error) {
            logger.error(`[enforce-limits] Error stopping agent ${agent.id}:`, error)
          }
        }

        return NextResponse.json({
          enforced: true,
          message: `Your ${user.plan} plan does not allow running agents. ${stoppedAgents.length} agent(s) have been stopped.`,
          stoppedAgents,
          userPlan: user.plan,
          concurrentAgentLimit: user.concurrentAgentLimit,
        })
      }
    } else {
      // Check if user has exceeded their concurrent agent limit
      const runningAgents = await db.query.agentsTable.findMany({
        where: and(
          eq(agentsTable.userId, user.id),
          eq(agentsTable.status, "running")
        ),
      })

      if (runningAgents.length > user.concurrentAgentLimit) {
        logger.warn(`[enforce-limits] User ${user.id} has ${runningAgents.length} running agents but limit is ${user.concurrentAgentLimit}`)
        
        // Stop excess agents (keep the oldest ones running)
        const agentsToStop = runningAgents
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, runningAgents.length - user.concurrentAgentLimit)
        
        const stoppedAgents = []
        
        for (const agent of agentsToStop) {
          try {
            // Call the agent API to stop the agent
            const agentApiUrl = process.env.AGENT_API_URL || "http://localhost:8080"
            
            // Get a new session for the auth token
            const { data: { session } } = await supabase.auth.getSession()
            
            const response = await fetch(`${agentApiUrl}/sigma/stop/${agent.id}`, {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${session?.access_token || ""}`,
                "Content-Type": "application/json",
              },
            })

            if (!response.ok) {
              logger.error(`[enforce-limits] Failed to stop agent ${agent.id} via API: ${response.status}`)
            }

            // Update database
            await db
              .update(agentsTable)
              .set({
                status: "stopped",
                statusReason: `Exceeded concurrent agent limit (max: ${user.concurrentAgentLimit})`,
                lastActivity: new Date(),
              })
              .where(eq(agentsTable.id, agent.id))

            stoppedAgents.push({
              id: agent.id,
              name: agent.name,
            })
          } catch (error) {
            logger.error(`[enforce-limits] Error stopping agent ${agent.id}:`, error)
          }
        }

        if (stoppedAgents.length > 0) {
          return NextResponse.json({
            enforced: true,
            message: `You exceeded your concurrent agent limit of ${user.concurrentAgentLimit}. ${stoppedAgents.length} agent(s) have been stopped.`,
            stoppedAgents,
            userPlan: user.plan,
            concurrentAgentLimit: user.concurrentAgentLimit,
          })
        }
      }
    }

    // No enforcement needed
    return NextResponse.json({
      enforced: false,
      message: "No enforcement needed",
      userPlan: user.plan,
      concurrentAgentLimit: user.concurrentAgentLimit,
    })

  } catch (error) {
    logger.error("[enforce-limits] Error enforcing agent limits:", error)
    return NextResponse.json(
      { error: "Failed to enforce agent limits" },
      { status: 500 }
    )
  }
}