"use server"

import { EvaluationPost } from "@/types/agent"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { EvaluationData } from "./createCharacter"
import { validatePost } from "./validatePost"

export const generatePosts = async (
  evaluationData: EvaluationData
): Promise<EvaluationPost[]> => {
  try {
    const prompt = evaluationPrompt.posts(evaluationData)
    const posts = await callPrompt<EvaluationPost[]>(prompt)
    return posts.map(validatePost)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${evaluationData.id}`)
    }
    throw error
  }
}
