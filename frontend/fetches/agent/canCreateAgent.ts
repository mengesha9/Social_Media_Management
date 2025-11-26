"use server"

import { db, eq, agentsTable } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  calculateTotalAgentCreationBalance,
  calculateTotalAgentCreationLimit,
} from "@/lib/flowglad-helpers"

export async function canCreateAgent() {
  const { data: user, error } = await getUserInfo()
  const { totalAgentCreationCredits: totalAgentCreationLimit } =
    await calculateTotalAgentCreationLimit()
  // Note: Agent creation balance from Flowglad is not accurate if there are deletions
  // use user table for user's agents count for now
  // const totalAgentCreationBalance = await calculateTotalAgentCreationBalance()

  if (error || !user) {
    return {
      canCreate: false,
      currentCount: 0,
      limit: 0,
      message: "User not found",
      error: error || "User not found",
    }
  }

  // Get current agent count
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, user.id),
  })

  let currentCount: number
  let canCreate: boolean
  if (process.env.USE_FLOWGLAD === "true") {
    currentCount = agents.length
    canCreate = currentCount < totalAgentCreationLimit
  } else {
    currentCount = agents.length
    canCreate = currentCount < user.agentLimit
  }

  let message = ""
  if (!canCreate) {
    if (process.env.USE_FLOWGLAD === "true") {
      message = "Upgrade to create more digital twins."
    } else {
      if (user.plan === "free") {
        message = "Upgrade plans to create more digital twins."
      } else if (user.plan === "standard") {
        message = "You've reached your agent limit. Upgrade to Pro for up to 10 agents."
      } else if (user.plan === "pro") {
        message =
          "You've reached your Pro plan limit of 10 agents. Contact support for additional agents."
      } else {
        message = `You've reached your agent limit of ${user.agentLimit}.`
      }
    }
  }

  return {
    canCreate,
    currentCount,
    limit: process.env.USE_FLOWGLAD === "true" ? totalAgentCreationLimit : user.agentLimit,
    plan:
      process.env.USE_FLOWGLAD === "true"
        ? totalAgentCreationLimit > 0
          ? "paid"
          : "free"
        : user.plan,
    message,
    error: null,
  }
}
