import { InferSelectModel, charactersTable } from "@squib/db"
import { FullRedditAgent } from "../../../types/agent"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"
import { getPromptTemplate } from "./prompt-template"

export interface PostGenerationPromptV3Params {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  agentData: FullRedditAgent
  userContent?: string
  subreddit: string
  minLength?: number
  maxLength?: number
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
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
    subreddit,
    minLength,
    maxLength,
  } = params

  // PARALLEL EXECUTION - key performance optimization
  const [memoryInstructions, styleAndStructureInstructions] = await Promise.all([
    getMemoryInstructions(agentData, selectedTopic, selectedAdjective),
    getStyleAndStructureInstructions(character),
  ])

  const prompt = getPromptTemplate({
    character,
    selectedTopic,
    selectedAdjective,
    useAllTopicsAndAdjectives,
    userContent,
    subreddit,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: minLength || 100, // Reddit default: shorter than LinkedIn
    maxLength: maxLength || 300, // Reddit default: much shorter than LinkedIn
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
  })

  return prompt
}

