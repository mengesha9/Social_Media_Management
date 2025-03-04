/**
 * POST /api/character/update
 * Updates character based on evaluation feedback
 */

import { NextResponse } from "next/server"
import { evaluationFunctions } from "@/hooks/agents/fetches/evaluation"
import { CharacterEvaluation } from "@/hooks/agents/types"

export async function POST(request: Request) {
  try {
    const { characterId, feedback } = await request.json()
    if (!characterId) {
      return NextResponse.json(
        { error: "Character ID is required" },
        { status: 400 }
      )
    }

    const evaluation: CharacterEvaluation = {
      acceptedPosts: feedback.acceptedPosts || [],
      rejectedPosts: feedback.rejectedPosts || [],
      improvements: feedback.improvements || [],
    }

    const updatedCharacter = await evaluationFunctions.update(
      characterId,
      evaluation
    )
    return NextResponse.json(updatedCharacter)
  } catch (error) {
    console.error("Error in character update:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
