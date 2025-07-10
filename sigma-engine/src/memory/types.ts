import {
  MemoryContent,
  MemoryFeedback,
  MemoryContext,
  MemoryType,
} from "@squib/db"

export interface Memory {
  id: string
  agentId: string
  type: MemoryType
  content: MemoryContent
  embedding?: number[]
  similarity?: number // Computed during search

  // Platform context
  platformId?: string // Tweet ID, LinkedIn post ID, etc.
  parentId?: string // For threaded conversations

  // Context scoping
  contextId?: string
  contextType?: string
  userId?: string

  // Temporal and feedback
  importance: number
  feedback?: MemoryFeedback
  accessCount: number
  lastAccessed?: Date

  // Rich metadata
  metadata?: Record<string, any>

  createdAt: Date
  updatedAt: Date
}

export interface MemorySearchOptions {
  // Basic filters
  agentId: string
  type?: MemoryType
  contextId?: string
  contextType?: string
  userId?: string

  // Semantic search
  query?: string
  embedding?: number[]
  similarityThreshold?: number

  // Temporal filters
  createdAfter?: Date
  createdBefore?: Date
  lastAccessedAfter?: Date

  // Feedback filters
  minImportance?: number
  maxImportance?: number
  feedbackType?: MemoryFeedback["type"]
  minFeedbackScore?: number

  // Result options
  limit?: number
  offset?: number
  includeEmbeddings?: boolean
  orderBy?: "relevance" | "recency" | "importance" | "access_count"
}

export interface MemoryCreateOptions {
  agentId: string
  type: MemoryType
  content: MemoryContent

  // Context
  context?: MemoryContext
  platformId?: string
  parentId?: string
  userId?: string

  // Initial scoring
  importance?: number
  metadata?: Record<string, any>

  // Auto-generate embedding
  generateEmbedding?: boolean
}

export interface MemoryUpdateOptions {
  content?: MemoryContent
  importance?: number
  feedback?: MemoryFeedback
  metadata?: Record<string, any>
  contextId?: string
  contextType?: string
}

export interface TemporalDecayConfig {
  // Time-based decay
  halfLife: number // Days after which importance halves
  minImportance: number // Minimum importance threshold

  // Access-based reinforcement
  accessBoost: number // Importance boost per access
  maxAccessBoost: number // Maximum total boost from access

  // Feedback-based adjustment
  feedbackMultiplier: number // How much feedback affects importance
}

export interface PlatformMemoryContext {
  platform: "twitter" | "linkedin" | "discord" | "slack"

  // Platform-specific context
  threadId?: string
  conversationId?: string
  channelId?: string
  serverId?: string

  // User interaction context
  userId?: string
  username?: string
  isReply?: boolean
  isRepost?: boolean
  isMention?: boolean

  // Content context
  tags?: string[]
  topics?: string[]
  sentiment?: "positive" | "negative" | "neutral"

  // Temporal context
  timeOfDay?: number // 0-23
  dayOfWeek?: number // 0-6

  metadata?: Record<string, any>
}

export interface MemoryRetrievalResult {
  memories: Memory[]
  totalCount: number
  hasMore: boolean
  searchMetadata?: {
    queryTime: number
    similarityScores?: number[]
    temporalBoosts?: number[]
    finalScores?: number[]
  }
}

export interface MemoryInsight {
  // Pattern recognition
  patterns: {
    mostActiveTimeOfDay?: number
    mostActiveDayOfWeek?: number
    commonTopics?: string[]
    commonUsers?: string[]
    averageEngagement?: number
  }

  // Performance metrics
  metrics: {
    totalMemories: number
    avgImportance: number
    feedbackScore: number
    recentActivity: number
  }

  // Recommendations
  recommendations?: {
    suggestedTopics?: string[]
    engagementStrategy?: string
    contentGaps?: string[]
  }
}

// Social media specific memory types
export interface PostMemory extends Memory {
  type: "post"
  content: MemoryContent & {
    platform: string
    postUrl?: string
    engagement?: {
      likes: number
      reposts: number
      replies: number
      views?: number
    }
    performance?: {
      reach: number
      impressions: number
      engagementRate: number
    }
  }
}

export interface InteractionMemory extends Memory {
  type: "interaction"
  content: MemoryContent & {
    interactionType: "like" | "reply" | "repost" | "mention" | "dm"
    otherUserId: string
    otherUsername?: string
    sentiment?: "positive" | "negative" | "neutral"
    wasInitiatedByAgent: boolean
  }
}

export interface KnowledgeMemory extends Memory {
  type: "knowledge"
  content: MemoryContent & {
    category: string
    source?: string
    confidence: number
    lastValidated?: Date
    relatedTopics?: string[]
  }
}

export type SocialMemory = PostMemory | InteractionMemory | KnowledgeMemory
