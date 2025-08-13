"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, agentsTable } from "@squib/db"

export async function checkAgentStartEligibility(agentId?: string) {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return { eligible: false, error: "User not found" }
  }

  // Free users can't run any agents
  if (user.plan === "free") {
    // Check if this user should skip trial and go directly to paid
    const skipTrial = !user.trialAvailability || user.hasUsedTrial
    return {
      eligible: false,
      error: skipTrial 
        ? "Please subscribe to start your agent" 
        : "Please start your free trial or subscribe to start your agent",
      needsCheckout: true,
      skipTrial: skipTrial,
    }
  }

  // Check if user has a paid plan or active trial
  if (user.plan === "standard" || user.plan === "pro" || user.plan === "trial") {
    // If on trial, check if trial is still active
    if (user.plan === "trial" && user.trialEndsAt) {
      const now = new Date()
      const trialEnd = new Date(user.trialEndsAt)

      if (now > trialEnd) {
        // Trial has expired, they can't use trial again
        return {
          eligible: false,
          error: "Your trial has expired. Please subscribe to continue.",
          needsCheckout: true,
          skipTrial: true,
        }
      }
    }

    // Check concurrent agent limits
    if (agentId) {
      // Get all user's agents and their status
      const agents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, user.id),
      })

      // Count running agents (excluding the current agent if it's already running)
      const runningAgents = agents.filter(agent => 
        agent.id !== agentId && agent.status === "running"
      )

      if (runningAgents.length >= user.concurrentAgentLimit) {
        // Check if user is Pro or Pro trial (Pro trial has agentLimit of 10)
        const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)
        
        if (isProOrProTrial) {
          // Pro and Pro trial users can purchase additional agent slots
          return {
            eligible: false,
            error: "You've reached your concurrent agent limit. Purchase additional agent slots to run more agents simultaneously.",
            needsCheckout: true,
            checkoutType: "additional-agent",
            runningAgents: runningAgents.length,
            limit: user.concurrentAgentLimit,
          }
        } else if (user.plan === "standard" || (user.plan === "trial" && user.agentLimit === 3)) {
          // Standard and Standard trial users need to upgrade to Pro
          return {
            eligible: false,
            error: "Upgrade to Pro to run multiple agents simultaneously",
            needsCheckout: false,
            needsUpgrade: true,
            runningAgents: runningAgents.length,
            limit: user.concurrentAgentLimit,
          }
        }
      }
    }

    return { eligible: true, error: null }
  }

  // Default fallback
  return {
    eligible: false,
    error: "Please subscribe to start your agent",
    needsCheckout: true,
  }
}
