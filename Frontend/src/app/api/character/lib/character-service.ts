/**
 * Core service for managing AI characters using LLM generation
 * Handles character creation, updates, validation, and post generation
 */

import fs from "fs/promises"
import path from "path"
import { CharacterData, FormData, Post, CharacterEvaluation } from "./types"
import { parseJsonSafely } from "./utils/json-cleanup"
import { validateCharacter, validatePost } from "./utils/validation"
import { getCreateCharacterPrompt } from "./prompts/create-prompt"
import { getEvalPrompt } from "./prompts/eval-prompt"
import { getUpdatePrompt } from "./prompts/update-prompt"
import { withRetry } from "./utils/retry"

/**
 * Directory where character JSON files are stored
 */
const CHARACTERS_DIR = path.join(
  process.cwd(),
  "data",
  "characters"
)

async function ensureCharactersDir() {
  try {
    await fs.access(CHARACTERS_DIR)
  } catch {
    await fs.mkdir(CHARACTERS_DIR, { recursive: true })
  }
}

/**
 * Core LLM generation
 */
async function generateFromPrompt<T>(prompt: string): Promise<T> {
  return withRetry(
    async () => {
      const response = await fetch(
        "https://api.together.xyz/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
          },
          body: JSON.stringify({
            model: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-128K",
            messages: [
              {
                role: "system",
                content:
                  "You are a JSON generator that ONLY outputs valid JSON. No explanations, no markdown, no additional text - just the JSON.",
              },
              {
                role: "user",
                content: prompt,
              },
            ],
            temperature: 0.7,
            max_tokens: 4000,
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`)
      }

      const data = await response.json()
      if (!data.choices?.[0]?.message?.content) {
        throw new Error("Invalid or empty API response")
      }

      return parseJsonSafely<T>(data.choices[0].message.content)
    },
    3,
    (error, attempt) => {
      console.error(`Attempt ${attempt} failed:`, error)
      if (attempt < 3) {
        console.log(`Retrying... (attempt ${attempt + 1}/3)`)
      }
    }
  )
}

function getCharacterFilename(name: string): string {
  return `${name.toLowerCase().replace(/\s+/g, "-")}.json`
}

/**
 * Creates a new character from form data
 * 1. Generates character data using LLM
 * 2. Validates the generated data
 * 3. Saves to filesystem
 * @param formData User-submitted form data for character creation
 * @returns Validated character data with generated ID
 */
export async function createCharacter(
  formData: FormData
): Promise<CharacterData> {
  await ensureCharactersDir()

  const prompt = getCreateCharacterPrompt(formData)
  const character = await generateFromPrompt<CharacterData>(prompt)
  const validatedCharacter = validateCharacter(character)

  const filename = getCharacterFilename(validatedCharacter.name)
  const characterPath = path.join(CHARACTERS_DIR, filename)
  const characterId = validatedCharacter.name.toLowerCase().replace(/\s+/g, "-")

  await fs.writeFile(characterPath, JSON.stringify(validatedCharacter, null, 2))
  return { ...validatedCharacter, id: characterId }
}

/**
 * Uses the character's profile to generate posts
 * @param characterId The ID of the character to generate posts for
 * @returns Array of validated post objects
 */
export async function generatePosts(characterId: string): Promise<Post[]> {
  const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
  try {
    const characterData = JSON.parse(await fs.readFile(characterPath, "utf-8"))
    const prompt = getEvalPrompt(characterData)
    const posts = await generateFromPrompt<Post[]>(prompt)
    return posts.map(validatePost)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${characterId}`)
    }
    throw error
  }
}

/**
 * Updates a character based on evaluation feedback
 * Uses feedback on posts to refine the character's personality and style
 * @param characterId The ID of the character to update
 * @param evaluation Feedback data including accepted/rejected posts
 * @returns Updated character data
 */
export async function updateCharacter(
  characterId: string,
  evaluation: CharacterEvaluation
): Promise<CharacterData> {
  const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
  try {
    const character = JSON.parse(await fs.readFile(characterPath, "utf-8"))
    const prompt = getUpdatePrompt(character, evaluation)
    const updatedCharacter = await generateFromPrompt<CharacterData>(prompt)
    const validatedCharacter = validateCharacter(updatedCharacter)

    await fs.writeFile(
      characterPath,
      JSON.stringify(validatedCharacter, null, 2)
    )
    return { ...validatedCharacter, id: characterId }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${characterId}`)
    }
    throw error
  }
}

export async function getCharacter(
  characterId: string
): Promise<CharacterData> {
  const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
  try {
    const character = JSON.parse(await fs.readFile(characterPath, "utf-8"))
    const validatedCharacter = validateCharacter(character)
    return { ...validatedCharacter, id: characterId }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${characterId}`)
    }
    throw error
  }
}
