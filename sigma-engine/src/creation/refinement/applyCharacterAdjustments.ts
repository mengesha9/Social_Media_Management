import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"
import { CharacterFile, CharacterFileData } from "../client"
import { CharacterChange, DetectionReason } from "./types"

const adjustmentSchema = z.object({
  adjustments: z.array(
    z.object({
      property: z.enum([
        "system",
        "bio",
        "lore",
        "knowledge",
        "postExamples",
        "topics",
        "style",
        "adjectives",
      ]),
      subProperty: z.string().optional(),
      changeType: z.enum(["add", "remove", "modify"]),
      currentValue: z.any().optional(),
      suggestedValue: z.any(),
      reasoning: z.string(),
      expectedImpact: z.string(),
    }),
  ),
  overallStrategy: z.string(),
})

interface AdjustmentResult {
  updatedCharacterFile: CharacterFile
  appliedChanges: CharacterChange[]
}

/**
 * Apply adjustments to the character file based on detection feedback
 */
export default async function applyCharacterAdjustments(
  characterFile: CharacterFile,
  detectionReasons: DetectionReason[],
  characterData: CharacterFileData,
): Promise<AdjustmentResult> {
  try {
    // Analyze patterns in correctly identified AI posts
    const aiPatterns = extractAIPatterns(detectionReasons)

    if (aiPatterns.length === 0) {
      logger.info("[applyCharacterAdjustments] No clear patterns to address, skipping adjustments")
      return {
        updatedCharacterFile: characterFile,
        appliedChanges: [],
      }
    }

    // Get adjustment recommendations from LLM
    const adjustments = await getAdjustmentRecommendations(characterFile, aiPatterns, characterData)

    // Apply the adjustments
    const result = applyAdjustmentsToCharacterFile(characterFile, adjustments)

    logger.info(
      `[applyCharacterAdjustments] Applied ${result.appliedChanges.length} adjustments to character file`,
    )

    return result
  } catch (error) {
    logger.error("[applyCharacterAdjustments] Error applying adjustments:", error)
    return {
      updatedCharacterFile: characterFile,
      appliedChanges: [],
    }
  }
}

/**
 * Extract common patterns from AI detection reasons
 */
function extractAIPatterns(detectionReasons: DetectionReason[]): string[] {
  const patternCounts = new Map<string, number>()

  // Count occurrences of each pattern
  detectionReasons.forEach((reason) => {
    reason.specificPatterns.forEach((pattern) => {
      const count = patternCounts.get(pattern) || 0
      patternCounts.set(pattern, count + 1)
    })
  })

  // Sort patterns by frequency and return top patterns
  const sortedPatterns = Array.from(patternCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([pattern, count]) => pattern)

  // Return patterns that appear in at least 30% of detections
  const threshold = Math.ceil(detectionReasons.length * 0.3)
  return sortedPatterns.filter((pattern) => (patternCounts.get(pattern) || 0) >= threshold)
}

/**
 * Get adjustment recommendations from LLM
 */
async function getAdjustmentRecommendations(
  characterFile: CharacterFile,
  aiPatterns: string[],
  characterData: CharacterFileData,
): Promise<z.infer<typeof adjustmentSchema>> {
  const prompt = buildAdjustmentPrompt(characterFile, aiPatterns, characterData)

  const response = await callLLM<z.infer<typeof adjustmentSchema>>(prompt, {
    apiKey: process.env.ANTHROPIC_API_KEY!,
    provider: "anthropic",
    modelSize: "large",
    maxTokens: 4000,
    temperature: 0.4,
    zodSchema: adjustmentSchema,
  })

  if (!response || !response.adjustments) {
    throw new Error("Invalid response from adjustment LLM")
  }

  return response
}

/**
 * Build prompt for adjustment recommendations
 */
function buildAdjustmentPrompt(
  characterFile: CharacterFile,
  aiPatterns: string[],
  characterData: CharacterFileData,
): string {
  const characterName = characterData.onboarding.name
  const hasRealTweets = characterData.twitterData && characterData.twitterData.length > 0

  return `You are an expert at refining AI character files to make them generate more authentic, human-like content. 

The AI-generated posts for ${characterName} are being correctly identified as artificial due to these patterns:

<detected_ai_patterns>
${aiPatterns.map((p) => `- ${p}`).join("\n")}
</detected_ai_patterns>

<current_character_file>
${JSON.stringify(characterFile, null, 2)}
</current_character_file>

${
  hasRealTweets
    ? `<context>
This character is based on a real Twitter user with authentic tweets available for reference. The goal is to make the AI-generated content indistinguishable from their real tweets.
</context>`
    : ""
}

Analyze the current character file and the detected AI patterns. Recommend specific adjustments that will:

1. Address the identified AI patterns
2. Make generated content more authentically human
3. Introduce natural variations and quirks
4. Reduce overly polished or formulaic elements
5. Add more specific, personal touches

Focus on adjustments that will have the most impact on making the generated content feel genuine. Consider:

- Adding more casual language patterns to style
- Including specific quirks or inconsistencies in adjectives
- Making bio/lore entries more specific and personal
- Adjusting the system prompt to encourage more natural variation
- Adding postExamples that show more casual, stream-of-consciousness style
- Modifying topics to be more specific rather than generic

Provide targeted adjustments with clear reasoning for each change. Prioritize changes that directly address the detected patterns.`
}

/**
 * Apply the recommended adjustments to the character file
 */
function applyAdjustmentsToCharacterFile(
  characterFile: CharacterFile,
  adjustments: z.infer<typeof adjustmentSchema>,
): AdjustmentResult {
  const updatedCharacterFile = JSON.parse(JSON.stringify(characterFile)) // Deep clone
  const appliedChanges: CharacterChange[] = []

  adjustments.adjustments.forEach((adjustment) => {
    try {
      const change: CharacterChange = {
        property: adjustment.property as keyof CharacterFile,
        subProperty: adjustment.subProperty,
        changeType: adjustment.changeType,
        oldValue: adjustment.currentValue,
        newValue: adjustment.suggestedValue,
        reason: adjustment.reasoning,
      }

      switch (adjustment.property) {
        case "system":
          if (adjustment.changeType === "modify") {
            updatedCharacterFile.system = adjustment.suggestedValue as string
          }
          break

        case "bio":
        case "lore":
        case "knowledge":
        case "postExamples":
        case "topics":
        case "adjectives":
          applyArrayAdjustment(updatedCharacterFile[adjustment.property] as string[], adjustment)
          break

        case "style":
          if (adjustment.subProperty) {
            applyArrayAdjustment(
              updatedCharacterFile.style[
                adjustment.subProperty as keyof typeof updatedCharacterFile.style
              ] as string[],
              adjustment,
            )
          }
          break
      }

      appliedChanges.push(change)
      logger.debug(
        `[applyAdjustmentsToCharacterFile] Applied ${adjustment.changeType} to ${adjustment.property}${
          adjustment.subProperty ? `.${adjustment.subProperty}` : ""
        }`,
      )
    } catch (error) {
      logger.error(
        `[applyAdjustmentsToCharacterFile] Error applying adjustment to ${adjustment.property}:`,
        error,
      )
    }
  })

  return {
    updatedCharacterFile,
    appliedChanges,
  }
}

/**
 * Helper function to apply adjustments to array properties
 */
function applyArrayAdjustment(array: string[], adjustment: any): void {
  switch (adjustment.changeType) {
    case "add":
      if (Array.isArray(adjustment.suggestedValue)) {
        array.push(...adjustment.suggestedValue)
      } else {
        array.push(adjustment.suggestedValue)
      }
      break

    case "remove":
      const indexToRemove = array.indexOf(adjustment.currentValue)
      if (indexToRemove > -1) {
        array.splice(indexToRemove, 1)
      }
      break

    case "modify":
      const indexToModify = array.indexOf(adjustment.currentValue)
      if (indexToModify > -1) {
        array[indexToModify] = adjustment.suggestedValue
      }
      break
  }
}
