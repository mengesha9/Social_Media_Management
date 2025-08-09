"use server"

import { db, charactersTable, eq, desc, agentsTable, type InferSelectModel } from "@squib/db"
import { getUserInfo } from "../user/getUserInfo"

export interface CharacterEvolution {
  id: string
  name: string
  createdAt: Date
  previousId: string | null
  feedbackApplied: string[]
  isCurrent: boolean
}

export async function getCharacterEvolution(agentId: string): Promise<{
  data: CharacterEvolution[] | null
  error: string | null
}> {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })

    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    // Verify user owns this agent
    const userAgent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!userAgent) {
      return { data: null, error: "Agent not found" }
    }

    // Get all characters for this agent, ordered by creation date (newest first)
    const characters = await db.query.charactersTable.findMany({
      where: eq(charactersTable.agentId, agentId),
      orderBy: desc(charactersTable.createdAt),
    })

    if (!characters || characters.length === 0) {
      return { data: [], error: null }
    }

    // Find the current character (the one the agent is using)
    const currentCharacterId = userAgent.characterId

    // Transform to the expected format
    const evolutionData: CharacterEvolution[] = characters.map((character: InferSelectModel<typeof charactersTable>) => ({
      id: character.id,
      name: character.name,
      createdAt: character.createdAt,
      previousId: character.previousId,
      feedbackApplied: character.feedbackApplied,
      isCurrent: character.id === currentCharacterId,
    }))

    return { data: evolutionData, error: null }
  } catch (error) {
    console.error("Error fetching character evolution:", error)
    return { data: null, error: "Failed to fetch character evolution" }
  }
} 