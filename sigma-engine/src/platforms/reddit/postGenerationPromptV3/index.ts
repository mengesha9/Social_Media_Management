import { InferSelectModel, charactersTable } from "@squib/db"
import logger from "@squib/logger"
import { FullRedditAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getPromptTemplate } from "./prompt-template"
import { getStyleAndStructureInstructions } from "./style-and-structure"

export interface PostGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  agentData: FullRedditAgent
  userContent?: string
  ephemeralContext?: string | null
  subreddit: string
  minLength?: number
  maxLength?: number
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
  toneDistribution?: {
    professional: number
    conversational: number
    educational: number
    inspirational: number
    playful: number
    philosophical: number
    tactical: number
  } | null
  activePresetName?: string
  recentPosts?: string[]
}

export async function buildEnhancedPostGenerationPromptV3(
  params: PostGenerationPromptV3Params,
): Promise<string> {
  const {
    character,
    selectedTopic,
    selectedAdjective,
    useAllTopicsAndAdjectives,
    agentData,
    userContent,
    ephemeralContext,
    subreddit,
    minLength,
    maxLength,
  } = params

  const finalMinLength = minLength || 100
  const finalMaxLength = maxLength || 300

  logger.info("=".repeat(80))
  logger.info("🚀 REDDIT V3 POST GENERATION STARTED")
  logger.info("=".repeat(80))
  logger.info(`   Character: ${character.name}`)
  logger.info(`   Topic: ${selectedTopic || "any"}`)
  logger.info(`   Adjective: ${selectedAdjective || "any"}`)
  logger.info(`   User Content: ${userContent ? `"${userContent.substring(0, 50)}..."` : "none"}`)
  logger.info(
    `   Ephemeral Context: ${ephemeralContext ? `"${ephemeralContext.substring(0, 50)}..."` : "none"}`,
  )
  logger.info(`   Subreddit: r/${subreddit}`)
  logger.info(`   Recent Posts: ${params.recentPosts?.length || 0}`)
  logger.info(`   Length: ${finalMinLength}-${finalMaxLength} chars`)

  if (params.toneDistribution && params.activePresetName) {
    logger.info(`   Tone Preset: "${params.activePresetName}"`)
    logger.info(
      `   Distribution: Professional ${params.toneDistribution.professional}% | Conversational ${params.toneDistribution.conversational}% | Educational ${params.toneDistribution.educational}% | Inspirational ${params.toneDistribution.inspirational}% | Playful ${params.toneDistribution.playful}% | Philosophical ${params.toneDistribution.philosophical}% | Tactical ${params.toneDistribution.tactical}%`,
    )
  } else {
    logger.info(`   Tone Preset: None (using character adjectives)`)
  }
  logger.info("=".repeat(80))

  // PARALLEL EXECUTION - key performance optimization
  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, selectedTopic, selectedAdjective),
    getStyleAndStructureInstructions(character),
  ])

  logger.info("-".repeat(80))
  logger.info("✅ V3 COMPONENTS GENERATED:")
  logger.info(`   Memory Instructions: ${memoryInstructions.length} chars`)
  logger.info(`   Style Instructions: ${styleAndStructureInstructions.length} chars`)
  logger.info("-".repeat(80))

  const prompt = getPromptTemplate({
    character,
    selectedTopic,
    selectedAdjective,
    useAllTopicsAndAdjectives,
    userContent,
    ephemeralContext,
    subreddit,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: finalMinLength,
    maxLength: finalMaxLength,
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
    toneDistribution: params.toneDistribution,
    activePresetName: params.activePresetName,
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
}
