import { MemoryContent, MemoryFeedback, MemoryContext, MemoryType } from "@squib/db"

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

  // New: Clustering and evolution metadata
  clusterId?: string // ID of the cluster this memory belongs to
  clusterMetadata?: {
    actionSignature?: string // Embedding-based signature for clustering
    contextFeatures?: Record<string, any> // Features used for clustering
    patternTags?: string[] // Tags for pattern matching
  }

  // New: Context weighting metadata
  contextWeight?: {
    recencyWeight: number // How recent this memory is
    relevanceWeight: number // How relevant to current context
    feedbackWeight: number // Weight based on feedback history
    engagementWeight: number // Weight based on user engagement
    finalWeight: number // Combined weight score
  }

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

  // Additional metadata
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
    wasInitiatedByAgent?: boolean
  }
}

export interface KnowledgeMemory extends Memory {
  type: "knowledge"
  content: MemoryContent & {
    category: string
    confidence: number
    sources?: string[]
  }
}

export type SocialMemory = PostMemory | InteractionMemory | KnowledgeMemory

export interface MemoryCluster {
  id: string
  agentId: string

  // Cluster identification
  actionSignature: string // Embedding-based signature
  contextFeatures: Record<string, any> // Features that define this cluster

  // Cluster metadata
  memoryIds: string[] // All memories in this cluster
  createdAt: Date
  updatedAt: Date

  // Pattern analysis
  feedbackPatterns: FeedbackPattern[]
  generatedRules: ActionRule[]

  // Statistics
  totalMemories: number
  averageImportance: number
  feedbackConsistency: number // 0-1 score of feedback consistency
}

export interface FeedbackPattern {
  id: string
  clusterId: string

  // Pattern identification
  feedbackType: string // "avoid_hashtags", "use_formal_tone", etc.
  pattern: string // Natural language description

  // Pattern strength
  occurrences: number // How many times this pattern appeared
  consistency: number // 0-1 score of how consistent this pattern is
  confidence: number // 0-1 confidence in this pattern

  // Pattern context
  contextConditions: Record<string, any> // When this pattern applies

  // Temporal tracking
  firstSeen: Date
  lastSeen: Date
  trend: "increasing" | "decreasing" | "stable"
}

export interface ActionRule {
  id: string
  clusterId: string

  // Rule definition
  condition: string // When this rule applies (natural language)
  action: string // What to do (natural language)
  priority: number // Rule priority (higher = more important)

  // Rule metadata
  sourcePattern: string // FeedbackPattern ID that generated this rule
  applicableContexts: string[] // Contexts where this rule applies

  // Rule effectiveness
  successRate: number // How often following this rule leads to positive feedback
  applicationsCount: number // How many times this rule has been applied

  // Temporal tracking
  createdAt: Date
  lastApplied?: Date
  isActive: boolean
}

export interface CharacterEvolutionState {
  agentId: string
  characterId: string

  // Evolution tracking
  pendingChanges: PendingCharacterChange[]
  appliedChanges: AppliedCharacterChange[]

  // Threshold tracking
  feedbackConsistencyThreshold: number // Threshold for applying changes
  timeWindowDays: number // Time window for consistency checking
  minFeedbackCount: number // Minimum feedback instances required

  // Statistics
  totalFeedbackProcessed: number
  totalChangesApplied: number
  lastEvolutionCheck: Date
}

export interface PendingCharacterChange {
  id: string

  // Change identification
  property: string // Character property to change
  currentValue: any // Current value
  suggestedValue: any // Suggested new value
  changeType: "add" | "modify" | "remove"

  // Supporting evidence
  supportingPatterns: string[] // FeedbackPattern IDs
  consistencyScore: number // 0-1 score of consistency
  confidenceScore: number // 0-1 confidence in this change

  // Temporal tracking
  firstSuggested: Date
  lastReinforced: Date
  supportingFeedbackCount: number
}

export interface AppliedCharacterChange {
  id: string

  // Change details
  property: string
  oldValue: any
  newValue: any
  changeType: "add" | "modify" | "remove"

  // Change metadata
  reason: string // Why this change was made
  supportingPatterns: string[]
  appliedAt: Date

  // Rollback information
  rollbackData: any // Data needed to rollback this change
  canRollback: boolean
}

export interface ContextWeightingConfig {
  // Weighting factors
  recencyWeight: number // How much to weight recency (0-1)
  relevanceWeight: number // How much to weight relevance (0-1)
  feedbackWeight: number // How much to weight feedback (0-1)
  engagementWeight: number // How much to weight engagement (0-1)

  // Decay parameters
  recencyDecayHalfLife: number // Days for recency to decay by half
  relevanceDecayHalfLife: number // Days for relevance to decay by half

  // Normalization
  maxWeightBoost: number // Maximum boost from weighting
  minWeightFloor: number // Minimum weight floor
}
