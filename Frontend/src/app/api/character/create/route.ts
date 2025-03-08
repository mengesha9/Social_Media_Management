/**
 * POST /api/character/create
 * Creates a new character from form data
 */

import { NextResponse } from "next/server"
import { EvaluationData } from "@/hooks/agents/types"
import { evaluationFunctions } from "@/hooks/agents/fetches/evaluation"

export async function POST(request: Request) {
  try {
    const formData = (await request.json()) as EvaluationData
    const generatedCharacter = await evaluationFunctions.create(formData)

    return NextResponse.json({
      character: generatedCharacter,
      characterId: generatedCharacter.id,
    })
  } catch (error) {
    console.error("Error in character creation:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
