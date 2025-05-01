"use server"

import { EvaluationData } from "@/context/build/agent-build-provider"
import { EvaluationPost } from "@/types/agent"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { validatePost } from "./validatePost"

export const generatePosts = async (
  evaluationData: EvaluationData
): Promise<{
  error: string | null
  posts: EvaluationPost[]
}> => {
  try {
    const prompt = evaluationPrompt.posts(evaluationData)
    const posts = await callPrompt<EvaluationPost[]>(prompt)
    return {
      posts: posts.map(validatePost),
      error: null,
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
      posts: [],
    }
  }
}
