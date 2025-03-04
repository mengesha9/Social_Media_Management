/**
 * API endpoint for evaluating character behavior by generating sample posts.
 * This route accepts a character ID and returns an array of generated posts
 * that demonstrate how the character would behave in different scenarios.
 */

// import { NextResponse } from "next/server"
// import { generatePosts } from "../lib/character-service"

// /**
//  *
//  * @param: { characterId: string }
//  * @returns: { posts: Post[] } or error with 400/500 status
//  */
// export async function POST(request: Request) {
//   try {
//     const { characterId } = await request.json()
//     if (!characterId) {
//       return NextResponse.json(
//         { error: "Character ID is required" },
//         { status: 400 }
//       )
//     }

//     const posts = await generatePosts(characterId)
//     return NextResponse.json(posts)
//   } catch (error) {
//     console.error("Error in post generation:", error)
//     return NextResponse.json(
//       { error: error instanceof Error ? error.message : "Unknown error" },
//       { status: 500 }
//     )
//   }
// }

import { NextResponse } from "next/server"
import { evaluationFunctions } from "@/hooks/agents/fetches/evaluation"

export async function POST(request: Request) {
  try {
    const { characterId } = await request.json()

    if (!characterId) {
      return NextResponse.json(
        { error: "Character ID is required" },
        { status: 400 }
      )
    }

    const posts = await evaluationFunctions.generate(characterId)
    return NextResponse.json(posts)
  } catch (error) {
    console.error("Error in post generation:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}
