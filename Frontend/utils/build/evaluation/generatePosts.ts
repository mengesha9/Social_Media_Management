"use server"

import { EvaluationPost } from "@/types/agent"
import fs from "fs/promises"
import path from "path"
import { callPrompt } from "../prompts/callPrompt"
import { evaluationPrompt } from "../prompts/evaluationPrompt"
import { CHARACTERS_DIR } from "./ensureDirectory"
import { validatePost } from "./validatePost"

export const generatePosts = async (
  characterId: string
): Promise<EvaluationPost[]> => {
  const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
  try {
    const characterData = JSON.parse(await fs.readFile(characterPath, "utf-8"))
    const prompt = evaluationPrompt.posts(characterData)
    const posts = await callPrompt<EvaluationPost[]>(prompt)
    return posts.map(validatePost)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${characterId}`)
    }
    throw error
  }
}
