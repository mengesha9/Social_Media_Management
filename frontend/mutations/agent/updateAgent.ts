"use server"

import {
  charactersTable,
  db,
  agentsTable,
  eq,
  InferSelectModel,
} from "@squib/db"

type Character = InferSelectModel<typeof charactersTable>

interface UpdateAgentWithCharacterParams {
  agentId: string
  characterData: Character
}

export async function updateAgentWithCharacter({
  agentId,
  characterData,
}: UpdateAgentWithCharacterParams): Promise<{
  success: boolean
  error?: string
}> {
  try {
    // Map character data to agent fields
    const agentUpdateData = {
      name: characterData.name,
      username: characterData.name.toLowerCase(),
      system: characterData.system,
      bio: characterData.bio,
      messageExamples: characterData.messageExamples,
      postExamples: characterData.postExamples,
      topics: characterData.topics,
      adjectives: characterData.adjectives,
      knowledge: characterData.knowledge.map((item) => ({
        path: item,
        shared: false,
      })),
      style: characterData.style,
      updatedAt: Date.now(),
    }

    // Update the agent with character data
    await db
      .update(agentsTable)
      .set(agentUpdateData)
      .where(eq(agentsTable.id, agentId))

    return { success: true }
  } catch (error) {
    console.error("Failed to update agent with character data:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
