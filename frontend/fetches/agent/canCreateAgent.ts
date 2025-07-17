"use server"

import { db, eq, agentsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"

export async function canCreateAgent() {
  const { data: user, error } = await getUserInfo()
  
  if (error || !user) {
    return {
      canCreate: false,
      currentCount: 0,
      limit: 0,
      message: "User not found",
      error: error || "User not found"
    }
  }
  
  // Get current agent count
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, user.id),
  })
  
  const currentCount = agents.length
  const canCreate = currentCount < user.agentLimit
  
  let message = ""
  if (!canCreate) {
    if (user.plan === "free") {
      message = "You've reached the free plan limit. Upgrade to create more agents."
    } else if (user.plan === "standard") {
      message = "You've reached your agent limit. Upgrade to Pro for up to 10 agents."
    } else if (user.plan === "pro") {
      message = "You've reached your Pro plan limit of 10 agents. Contact support for additional agents."
    } else {
      message = `You've reached your agent limit of ${user.agentLimit}.`
    }
  }
  
  return {
    canCreate,
    currentCount,
    limit: user.agentLimit,
    plan: user.plan,
    message,
    error: null
  }
}

export async function getAgentLimitInfo() {
  const { data: user, error } = await getUserInfo()
  
  if (error || !user) {
    return {
      currentCount: 0,
      limit: 0,
      plan: "free",
      error: error || "User not found"
    }
  }
  
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, user.id),
    columns: { id: true }
  })
  
  return {
    currentCount: agents.length,
    limit: user.agentLimit,
    plan: user.plan,
    error: null
  }
}