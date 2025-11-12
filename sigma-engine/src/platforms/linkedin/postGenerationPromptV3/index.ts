import { InferSelectModel, KnowledgeGroundingMode } from "@squib/db"
import { charactersTable } from "@squib/db"
import { FullLinkedinAgent } from "../../../types/agent"
import { getPromptTemplate } from "./prompt-template"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"
import logger from "@squib/logger"
import { KnowledgeSnippet } from "../../../knowledge/KnowledgeBaseAdapter"

export interface PostGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  agentData: FullLinkedinAgent
  userContent?: string
  minLength?: number
  maxLength?: number
  imageContext?: string
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
  knowledgeSnippets?: KnowledgeSnippet[]
  knowledgeMode?: KnowledgeGroundingMode | "off"
  documentKnowledgeBlock?: string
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
    minLength,
    maxLength,
    imageContext,
  } = params

  const finalMinLength = minLength || 200
  const finalMaxLength = maxLength || 3000

  logger.info("=".repeat(80))
  logger.info("🚀 LINKEDIN V3 POST GENERATION STARTED")
  logger.info("=".repeat(80))
  logger.info(`   Character: ${character.name}`)
  logger.info(`   Topic: ${selectedTopic || 'any'}`)
  logger.info(`   Adjective: ${selectedAdjective || 'any'}`)
  logger.info(`   User Content: ${userContent ? `"${userContent.substring(0, 50)}..."` : 'none'}`)
  logger.info(`   Image Context: ${imageContext ? 'YES' : 'NO'}`)
  logger.info(`   Length: ${finalMinLength}-${finalMaxLength} chars`)
  if (params.knowledgeMode === "off") {
    logger.info("   Knowledge Grounding: OFF")
  } else if (params.documentKnowledgeBlock) {
    logger.info(
      `   Knowledge Grounding: ${params.knowledgeMode || "loose"} (document knowledge block provided with ${params.knowledgeSnippets?.length ?? "unknown"} snippets)`,
    )
  } else {
    logger.info(
      `   Knowledge Grounding: ${params.knowledgeMode || "loose"} (no document knowledge block provided)`,
    )
  }
  logger.info("=".repeat(80))

  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, selectedTopic, selectedAdjective, {
      knowledgeSnippets: params.knowledgeSnippets,
      knowledgeMode: params.knowledgeMode,
    }),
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
    imageContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: finalMinLength,
    maxLength: finalMaxLength,
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
    documentKnowledgeBlock: params.documentKnowledgeBlock,
    knowledgeMode: params.knowledgeMode,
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
