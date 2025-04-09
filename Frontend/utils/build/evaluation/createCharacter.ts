"use server"

import { evaluationSchema } from "@/schemas/build/build-schemas"
import fs from "fs/promises"
import path from "path"
import { z } from "zod"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { CHARACTERS_DIR, ensureDirectory } from "./ensureDirectory"
import { getCharacter } from "./getCharacter"
import { validateCharacter } from "./validateCharacter"

export type EvaluationData = z.infer<typeof evaluationSchema>

export const createCharacter = async (
  formData: EvaluationData
): Promise<{
  error: string | null
  character?: EvaluationData
  id?: string
}> => {
  await ensureDirectory()
  try {
    const prompt = evaluationPrompt.character(formData)
    const character = await callPrompt<EvaluationData>(prompt)
    const validatedCharacter = validateCharacter(character)

    const filename = getCharacter(validatedCharacter.name, "file")
    const characterPath = path.join(CHARACTERS_DIR, filename)
    const characterId = getCharacter(validatedCharacter.name, "id")

    await fs.writeFile(
      characterPath,
      JSON.stringify(validatedCharacter, null, 2)
    )

    return {
      character: { ...validatedCharacter, id: characterId },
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
