import { InferSelectModel, charactersTable } from "@squib/db"
import logger from "@squib/logger"
import { KnowledgeSnippet } from "../../../knowledge/KnowledgeBaseAdapter"
import { FullTwitterAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getPromptTemplate } from "./prompt-template"
import { getStyleAndStructureInstructions } from "./style-and-structure"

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
  ephemeralContext?: string | null
  minLength?: number
  maxLength?: number
  imageContext?: string
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
  knowledgeSnippets?: KnowledgeSnippet[]
  knowledgeMode?: "off" | "loose" | "strict"
  documentKnowledgeBlock?: string
  recentPosts?: string[]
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

    logger.info("=".repeat(80))
    logger.info("🚀 TWITTER V3 POST GENERATION STARTED")
    logger.info("=".repeat(80))
    logger.info(`   Character: ${params.character.name}`)
    logger.info(`   Topic: ${params.selectedTopic || "any"}`)
    logger.info(`   Adjective: ${params.selectedAdjective || "any"}`)
    logger.info(
      `   User Content: ${params.userContent ? `"${params.userContent.substring(0, 50)}..."` : "none"}`,
    )
    logger.info(
      `   Ephemeral Context: ${params.ephemeralContext ? `"${params.ephemeralContext.substring(0, 50)}..."` : "none"}`,
    )
    logger.info(`   Image Context: ${params.imageContext ? "YES" : "NO"}`)
    logger.info(`   Recent Posts: ${params.recentPosts?.length || 0}`)
    logger.info(`   Length: ${minLength}-${maxLength} chars`)
    logger.info("=".repeat(80))

    // Execute memory and style generation in parallel (key performance optimization)
    const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
      getMemoryInstructions(params.agentData, params.selectedTopic, params.selectedAdjective, {
        knowledgeSnippets: params.knowledgeSnippets,
        knowledgeMode: params.knowledgeMode,
      }),
      getStyleAndStructureInstructions(params.character),
    ])

    logger.info("-".repeat(80))
    logger.info("✅ V3 COMPONENTS GENERATED:")
    logger.info(`   Memory Instructions: ${memoryInstructions.length} chars`)
    logger.info(`   Style Instructions: ${styleAndStructureInstructions.length} chars`)
    logger.info("-".repeat(80))

    // Assemble final prompt
    const prompt = getPromptTemplate({
      character: params.character,
      selectedTopic: params.selectedTopic,
      selectedAdjective: params.selectedAdjective,
      useAllTopicsAndAdjectives: params.useAllTopicsAndAdjectives,
      userContent: params.userContent,
      ephemeralContext: params.ephemeralContext,
      imageContext: params.imageContext,
      memoryInstructions,
      styleAndStructureInstructions,
      minLength,
      maxLength,
      dailyTopics: params.dailyTopics,
      dailyEngagementRules: params.dailyEngagementRules,
      documentKnowledgeBlock: params.documentKnowledgeBlock,
      recentPosts: params.recentPosts,
    })

    logger.info("=".repeat(80))
    logger.info("✅ FINAL PROMPT ASSEMBLED")
    logger.info("=".repeat(80))
    logger.info(`   Total Length: ${prompt.length} characters`)
    logger.info("-".repeat(80))
    logger.info("📝 FULL PROMPT BEING SENT TO LLM:")
    logger.info("-".repeat(80))
    logger.info(prompt)
    logger.info("=".repeat(80))

    return prompt
  } catch (error) {
    logger.error("Failed to build Twitter post generation prompt V3:", error)
    throw error
  }
}
