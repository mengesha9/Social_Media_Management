"use server"

import { EvaluationData } from "@/context/build/agent-build-provider"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { validateCharacter } from "./validateCharacter"

export const createCharacter = async (
  formData: EvaluationData
): Promise<{
  error: string | null
  character?: EvaluationData
  id?: string
}> => {
  try {
    const prompt = evaluationPrompt.character(formData)
    const character = await callPrompt<EvaluationData>(prompt)
    const validatedCharacter = validateCharacter(character)

    return {
      character: validatedCharacter,
      error: null,
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }

    return { error: "Failed to create character" }
  }
}
