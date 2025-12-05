import { charactersTable, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"
import { FullTwitterAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getReplyPromptTemplate, TopicContext, TweetContext } from "./prompt-template"
import { getStyleAndStructureInstructions } from "./style-and-structure"

/**
 * Parameters for Twitter reply generation V3
 */
export interface ReplyGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  agentData: FullTwitterAgent
  originalTweet: TweetContext
  topicContext: TopicContext
  minLength?: number
  maxLength?: number
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
}

/**
 * Build enhanced reply generation prompt V3 for Twitter
 *
 * This is the main orchestrator for reply generation V3:
 * 1. Memory consolidation (retrieves and consolidates reply memories)
 * 2. Style generation (selects and consolidates reply structures/moods)
 * 3. Prompt assembly (creates final reply prompt)
 *
 * Key improvements over V2:
 * - Modular architecture
 * - LLM-based memory consolidation
 * - Dynamic reply style selection
 * - Reply-specific structures and moods
 */
export async function buildEnhancedReplyGenerationPromptV3(
  params: ReplyGenerationPromptV3Params,
): Promise<string> {
  try {
    // Default values for Twitter replies
    const minLength = params.minLength || 60
    const maxLength = params.maxLength || 280

    logger.debug(
      `Building Twitter reply generation prompt V3 for ${params.character.name} (replying to @${params.originalTweet.authorHandle})`,
    )

    // Execute memory and style generation in parallel
    const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
      getMemoryInstructions(
        params.agentData,
        params.topicContext.topic,
        null, // replies don't use adjectives the same way
      ),
      getStyleAndStructureInstructions(params.character),
    ])

    logger.debug(
      `V3 reply components generated - Memory: ${memoryInstructions.length} chars, Style: ${styleAndStructureInstructions.length} chars`,
    )

    // Assemble final reply prompt
    const prompt = getReplyPromptTemplate({
      character: params.character,
      originalTweet: params.originalTweet,
      topicContext: params.topicContext,
      memoryInstructions,
      styleAndStructureInstructions,
      minLength,
      maxLength,
      dailyTopics: params.dailyTopics,
      dailyEngagementRules: params.dailyEngagementRules,
    })

    logger.info(
      `Twitter reply generation prompt V3 built successfully (${prompt.length} characters)`,
    )

    return prompt
  } catch (error) {
    logger.error("Failed to build Twitter reply generation prompt V3:", error)
    throw error
  }
}
