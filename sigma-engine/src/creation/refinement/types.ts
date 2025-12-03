import { CharacterFile } from "../client"

export interface RefinementIteration {
  iteration: number
  accuracy: number
  correctlyIdentifiedAI: number
  incorrectlyIdentifiedAI: number
  detectionReasons: DetectionReason[]
  appliedChanges: CharacterChange[]
  characterFile: CharacterFile
  timestamp: Date
}

export interface DetectionReason {
  postIndex: number
  isAIGenerated: boolean
  identifiedAsAI: boolean
  reasoning: string
  specificPatterns: string[]
  confidence: number
}

export interface CharacterChange {
  property: keyof CharacterFile
  subProperty?: string
  changeType: "add" | "remove" | "modify"
  oldValue?: any
  newValue?: any
  reason: string
}

export interface RefinementResult {
  originalCharacterFile: CharacterFile
  refinedCharacterFile: CharacterFile
  iterations: RefinementIteration[]
  bestIteration: number
  finalAccuracy: number
  totalIterations: number
  converged: boolean
  convergenceReason?: string
}

export interface PostEvaluation {
  posts: string[]
  isAIGenerated: boolean[]
  predictions: {
    isAI: boolean
    reasoning: string
    confidence: number
    patterns: string[]
  }[]
}

export interface RefinementConfig {
  maxIterations: number
  targetAccuracy: number
  minPostsRequired: number
  postsPerIteration: number
  convergenceThreshold: number
  consecutiveConvergenceRequired: number
}
