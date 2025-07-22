import logger from "@squib/logger"
import { CharacterFile } from "./client"
import {
  CreationPostGenerationService,
  PostGenerationResult,
} from "./CreationPostGenerationService"
import { MemoryAdapter } from "../memory/MemoryAdapter"
import { agentManager, ANTHROPIC_KEY } from "../index"
import callLLM from "@squib/llm"
import z from "zod"

export interface ValidationResult {
  isValid: boolean
  violations: Array<{
    previousFeedback: string
    violatingPost: string
    violationType: "style" | "tone" | "content" | "format" | "other"
    severity: "low" | "medium" | "high"
    suggestion: string
  }>
  overallScore: number // 0-1, where 1 is perfect compliance
  recommendations: string[]
}

export interface FeedbackMemory {
  feedback: string
  timestamp: string
  type: "positive" | "negative"
  category?: string
}

export class FeedbackValidationService {
  private memoryAdapter: MemoryAdapter
  private postGenerationService: CreationPostGenerationService

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
    this.postGenerationService = new CreationPostGenerationService()
  }

  /**
   * Validate that the evolved character doesn't violate previous feedback
   */
  async validateAgainstPreviousFeedback(
    evolvedCharacter: CharacterFile,
    agentId: string,
    platform: "twitter" | "linkedin" = "twitter",
  ): Promise<ValidationResult> {
    try {
      logger.info(`Validating evolved character against previous feedback for agent ${agentId}`)

      // Get all previous feedback from memories
      const previousFeedback = await this.getPreviousFeedback(agentId)

      if (previousFeedback.length === 0) {
        logger.info("No previous feedback found, validation passed")
        return {
          isValid: true,
          violations: [],
          overallScore: 1.0,
          recommendations: [],
        }
      }

      // Generate test posts with the evolved character
      const testPosts = await this.generateTestPosts(evolvedCharacter, agentId, platform)

      // Validate the test posts against previous feedback
      const validation = await this.performValidation(testPosts, previousFeedback, evolvedCharacter)

      logger.info(`Validation completed with score: ${validation.overallScore}`)
      return validation
    } catch (error) {
      logger.error("Failed to validate against previous feedback:", error)
      throw error
    }
  }

  /**
   * Get all previous feedback from the memory system
   */
  private async getPreviousFeedback(agentId: string): Promise<FeedbackMemory[]> {
    try {
      // Search for memories with feedback
      const searchResult = await this.memoryAdapter.searchMemories({
        agentId,
        type: "interaction",
        minFeedbackScore: -1, // Get all feedback, including negative
        limit: 100,
        orderBy: "recency",
      })

      const feedbackMemories: FeedbackMemory[] = []

      for (const memory of searchResult.memories || []) {
        if (memory.feedback && memory.feedback.reason) {
          feedbackMemories.push({
            feedback: memory.feedback.reason,
            timestamp: memory.createdAt.toISOString(),
            type: (memory.feedback.score || 0) >= 0 ? "positive" : "negative",
            category: memory.feedback.type,
          })
        }
      }

      // Also get feedback from the temporal learning service
      const temporalService = agentManager.getTemporalLearningService()
      const insights = await temporalService.getEnhancedMemoryInsights(agentId)

      // Extract patterns from clustering insights
      if (insights.clusteringInsights?.strongestPatterns) {
        for (const pattern of insights.clusteringInsights.strongestPatterns) {
          if (pattern.feedbackConsistency > 0.7) {
            feedbackMemories.push({
              feedback: pattern.description,
              timestamp: new Date().toISOString(),
              type: pattern.sentiment === "positive" ? "positive" : "negative",
              category: "pattern",
            })
          }
        }
      }

      logger.info(`Found ${feedbackMemories.length} previous feedback items`)
      return feedbackMemories
    } catch (error) {
      logger.error("Failed to get previous feedback:", error)
      return []
    }
  }

  /**
   * Generate test posts to validate against feedback
   */
  private async generateTestPosts(
    characterFile: CharacterFile,
    agentId: string,
    platform: "twitter" | "linkedin",
  ): Promise<PostGenerationResult[]> {
    // Generate more posts for better validation
    const postCount = platform === "twitter" ? 6 : 3

    try {
      const posts = await this.postGenerationService.generatePosts(
        characterFile,
        agentId,
        postCount,
        platform,
      )
      return posts
    } catch (error) {
      logger.error("Failed to generate test posts:", error)
      return []
    }
  }

  /**
   * Perform the actual validation of posts against feedback
   */
  private async performValidation(
    testPosts: PostGenerationResult[],
    previousFeedback: FeedbackMemory[],
    characterFile: CharacterFile,
  ): Promise<ValidationResult> {
    const validationSchema = z.object({
      isValid: z.boolean(),
      violations: z.array(
        z.object({
          previousFeedback: z.string(),
          violatingPost: z.string(),
          violationType: z.enum(["style", "tone", "content", "format", "other"]),
          severity: z.enum(["low", "medium", "high"]),
          suggestion: z.string(),
        }),
      ),
      overallScore: z.number(),
      recommendations: z.array(z.string()),
    })

    // Focus on negative feedback for violation detection
    const negativeFeedback = previousFeedback.filter((f) => f.type === "negative")
    const positiveFeedback = previousFeedback.filter((f) => f.type === "positive")

    const prompt = `You are validating whether new AI-generated posts violate previous user feedback.

<character_file>
${JSON.stringify(characterFile, null, 2)}
</character_file>

<test_posts>
${JSON.stringify(
  testPosts.map((p) => ({
    post: p.post,
    thought: p.thought,
    topic: p.topic,
    adjective: p.selectedAdjective,
  })),
  null,
  2,
)}
</test_posts>

<previous_negative_feedback>
${JSON.stringify(negativeFeedback, null, 2)}
</previous_negative_feedback>

<previous_positive_feedback>
${JSON.stringify(positiveFeedback, null, 2)}
</previous_positive_feedback>

Analyze whether any of the test posts violate the previous feedback, especially the negative feedback.

For each violation found:
1. Identify which specific feedback was violated
2. Which post violated it
3. The type and severity of the violation
4. A suggestion for fixing it

Calculate an overall score (0-1) where:
- 1.0 = No violations, perfectly aligned with all feedback
- 0.8-0.9 = Minor violations that don't significantly impact quality
- 0.6-0.7 = Moderate violations that need attention
- Below 0.6 = Serious violations requiring immediate fixes

Also provide recommendations for further improving the character to better align with user preferences.

Focus especially on:
- Repeated mistakes that were previously corrected
- Ignoring explicit user preferences
- Reverting to patterns that were rejected
- Not incorporating positive feedback patterns`

    const response = await callLLM<z.infer<typeof validationSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 6000,
      temperature: 0.6,
      zodSchema: validationSchema,
    })

    if (!response) {
      throw new Error("Failed to perform validation")
    }

    return response
  }

  /**
   * Apply corrections based on validation violations
   */
  async applyCorrections(
    characterFile: CharacterFile,
    violations: ValidationResult["violations"],
  ): Promise<CharacterFile> {
    if (violations.length === 0) {
      return characterFile
    }

    const correctionSchema = z.object({
      corrections: z.array(
        z.object({
          property: z.enum([
            "system",
            "bio",
            "lore",
            "knowledge",
            "messageExamples",
            "postExamples",
            "topics",
            "style",
            "adjectives",
          ]),
          action: z.enum(["add", "remove", "modify"]),
          value: z.any(),
          reason: z.string(),
        }),
      ),
    })

    const prompt = `Based on the feedback violations, generate corrections for the character file.

<current_character>
${JSON.stringify(characterFile, null, 2)}
</current_character>

<violations>
${JSON.stringify(violations, null, 2)}
</violations>

Generate specific corrections that will:
1. Address each violation
2. Ensure compliance with previous feedback
3. Maintain character consistency
4. Be minimal and targeted (don't over-correct)

For each correction, specify:
- Which property to modify
- What action to take (add/remove/modify)
- The specific value to use
- The reason for this correction`

    const response = await callLLM<z.infer<typeof correctionSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 4000,
      temperature: 0.5,
      zodSchema: correctionSchema,
    })

    if (!response || !response.corrections) {
      logger.warn("No corrections generated")
      return characterFile
    }

    // Apply corrections to a copy of the character file
    const correctedCharacter = JSON.parse(JSON.stringify(characterFile))

    for (const correction of response.corrections) {
      try {
        this.applyCorrectionToCharacter(correctedCharacter, correction)
      } catch (error) {
        logger.error(`Failed to apply correction:`, error)
      }
    }

    return correctedCharacter
  }

  /**
   * Apply a single correction to the character file
   */
  private applyCorrectionToCharacter(
    character: CharacterFile,
    correction: {
      property: keyof CharacterFile
      action: "add" | "remove" | "modify"
      value?: any
      reason: string
    },
  ): void {
    const { property, action, value } = correction

    switch (action) {
      case "add":
        if (Array.isArray(character[property])) {
          if (Array.isArray(value)) {
            ;(character[property] as any[]).push(...value)
          } else {
            ;(character[property] as any[]).push(value)
          }
        }
        break

      case "remove":
        if (Array.isArray(character[property]) && Array.isArray(value)) {
          // For array properties, filter out items that are included in value
          ;(character as any)[property] = (character[property] as any[]).filter(
            (item) => !value.includes(item),
          )
        } else if (typeof character[property] === "string" && typeof value === "string") {
          // For string properties, remove the substring if present
          ;(character as any)[property] = (character[property] as string).replace(value, "")
        } else if (
          typeof character[property] === "object" &&
          character[property] !== null &&
          typeof value === "object"
        ) {
          // For object properties, remove keys present in value
          for (const key of Object.keys(value)) {
            if ((character[property] as any).hasOwnProperty(key)) {
              delete (character[property] as any)[key]
            }
          }
        }
        break

      case "modify":
        if (property === "style" && typeof value === "object") {
          character.style = {
            ...character.style,
            ...value,
          }
        } else {
          ;(character as any)[property] = value
        }
        break
    }
  }

  /**
   * Store validation results in memory for future reference
   */
  async storeValidationResults(
    agentId: string,
    validationResult: ValidationResult,
    characterId?: string,
    userId?: string,
  ): Promise<void> {
    try {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "system",
        content: {
          text: `Character validation: Score ${validationResult.overallScore}, ${validationResult.violations.length} violations found`,
        },
        context: {
          platform: "system",
          id: `validation_${Date.now()}`,
          type: "character_validation",
          metadata: {
            validationResult,
            characterId,
          },
        },
        userId,
        importance: validationResult.isValid ? 1.0 : 2.0,
        metadata: {
          validationType: "feedback_compliance",
          score: validationResult.overallScore,
          violationCount: validationResult.violations.length,
          timestamp: new Date().toISOString(),
        },
      })
    } catch (error) {
      logger.error("Failed to store validation results:", error)
    }
  }
}
