import { NextRequest, NextResponse } from "next/server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, charactersTable, isNotNull } from "@squib/db"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")

    if (!agentId) {
      return NextResponse.json(
        { data: null, error: "Agent ID is required" },
        { status: 400 }
      )
    }

    // Verify user has access to this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return NextResponse.json(
        { data: null, error: "User not found" },
        { status: 401 }
      )
    }

    const hasAccess = user.agents.some((agent) => agent.id === agentId)
    if (!hasAccess) {
      return NextResponse.json(
        { data: null, error: "Unauthorized access to agent" },
        { status: 403 }
      )
    }

    // Get the current character for this agent
    const currentAgent = user.agents.find((agent) => agent.id === agentId)
    if (!currentAgent?.characterId) {
      return NextResponse.json(
        { data: [], error: null },
        { status: 200 }
      )
    }

    // Build the evolution chain by following previousId links
    const evolutionChain = []
    let currentCharacterId = currentAgent.characterId

    // Start from current character and work backwards
    while (currentCharacterId) {
      const character = await db.query.charactersTable.findFirst({
        where: eq(charactersTable.id, currentCharacterId),
      })

      if (!character) break

      evolutionChain.unshift({
        id: character.id,
        name: character.name,
        createdAt: character.createdAt,
        feedbackApplied: character.feedbackApplied || [],
        isCurrent: character.id === currentAgent.characterId,
        previousId: character.previousId,
      })

      currentCharacterId = character.previousId
    }

    // Add previousName for each character (except the first one)
    const evolutionWithPreviousNames = evolutionChain.map((character, index) => {
      const previousCharacter = index > 0 ? evolutionChain[index - 1] : null
      return {
        ...character,
        previousName: previousCharacter?.name,
      }
    })

    return NextResponse.json({
      data: evolutionWithPreviousNames,
      error: null,
    })
  } catch (error) {
    console.error("Error fetching character evolution:", error)
    return NextResponse.json(
      { data: null, error: "Internal server error" },
      { status: 500 }
    )
  }
} 