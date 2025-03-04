/**
 * POST /api/character/create
 * Creates a new character from form data
 */

// import { NextResponse } from "next/server"
// import { createCharacter } from "../lib/character-service"
// import { FormData } from "../lib/types"

// /**
//  * Returns: { characterId: string, character: CharacterData }
//  * Error: { error: string } with 500 status
//  */
// export async function POST(request: Request) {
//   try {
//     const formData = (await request.json()) as FormData
//     const character = await createCharacter(formData)
//     const characterId = character.name.toLowerCase().replace(/\s+/g, "-")

//     return NextResponse.json({ characterId, character })
//   } catch (error) {
//     console.error("Error in character creation:", error)
//     return NextResponse.json(
//       { error: error instanceof Error ? error.message : "Unknown error" },
//       { status: 500 }
//     )
//   }
// }

import { NextResponse } from "next/server"
import { EvaluationData } from "@/hooks/agents/types"
import { evaluationFunctions } from "@/hooks/agents/fetches/evaluation"

export async function POST(request: Request) {
  try {
    const formData = (await request.json()) as EvaluationData
    const generatedCharacter = await evaluationFunctions.create(formData)

    throw new Error("Test error")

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
