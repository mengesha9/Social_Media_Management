"use server"

import { db, agentsTable, eq, InferSelectModel } from "@squib/db"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { revalidatePath } from "next/cache"

export async function setActiveCharacter(agentId: string, characterId: string): Promise<{
  success: boolean
  error?: string
}> {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })

    if (userError || !user) {
      return { success: false, error: "User not found" }
    }

    // Verify user owns this agent
    const userAgent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!userAgent) {
      return { success: false, error: "Agent not found" }
    }

    // Update the agent to use the new character
    await db
      .update(agentsTable)
      .set({ characterId })
      .where(eq(agentsTable.id, agentId))

    // Revalidate the overview page to show updated data
    revalidatePath("/dashboard/overview")

    return { success: true }
  } catch (error) {
    console.error("Error setting active character:", error)
    return { success: false, error: "Failed to set active character" }
  }
} 