"use server"

import { GO_RESTART_AGENT_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { agentsTable, db, eq, InferSelectModel, charactersTable } from "@squib/db"

export async function setCharacterAsActive(characterId: string, agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true, withCharacters: true })
    if (error || !user) {
      console.error("User not found")
      return { data: null, error: "User not found" }
    }
    const foundCharacter = user.characters.find((char: InferSelectModel<typeof charactersTable>) => char.id === characterId)
    if (!foundCharacter) {
      console.error("Character not found")
      return { data: null, error: "Character not found" }
    }
    const foundAgent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!foundAgent) {
      console.error("Agent not found")
      return { data: null, error: "Agent not found" }
    }
    if (foundCharacter.agentId !== foundAgent.id) {
      console.error("Character is not part of the agent")
      return { data: null, error: "Character is not part of the agent" }
    }
    await db
      .update(agentsTable)
      .set({ characterId: foundCharacter.id })
      .where(eq(agentsTable.id, foundAgent.id))
    const response = await fetchWithAuthServer(GO_RESTART_AGENT_URL(foundAgent.id), {
      method: "POST",
    })
    if (!response.ok) {
      const statusText = await response.text()
      console.error("Error restarting agent", statusText)
      return { data: foundCharacter, error: "RESTART_AGENT" }
    }
    return { data: foundCharacter, error: null }
  } catch (error) {
    console.error("Error setting character as active", error)
    return { data: null, error: "Error setting character as active" }
  }
}
