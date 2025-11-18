"use server"

import { db, tonePresetsTable, eq, type InferSelectModel } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export type TonePreset = InferSelectModel<typeof tonePresetsTable>

export async function getTonePresets(agentId: string) {
  try {
    // Verify user owns this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "Unauthorized" }
    }

    const ownsAgent = user.agents.some((agent: any) => agent.id === agentId)
    if (!ownsAgent) {
      return { data: null, error: "Agent not found" }
    }

    const presets = await db.query.tonePresetsTable.findMany({
      where: eq(tonePresetsTable.agentId, agentId),
      orderBy: (table, { desc }) => [desc(table.createdAt)],
    })

    return { data: presets, error: null }
  } catch (error) {
    return { data: null, error: "Failed to fetch tone presets" }
  }
}


