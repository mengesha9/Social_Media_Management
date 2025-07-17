"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { agentsTable, db } from "@squib/db"

export default async function createNewAgent(client: "twitter" | "linkedin") {
  try {
    const { data: user, error } = await getUserInfo()
    if (!user || error) {
      throw new Error("User not found")
    }
    const [agentId] = await db
      .insert(agentsTable)
      .values({
        name: `New ${client} Agent`,
        status: "stopped",
        isDraft: true,
        userId: user.id,
        client,
      })
      .returning({ id: agentsTable.id })

    if (!agentId) {
      throw new Error("Failed to create agent")
    }

    return {
      data: {
        id: agentId.id,
      },
      error: null,
    }
  } catch (error) {
    return {
      data: null,
      error: error as Error,
    }
  }
}
