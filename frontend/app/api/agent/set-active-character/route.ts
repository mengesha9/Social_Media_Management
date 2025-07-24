import { NextRequest, NextResponse } from "next/server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, eq, agentsTable, charactersTable } from "@squib/db"

export async function POST(request: NextRequest) {
  try {
    const { agentId, characterId } = await request.json()

    if (!agentId || !characterId) {
      return NextResponse.json(
        { success: false, error: "Agent ID and Character ID are required" },
        { status: 400 }
      )
    }

    // Verify user has access to this agent
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 401 }
      )
    }

    const hasAccess = user.agents.some((agent) => agent.id === agentId)
    if (!hasAccess) {
      return NextResponse.json(
        { success: false, error: "Unauthorized access to agent" },
        { status: 403 }
      )
    }

    // Verify the character exists and belongs to the user
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, characterId),
    })

    if (!character || character.userId !== user.id) {
      return NextResponse.json(
        { success: false, error: "Character not found or unauthorized" },
        { status: 404 }
      )
    }

    // Update the agent to use the new character
    await db
      .update(agentsTable)
      .set({ characterId })
      .where(eq(agentsTable.id, agentId))

    return NextResponse.json({
      success: true,
      error: null,
    })
  } catch (error) {
    console.error("Error setting active character:", error)
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
} 