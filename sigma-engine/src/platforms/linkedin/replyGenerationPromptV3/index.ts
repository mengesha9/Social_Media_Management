import { InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"
import { FullLinkedinAgent } from "../../../types/agent"
import { getPromptTemplate } from "./prompt-template"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"
import { logger } from "@squib/logger"
interface ReplyGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  originalPost: {
    id: string
    postId: string
    content: string
    authorId: string
    authorName: string
    authorTitle: string
    postedAt: Date
  }
  agentData: FullLinkedinAgent
  topicContext: {
    topic: string
    reasoning: string
    keywords: string[]
  }
  minLength?: number
  maxLength?: number
  isDailyTopicRelated?: boolean
  dailyTopics?: string[]
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
}

export async function buildEnhancedReplyGenerationPromptV3(
  params: ReplyGenerationPromptV3Params,
): Promise<string> {
  logger.warn("--------------------------------")
  logger.warn("buildEnhancedReplyGenerationPromptV3 START")
  logger.warn("--------------------------------")
  const {
    character,
    originalPost,
    agentData,
    topicContext,
    minLength = 50,
    maxLength = 1000,
  } = params

  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, topicContext.topic, topicContext.reasoning),
    getStyleAndStructureInstructions(character),
  ])

  const prompt = getPromptTemplate({
    character,
    originalPost,
    topicContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength,
    maxLength,
    isDailyTopicRelated: params.isDailyTopicRelated,
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
  })

  logger.warn("--------------------------------")
  logger.warn("buildEnhancedReplyGenerationPromptV3 FINISH")
  logger.warn("--------------------------------")
  return prompt
}
