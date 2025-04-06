import { db } from "@/db"
import { charactersTable } from "@/db/schema"
import { AgentSchema, CharacterSchema } from "@/features/build-v2/types"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { eq } from "drizzle-orm"

export async function getModifyData(agentId: string): Promise<{
  success: boolean
  error?: string
  data?: {
    character: CharacterSchema
    agent: AgentSchema
  }
}> {
  if (!agentId) {
    return {
      success: false,
      error: "Agent ID is required",
    }
  }

  try {
    const userResponse = await getUserInfo()

    const { data: user, error } = userResponse

    if (error) {
      throw new Error(error)
    }

    const agent = user?.agents.find((agent) => agent.id === agentId)

    if (!agent) {
      throw new Error("Agent not found")
    }

    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, agent.characterId as string),
    })

    if (!character) {
      throw new Error("Character not found")
    }

    return {
      success: true,
      data: {
        character: character,
        agent: agent as AgentSchema,
      },
    }
  } catch (error) {
    console.error(error)

    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get modify data",
    }
  }
}
