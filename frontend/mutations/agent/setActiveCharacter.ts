"use client"

import { db, eq, agentsTable } from "@squib/db"

export async function setActiveCharacter(agentId: string, characterId: string): Promise<{
  data: boolean | null
  error: string | null
}> {
  try {
    const response = await fetch("/api/agent/set-active-character", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        characterId,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json()
      return {
        data: null,
        error: errorData.error || `HTTP error! status: ${response.status}`,
      }
    }

    const result = await response.json()
    return {
      data: result.success,
      error: result.error,
    }
  } catch (error) {
    console.error("Error setting active character:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
} 