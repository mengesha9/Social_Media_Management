import { InferSelectModel, charactersTable } from "@squib/db"
import { FullTwitterAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"
import { getPromptTemplate } from "./prompt-template"
import logger from "@squib/logger"

/**
 * Parameters for Twitter post generation V3
 */
export interface PostGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  agentData: FullTwitterAgent
  userContent?: string
  minLength?: number
  maxLength?: number
  imageContext?: string
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
}

/**
 * Build enhanced post generation prompt V3 for Twitter
 * 
 * This is the main orchestrator that coordinates all V3 modules:
 * 1. Memory consolidation (retrieves and consolidates memories via LLM)
 * 2. Style generation (selects and consolidates structures/moods via LLM)
 * 3. Prompt assembly (creates final prompt with all components)
 * 
 * Key improvements over V2:
 * - Modular architecture (easier to maintain and extend)
 * - LLM-based memory consolidation (reduces tokens, improves signal)
 * - Dynamic style selection (increases variety, prevents repetition)
 * - Better separation of concerns (each module has one job)
 */
export async function buildEnhancedPostGenerationPromptV3(
  params: PostGenerationPromptV3Params,
): Promise<string> {
  try {
    // Default values for Twitter
    const minLength = params.minLength || 60
    const maxLength = params.maxLength || 280

    logger.debug(
      `Building Twitter post generation prompt V3 for ${params.character.name} (topic: ${params.selectedTopic}, adjective: ${params.selectedAdjective})`,
    )

    // Execute memory and style generation in parallel (key performance optimization)
    const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
      getMemoryInstructions(params.agentData, params.selectedTopic, params.selectedAdjective),
      getStyleAndStructureInstructions(params.character),
    ])

    logger.debug(
      `V3 components generated - Memory: ${memoryInstructions.length} chars, Style: ${styleAndStructureInstructions.length} chars`,
    )

    // Assemble final prompt
    const prompt = getPromptTemplate({
      character: params.character,
      selectedTopic: params.selectedTopic,
      selectedAdjective: params.selectedAdjective,
      useAllTopicsAndAdjectives: params.useAllTopicsAndAdjectives,
      userContent: params.userContent,
      imageContext: params.imageContext,
      memoryInstructions,
      styleAndStructureInstructions,
      minLength,
      maxLength,
      dailyTopics: params.dailyTopics,
      dailyEngagementRules: params.dailyEngagementRules,
    })

    logger.info(
      `Twitter post generation prompt V3 built successfully (${prompt.length} characters)`,
    )

    return prompt
  } catch (error) {
    logger.error("Failed to build Twitter post generation prompt V3:", error)
    throw error
  }
}


