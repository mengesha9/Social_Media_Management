import "server-only"

export interface CharacterEvolution {
  id: string
  name: string
  createdAt: Date
  previousName?: string
  feedbackApplied: string[]
  isCurrent: boolean
}

export async function getCharacterEvolution(agentId: string): Promise<{
  data: CharacterEvolution[] | null
  error: string | null
}> {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_APP_URL}/api/character/evolution?agentId=${agentId}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      }
    )

    if (!response.ok) {
      const errorData = await response.json()
      return {
        data: null,
        error: errorData.error || `HTTP error! status: ${response.status}`,
      }
    }

    const result = await response.json()
    
    // Transform the dates from strings to Date objects
    const transformedData = result.data?.map((character: any) => ({
      ...character,
      createdAt: new Date(character.createdAt),
    })) || []

    return {
      data: transformedData,
      error: result.error,
    }
  } catch (error) {
    console.error("Error fetching character evolution:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
} 