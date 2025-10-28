import { InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"
import { FullLinkedinAgent } from "../../../types/agent"
import { getPromptTemplate } from "./prompt-template"
import { getMemoryInstructions } from "./memory-instructions"
import { getStyleAndStructureInstructions } from "./style-and-structure"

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
    imageContext,
    memoryInstructions,
    styleAndStructureInstructions,
    minLength: minLength || 200,
    maxLength: maxLength || 3000,
    dailyTopics: params.dailyTopics,
    dailyEngagementRules: params.dailyEngagementRules,
  })

  return prompt
}
