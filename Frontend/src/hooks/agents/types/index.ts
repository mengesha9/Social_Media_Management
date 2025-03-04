import {
  buildSchema,
  evaluationResponseSchema,
  profileSchema,
  cloningSchema,
  socialSchema,
  voiceSchema,
  advancedSchema,
} from "../zod"
import { z } from "zod"

export type LoadingStep = {
  id: number
  name: string
  action: string
  loading: boolean
  complete: boolean
  body?: Partial<BuildSchema> | any
}

export type LoadingConfig = {
  isLoading: boolean
  isComplete: boolean
  details: {
    title: string
    description: string
  }
  steps: LoadingStep[]
}

export type EvalPost = {
  id: string
  content: string
  tone: string
  purpose: string
  style: string
}

export type Evaluation = {
  id: string
  metadata: string[]
  feedback: string
}

export type BuildSchema = z.infer<typeof buildSchema>
export type EvaluationResponse = z.infer<typeof evaluationResponseSchema>

export type SocialSchema = z.infer<typeof socialSchema>
export type CloningSchema = z.infer<typeof cloningSchema>
export type ProfileSchema = z.infer<typeof profileSchema>
export type VoiceSchema = z.infer<typeof voiceSchema>
export type AdvancedSchema = z.infer<typeof advancedSchema>

export type EvaluationData = {
  name: string
  bio: string[]
  system: string
  lore: string[]
  postExamples: string[]
  messageExamples: string[]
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
  messageExamples: string[]
  postExamples: string[]
  adjectives: string[]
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
