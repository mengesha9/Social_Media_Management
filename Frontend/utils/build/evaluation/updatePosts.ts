"use server"

import { CharacterEvaluation, EvaluationPost } from "@/types/agent"
import fs from "fs/promises"
import path from "path"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { EvaluationData } from "./createCharacter"
import { CHARACTERS_DIR } from "./ensureDirectory"
import { generatePosts } from "./generatePosts"
import { validateCharacter } from "./validateCharacter"

export const updatePosts = async (
  characterId: string,
  evaluation: CharacterEvaluation
): Promise<{
  data: {
    posts: EvaluationPost[]
    updatedCharacter: EvaluationData | null
  }
  error: string | null
}> => {
  const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
  try {
    const characterData = JSON.parse(await fs.readFile(characterPath, "utf-8"))
    const prompt = evaluationPrompt.review(characterData, evaluation)
    const updatedCharacter = await callPrompt<CharacterData>(prompt)
    const validatedCharacter = validateCharacter(updatedCharacter)

    await fs.writeFile(
      characterPath,
      JSON.stringify(validatedCharacter, null, 2)
    )

    const updatedPosts = await generatePosts(characterId)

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
