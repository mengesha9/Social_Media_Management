"use server"

import { CharacterEvaluation, EvaluationPost } from "@/types/agent"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { EvaluationData } from "./createCharacter"
import { generatePosts } from "./generatePosts"
import { validateCharacter } from "./validateCharacter"

export const updatePosts = async (
  evaluationData: EvaluationData,
  evaluation: CharacterEvaluation
): Promise<{
  data: {
    posts: EvaluationPost[]
    updatedCharacter: EvaluationData | null
  }
  error: string | null
}> => {
  try {
    const prompt = evaluationPrompt.review(evaluationData, evaluation)
    const updatedCharacter = await callPrompt<EvaluationData>(prompt)
    const validatedCharacter = validateCharacter(updatedCharacter)

    const updatedPosts = await generatePosts(evaluationData)

    return {
      data: {
        posts: updatedPosts,
        updatedCharacter: validatedCharacter,
      },
      error: null,
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        data: {
          posts: [],
          updatedCharacter: null,
        },
        error:
          error instanceof Error ? error.message : "Failed to update posts",
      }
    }
    return {
      data: {
        posts: [],
        updatedCharacter: null,
      },
      error: "Failed to update posts",
    }
  }
}
