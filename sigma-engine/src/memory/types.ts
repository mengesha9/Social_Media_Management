import { MemoryAction, MemoryFeedback, MemoryStatus } from "@squib/db"

export interface Memory {
  id: string
  agentId: string

  // Core fields
  action: MemoryAction
  content: string
  platform: string

  // Semantic search
  embedding?: number[]
  similarity?: number // Computed during search

  // Essential metadata
  status: MemoryStatus
  feedback?: MemoryFeedback

  // References
  platformId?: string // Original tweet/post ID
  targetUserId?: string // User this action is about/to

  // Search helpers
  tags?: string[]

  // Timestamps
  createdAt: Date
  executedAt?: Date
}

export interface MemorySearchOptions {
  // Basic filters
  agentId: string
  action?: MemoryAction
  platform?: string
  status?: MemoryStatus
  targetUserId?: string
  platformId?: string

  // Tag filtering
  tags?: string[] // Find memories with any of these tags

  // Semantic search
  query?: string
  embedding?: number[]
  similarityThreshold?: number

  // Temporal filters
  createdAfter?: Date
  createdBefore?: Date
  executedAfter?: Date
  executedBefore?: Date

  // Feedback filters
  minFeedbackScore?: number
  maxFeedbackScore?: number

  // Result options
  limit?: number
  offset?: number
  includeEmbeddings?: boolean
  orderBy?: "relevance" | "recency" | "feedback"
}

export interface MemoryCreateOptions {
  agentId: string
  action: MemoryAction
  content: string
  platform: string

  // Rich context for embedding generation
  context?: {
    topic?: string
    adjective?: string
    thought?: string
    reasoning?: string
    userContent?: string
    characterName?: string
    characterBio?: string
    knowledgeCitations?: string[]
    groundingMode?: "off" | "loose" | "strict"
    language?: string
  }

  // References
  platformId?: string
  targetUserId?: string

  // Initial state
  status?: MemoryStatus
  tags?: string[]
  generateEmbedding?: boolean
}

export interface MemoryUpdateOptions {
  status?: MemoryStatus
  feedback?: MemoryFeedback
  executedAt?: Date
  tags?: string[]
}

export interface MemoryRetrievalResult {
  memories: Memory[]
  totalCount: number
  hasMore: boolean
  searchMetadata?: {
    queryTime: number
    similarityScores?: number[]
  }
}

// Simple types for feedback patterns and rules
export interface FeedbackPattern {
  pattern: string // e.g., "avoid hashtags", "be more formal"
  frequency: number // How often this appears
  examples: string[] // Example memories with this feedback
}

interface ActionRule {
  condition: string // When to apply
  action: string // What to do
  confidence: number // 0-1 confidence score
}
