/**
 * POST /api/character/validate
 * Validates character data and generates test posts
 */

import { NextResponse } from "next/server"
import fs from "fs/promises"
import path from "path"
import { generatePosts } from "../lib/character-service"

/**
 * Uses Together.ai Mixtral model for validation
 * Returns validation results and generated test posts
 */
interface CharacterData {
  background: Record<string, string | number | boolean | string[]>
  profile: Record<string, string | number | boolean | string[]>
  voice: {
    traits: string[]
    constraints: Record<string, string | number | boolean | string[]>
  }
  advance: Record<string, string | number | boolean | string[]>
}

interface Feedback {
  post: {
    content: string
    tone: string
    purpose: string
    styleTechniques: string[]
  }
  metadata: string[]
  feedback: string
}

interface ValidationResponse {
  needsUpdate: boolean
  missingFeedback: string[]
  character: CharacterData
}

async function callTogetherAI(prompt: string, systemPrompt: string) {
  const requestBody = {
    model: "mistralai/Mixtral-8x7B-Instruct-v0.1",
    messages: [
      {
        role: "system",
        content: systemPrompt,
      },
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.1,
    max_tokens: 4000,
  }

  console.log("=== Together.ai API Request Details ===")
  console.log("URL: https://api.together.xyz/v1/chat/completions")
  console.log("Method: POST")
  console.log("Headers:", {
    "Content-Type": "application/json",
    Authorization: "Bearer [REDACTED]",
  })
  console.log("Request Body:", JSON.stringify(requestBody, null, 2))
  console.log("=====================================")

  const response = await fetch("https://api.together.xyz/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
    },
    body: JSON.stringify(requestBody),
  })

  if (!response.ok) {
    throw new Error(`Together AI API error: ${response.statusText}`)
  }

  const data = await response.json()
  return data.choices[0].message.content
}

function cleanupValidationResponse(response: string): ValidationResponse {
  try {
    let cleaned = response.trim()

    try {
      const parsed = JSON.parse(cleaned)
      if (isValidValidationResponse(parsed)) {
        return parsed
      }
    } catch {
      // Continue with cleanup if direct parse fails
    }

    cleaned = cleaned
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .replace(/^\s*[\r\n]/gm, "") // Remove empty lines
      .replace(/\/\/.*/g, "") // Remove single-line comments
      .replace(/\/\*[\s\S]*?\*\//g, "") // Remove multi-line comments
      .trim()

    // Get outermost JSON object
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")

    if (start !== -1 && end !== -1 && end > start) {
      cleaned = cleaned.slice(start, end + 1)
      const parsed = JSON.parse(cleaned)
      if (isValidValidationResponse(parsed)) {
        return parsed
      }
    }

    throw new Error("No valid validation response JSON found")
  } catch (error) {
    console.error("Validation Response Error:", error)
    console.error("Original Response:", response)
    throw new Error(
      `Failed to parse validation response: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

function isValidValidationResponse(obj: unknown): obj is ValidationResponse {
  const typedObj = obj as ValidationResponse
  return (
    obj !== null &&
    typeof obj === "object" &&
    !Array.isArray(obj) &&
    typeof typedObj.needsUpdate === "boolean" &&
    Array.isArray(typedObj.missingFeedback) &&
    typedObj.character &&
    typeof typedObj.character === "object"
  )
}

function validateCharacterSchema(data: CharacterData): void {
  // Ensure all required top-level sections exist
  const requiredSections = ["background", "profile", "voice", "advance"]
  for (const section of requiredSections) {
    if (
      !data[section as keyof CharacterData] ||
      typeof data[section as keyof CharacterData] !== "object"
    ) {
      throw new Error(`Missing or invalid required section: ${section}`)
    }
  }

  // Validate profile section
  if (!Array.isArray(data.profile.manifesto)) {
    throw new Error("profile.manifesto must be an array")
  }

  // Validate voice section
  if (!Array.isArray(data.voice.traits)) {
    throw new Error("voice.traits must be an array")
  }

  if (!data.voice.constraints || typeof data.voice.constraints !== "object") {
    throw new Error("voice.constraints must be an object")
  }
}

async function getLatestCharacterData(
  characterId: string
): Promise<CharacterData> {
  try {
    const characterPath = path.join(
      process.cwd(),
      "data",
      "characters",
      `${characterId}.json`
    )
    const fileContent = await fs.readFile(characterPath, "utf-8")
    return JSON.parse(fileContent) as CharacterData
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`Character not found with ID: ${characterId}`)
    }
    console.error(`Failed to read character data for ${characterId}:`, error)
    throw error
  }
}

export async function POST(request: Request) {
  try {
    const { updatedCharacter, originalFeedback, characterId } =
      await request.json()

    console.log("Starting validation of updated character...")
    validateCharacterSchema(updatedCharacter)

    // Get the latest character data for comparison
    const latestCharacterData = await getLatestCharacterData(characterId)

    const prompt = `Validate if this character profile has properly incorporated the feedback for these posts. Return ONLY a valid JSON object.

CHARACTER PROFILE:
${JSON.stringify(updatedCharacter, null, 2)}

LATEST CHARACTER DATA:
${JSON.stringify(latestCharacterData, null, 2)}

FEEDBACK TO CHECK:
${originalFeedback.improvements
  .map((imp: Feedback) => {
    const section =
      imp.metadata.includes("Tone") || imp.metadata.includes("Style")
        ? "voice.traits"
        : imp.metadata.includes("Structure") || imp.metadata.includes("Format")
          ? "voice.constraints"
          : "profile.manifesto"

    return `POST: "${imp.post.content}"
SECTION: ${section}
FEEDBACK: ${imp.feedback}
ISSUES: ${imp.metadata.join(", ")}`
  })
  .join("\n\n")}

VALIDATION RULES:
1. For voice.traits issues:
   - Verify new traits address tone and style concerns
   - Check if specific writing style guidelines are added
2. For voice.constraints issues:
   - Confirm formatting rules are clear and specific
   - Verify structure requirements are well-defined
3. For profile.manifesto issues:
   - Check if content guidelines are clear
   - Verify topic boundaries are well-defined
4. Compare with latest character data to ensure all updates are preserved

RESPONSE FORMAT:
{
  "needsUpdate": boolean (true if feedback not fully incorporated),
  "missingFeedback": string[] (list specific feedback points not addressed),
  "character": object (the validated character profile with any minor fixes)
}`

    const systemPrompt =
      "You are a validator that checks if character profiles have properly incorporated user feedback. Focus on whether the specific feedback points are addressed in the character profile. Return ONLY valid JSON."

    const responseContent = await callTogetherAI(prompt, systemPrompt)
    if (!responseContent) {
      throw new Error("No response received from Together AI")
    }

    console.log("Raw Validation Response:", responseContent)

    const validationResult = cleanupValidationResponse(responseContent)
    console.log("Cleaned Validation Result:", {
      needsUpdate: validationResult.needsUpdate,
      missingFeedback: validationResult.missingFeedback,
    })

    // Generate new posts using the validated character
    console.log("Generating new posts with updated character...")
    const newPosts = await generatePosts(characterId)

    // Return both validation result and new posts
    return NextResponse.json({
      ...validationResult,
      newPosts,
    })
  } catch (error) {
    console.error("Error in validation:", error)
    return NextResponse.json(
      {
        error: "Failed to validate character",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
