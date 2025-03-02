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

export type ScrapingBody = {
  websites?: string[]
  inspiration?: string[]
  username?: string
}

export type LoadingStep = {
  id: number
  name: string
  action: string
  loading: boolean
  complete: boolean
  body?: ScrapingBody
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

export type ScrapeConfig = {
  xProfile: boolean
  competitors: boolean
  websites: boolean
}

export type BuildSchema = z.infer<typeof buildSchema>
export type EvaluationResponse = z.infer<typeof evaluationResponseSchema>

export type SocialSchema = z.infer<typeof socialSchema>
export type CloningSchema = z.infer<typeof cloningSchema>
export type ProfileSchema = z.infer<typeof profileSchema>
export type VoiceSchema = z.infer<typeof voiceSchema>
export type AdvancedSchema = z.infer<typeof advancedSchema>
