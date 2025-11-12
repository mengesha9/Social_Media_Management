import { MemoryAction } from "@squib/db"
import { Memory } from "./types"

/**
 * Platform types supported by the memory system
 */
export type PlatformType = "twitter" | "linkedin" | "reddit" | "document"

/**
 * Base context for memory retrieval
 */
export interface BaseMemoryContext {
  platform: PlatformType
  actionType: MemoryAction
  agentId: string
  characterId?: string
  topic?: string
  adjective?: string
  userContent?: string
  targetContent?: string // For interactions - the content being interacted with
  query?: string // Custom search query
}

/**
 * Configuration for what types of memories to fetch
 */
export interface MemoryRetrievalConfig {
  includeSuccessfulExamples?: boolean
  includeConstraints?: boolean
  includeTopicPreferences?: boolean
  includeStyleGuidelines?: boolean
  includeRecentActions?: boolean
  includeApplicableRules?: boolean
  includeContextualMemories?: boolean
  includeDocumentKnowledge?: boolean // Include document-derived knowledge
  limit?: number
  searchLimit?: number // Limit per search type
  hardConstraintLimit?: number // Explicit limit for hard-negative (rejected) memories
}

/**
 * Categorized memory results from multi-modal retrieval
 */
export interface CategorizedMemories {
  successfulExamples: Memory[]
  constraints: Memory[]
  topicPreferences: Memory[]
  styleGuidelines: Memory[]
  recentActions: Memory[]
  contextualMemories: Memory[]
  documentKnowledge: Memory[] // Document-derived knowledge chunks
  applicableRules: any[]
  allMemories: Memory[]
}

/**
 * Enhanced structured context for LLM prompts
 */
export interface StructuredMemoryContext {
  sections: string[]
  summary: {
    hasSuccessfulExamples: boolean
    hasConstraints: boolean
    hasTopicPreferences: boolean
    hasStyleGuidelines: boolean
    hasApplicableRules: boolean
    hasRecentActions: boolean
    hasContextualMemories: boolean
    hasDocumentKnowledge: boolean
  }
}

/**
 * Memory context request combining context and configuration
 */
export interface MemoryContextRequest {
  context: BaseMemoryContext
  config: MemoryRetrievalConfig
}

/**
 * Complete memory context response
 */
export interface MemoryContextResponse {
  categorizedMemories: CategorizedMemories
  structuredContext: StructuredMemoryContext
  contextMetrics: {
    totalMemoriesRetrieved: number
    searchQueriesExecuted: number
    categoriesPopulated: number
    retrievalTimeMs: number
  }
}

/**
 * Action-specific context builders for different platforms
 */
interface ActionContextBuilder {
  buildContext(params: ActionContextParams): BaseMemoryContext
}

/**
 * Parameters for building action-specific context
 */
export interface ActionContextParams {
  platform: PlatformType
  actionType: MemoryAction
  agentId: string
  characterId?: string
  contentData?: Record<string, any>
  userInput?: string
  targetData?: Record<string, any> // For interactions
}

/**
 * Metadata schema for consistent memory storage
 */
export interface BaseActionMetadata {
  // Core identifiers
  platform: PlatformType
  actionType: MemoryAction
  agentId: string
  characterId?: string

  // Execution tracking
  status: "queued" | "executed" | "rejected" | "failed"
  queuedAt: string
  executedAt?: string
  rejectedAt?: string

  // Decision context
  decisionMade: boolean
  thought?: string
  reasoning?: string

  // Content details
  contentLength?: number
  selectedTopic?: string
  selectedAdjective?: string
  userProvidedContent?: string

  // Memory context
  memoryContextSize: number
  rulesApplied: string[]
  avoidedPatterns: string[]
  appliedRulesCount: number
  recentActionsCount: number
  constraintsCount: number
  topicPreferencesCount: number
  styleGuidelinesCount: number
  successfulExamplesCount: number

  // Platform-specific data
  platformSpecific?: Record<string, any>
}

/**
 * Twitter-specific metadata extensions
 */
interface TwitterActionMetadata extends BaseActionMetadata {
  platform: "twitter"
  tweetId?: string
  tweetUrl?: string
  postBehavior?: "auto" | "approval" | "disabled"
  retryCount?: number
  finalLength?: number
  variations?: Array<{
    post: string
    thought: string
    style?: string
    objectives?: string[]
    lengthType?: "shorter" | "standard" | "longer"
  }>
  originalVersion?: {
    post: string
    thought: string
    style: string
    objectives: string[]
  }
  imageIds?: string[]
  imageData?: Array<{
    imageId: string
    summary: any
  }>
}

/**
 * LinkedIn-specific metadata extensions
 */
interface LinkedInActionMetadata extends BaseActionMetadata {
  platform: "linkedin"
  postId?: string
  postUrl?: string
  isDraft?: boolean
  visibility?: "public" | "connections" | "logged-in"
  contentType?: "article" | "post" | "image" | "video"
}

/**
 * Twitter interaction-specific metadata
 */
interface TwitterInteractionMetadata extends BaseActionMetadata {
  platform: "twitter"
  actionType: "like" | "reply" | "repost" | "quote"
  targetTweetId: string
  targetTweetContent: string
  targetTweetAuthor: string
  score: number
  priority: number
  generatedContent?: string // For replies and quotes
  rateLimitStatus?: {
    count: number
    limit: number
    resetAt: string
  }
}

/**
 * Memory search query configuration for different action types
 */
interface MemorySearchQueries {
  successfulExamples: {
    query: string
    limit: number
  }
  constraints: {
    query: string
    limit: number
  }
  recentActions: {
    query: string
    limit: number
  }
  topicPreferences: {
    query: string
    limit: number
  }
  styleGuidelines: {
    query: string
    limit: number
  }
  contextualMemories?: {
    query: string
    limit: number
  }
}

/**
 * Default configurations for different action types
 */
export const DEFAULT_MEMORY_CONFIGS: Record<string, MemoryRetrievalConfig> = {
  twitter_post: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: true,
    includeStyleGuidelines: true,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: false,
    includeDocumentKnowledge: true, // Include document memories for post generation
    limit: 15,
    searchLimit: 5,
    hardConstraintLimit: 25,
  },
  linkedin_post: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: true,
    includeStyleGuidelines: true,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: false,
    includeDocumentKnowledge: true, // Include document memories for LinkedIn posts
    limit: 15,
    searchLimit: 5,
    hardConstraintLimit: 25,
  },
  twitter_like: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: false,
    includeStyleGuidelines: false,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: true,
    limit: 10,
    searchLimit: 3,
    hardConstraintLimit: 15,
  },
  twitter_reply: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: true,
    includeStyleGuidelines: true,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: true,
    includeDocumentKnowledge: true, // Include document memories for replies
    limit: 15,
    searchLimit: 4,
    hardConstraintLimit: 25,
  },
  twitter_repost: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: true,
    includeStyleGuidelines: false,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: true,
    limit: 10,
    searchLimit: 3,
    hardConstraintLimit: 15,
  },
  twitter_quote: {
    includeSuccessfulExamples: true,
    includeConstraints: true,
    includeTopicPreferences: true,
    includeStyleGuidelines: true,
    includeRecentActions: true,
    includeApplicableRules: true,
    includeContextualMemories: true,
    limit: 15,
    searchLimit: 4,
    hardConstraintLimit: 25,
  },
}
