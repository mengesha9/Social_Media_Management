"use server"

import { credentialsTable, db, eq, agentsTable, agentUserLogsTable, usersTable } from "@squib/db"
import { createClient } from "@/lib/supabase/server"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { AGENT_API_STOP_URL } from "@/constants/api"

export async function removeAllPlatforms() {
  try {
    // Get authenticated user
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()
    
    if (authError || !authData.user) {
      console.error("Error getting auth user", authError)
      return { error: "Not authenticated" }
    }

    // Get user with agents
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, authData.user.id),
      with: {
        agents: true
      }
    })

    if (!user) {
      return { error: "User not found" }
    }

    // Use transaction to ensure atomicity
    await db.transaction(async (tx) => {
      // Find all agents that have credentials
      const agentsWithCredentials = user.agents.filter(agent => agent.credentialsId !== null)
      
      // Stop all running agents and update their status
      for (const agent of agentsWithCredentials) {
        if (agent.status === "running") {
          const res = await fetchWithAuthServer(AGENT_API_STOP_URL(agent.id), {
            method: "POST",
          })

          if (res.status !== 200) {
            console.error(`[removeAllPlatforms] Failed to stop agent ${agent.id}:`, res.statusText)
            continue
          }
          console.log(`[removeAllPlatforms] Stopped agent ${agent.id}`)

          await tx.update(agentsTable)
            .set({ 
              status: "stopped",
              statusReason: "All credentials removed - agent stopped automatically"
            })
            .where(eq(agentsTable.id, agent.id))
          
          // Log the change
          await tx.insert(agentUserLogsTable).values({
            agentId: agent.id,
            level: "warn",
            data: {
              message: "Agent stopped due to removal of all platform credentials",
              code: 999, // General error code
              hasAction: false,
              data: {
                type: "auto_stop",
                reason: "all_credentials_removed",
                timestamp: new Date().toISOString()
              }
            }
          })
        }
      }
      
      // Delete all credentials for the user (agents' credentialsId will be set to NULL)
      await tx.delete(credentialsTable).where(eq(credentialsTable.userId, user.id))
    })
    
    return { error: null }
  } catch (error) {
    console.error("Error removing all platforms", error)
    return { error: "Failed to remove all platforms" }
  }
}
