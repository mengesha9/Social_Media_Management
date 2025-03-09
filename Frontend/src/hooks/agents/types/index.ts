import {
  buildSchema,
  evaluationResponseSchema,
  profileSchema,
  cloningSchema,
  socialSchema,
  voiceSchema,
  advancedSchema,
  messageExampleSchema,
} from "../zod"
import { z } from "zod"

export type LoadingStep = {
  id: number
  name: string
  action: string
  loading: boolean
  complete: boolean
  body?: Partial<BuildSchema>
}

export type LoadingConfig = {
  isLoading: boolean
  isComplete: boolean
  details: {
    title: string
    description: string
  }
  steps: LoadingStep[]
  loadingType?: "agent" | "posts" | "scraper"
}

export type BuildSchema = z.infer<typeof buildSchema> & {
  // Add explicit typing for the twitterAccount field in case it's not fully inferred from the schema
  twitterAccount?: string[]
}
export type EvaluationResponse = z.infer<typeof evaluationResponseSchema>

export type SocialSchema = z.infer<typeof socialSchema>
export type CloningSchema = z.infer<typeof cloningSchema>
export type ProfileSchema = z.infer<typeof profileSchema>
export type VoiceSchema = z.infer<typeof voiceSchema>
export type AdvancedSchema = z.infer<typeof advancedSchema>
export type MessageExample = z.infer<typeof messageExampleSchema>

export type EvaluationData = {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  messageExamples: MessageExample[]
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  styleAll: string[]
  stylePost: string[]
  styleChat: string[]
  model: string
}

export type CharacterData = {
  id?: string
  name: string
  plugins: string[]
  clients: string[]
  modelProvider: string
  settings: {
    secrets: Record<string, string>
    voice: {
      model: string
    }
  }
  system: string
  bio: string[]
  lore: string[]
  messageExamples: MessageExample[]
  postExamples: string[]
  adjectives: string[]
  knowledge: string[]
  topics: string[]
  style: {
    all: string[]
    post: string[]
    chat: string[]
  }
}

export type EvaluationPost = {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export type EvaluationPostFeedback = {
  post: EvaluationPost
  metadata: string[]
  feedback: string
}

export type CharacterEvaluation = {
  acceptedPosts: EvaluationPost[]
  rejectedPosts: EvaluationPost[]
  improvements: EvaluationPostFeedback[]
}

export type EvaluationPostEdit = {
  id: string
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export type EvaluationPostEditFeedback = {
  id: string
  metadata: string[]
  feedback: string
}
