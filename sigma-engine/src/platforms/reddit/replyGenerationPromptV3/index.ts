import { InferSelectModel, charactersTable } from "@squib/db"
import { FullRedditAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"
import { getPromptTemplate } from "./prompt-template"

export interface ReplyGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  originalPost: {
    id: string
    title: string
    content: string
    author: string
    subreddit: string
    score: number
    numComments: number
    url: string
  }
  agentData: FullRedditAgent
  topicContext?: {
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
  const { character, originalPost, agentData, topicContext, minLength, maxLength } = params

  // PARALLEL EXECUTION - key performance optimization
  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, topicContext?.topic || null, topicContext?.reasoning || null),
    getStyleAndStructureInstructions(character),
  ])

  const prompt = getPromptTemplate({
    character,
    originalPost,
    topicContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: minLength || 50, // Reddit comment default
    maxLength: maxLength || 200, // Reddit comment default: concise
    isDailyTopicRelated: params.isDailyTopicRelated,
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
  })

  return prompt
}

