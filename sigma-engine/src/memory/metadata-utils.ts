import {
  BaseActionMetadata,
  TwitterActionMetadata,
  LinkedInActionMetadata,
  TwitterInteractionMetadata,
  PlatformType,
} from "./context-types"
import { MemoryAction } from "@squib/db"

/**
 * Creates base metadata that all actions should have
 */
export function createBaseActionMetadata(params: {
  platform: PlatformType
  actionType: MemoryAction
  agentId: string
  characterId?: string
  status: "queued" | "executed" | "rejected" | "failed"
  thought?: string
  reasoning?: string
  contentLength?: number
  selectedTopic?: string
  selectedAdjective?: string
  userProvidedContent?: string
  memoryContextSize: number
  rulesApplied?: string[]
  avoidedPatterns?: string[]
  appliedRulesCount?: number
  recentActionsCount?: number
  constraintsCount?: number
  topicPreferencesCount?: number
  styleGuidelinesCount?: number
  successfulExamplesCount?: number
}): BaseActionMetadata {
  return {
    platform: params.platform,
    actionType: params.actionType,
    agentId: params.agentId,
    characterId: params.characterId,
    status: params.status,
    queuedAt: new Date().toISOString(),
    decisionMade: true,
    thought: params.thought,
    reasoning: params.reasoning,
    contentLength: params.contentLength,
    selectedTopic: params.selectedTopic,
    selectedAdjective: params.selectedAdjective,
    userProvidedContent: params.userProvidedContent,
    memoryContextSize: params.memoryContextSize,
    rulesApplied: params.rulesApplied || [],
    avoidedPatterns: params.avoidedPatterns || [],
    appliedRulesCount: params.appliedRulesCount || 0,
    recentActionsCount: params.recentActionsCount || 0,
    constraintsCount: params.constraintsCount || 0,
    topicPreferencesCount: params.topicPreferencesCount || 0,
    styleGuidelinesCount: params.styleGuidelinesCount || 0,
    successfulExamplesCount: params.successfulExamplesCount || 0,
  }
}

/**
 * Creates Twitter post-specific metadata
 */
export function createTwitterPostMetadata(params: {
  agentId: string
  characterId?: string
  status: "queued" | "executed" | "rejected" | "failed"
  thought: string
  post: string
  selectedTopic?: string
  selectedAdjective?: string
  userProvidedContent?: string
  memoryContextSize: number
  rulesApplied?: string[]
  avoidedPatterns?: string[]
  appliedRulesCount?: number
  recentActionsCount?: number
  constraintsCount?: number
  topicPreferencesCount?: number
  styleGuidelinesCount?: number
  successfulExamplesCount?: number
  postBehavior?: "auto" | "approval" | "disabled"
  retryCount?: number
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
  tweetId?: string
  tweetUrl?: string
  imageIds?: string[]
  imageData?: Array<{
    imageId: string
    summary: any
  }>
}): TwitterActionMetadata {
  const baseMetadata = createBaseActionMetadata({
    platform: "twitter",
    actionType: "post",
    agentId: params.agentId,
    characterId: params.characterId,
    status: params.status,
    thought: params.thought,
    contentLength: params.post.length,
    selectedTopic: params.selectedTopic,
    selectedAdjective: params.selectedAdjective,
    userProvidedContent: params.userProvidedContent,
    memoryContextSize: params.memoryContextSize,
    rulesApplied: params.rulesApplied,
    avoidedPatterns: params.avoidedPatterns,
    appliedRulesCount: params.appliedRulesCount,
    recentActionsCount: params.recentActionsCount,
    constraintsCount: params.constraintsCount,
    topicPreferencesCount: params.topicPreferencesCount,
    styleGuidelinesCount: params.styleGuidelinesCount,
    successfulExamplesCount: params.successfulExamplesCount,
  })

  return {
    ...baseMetadata,
    platform: "twitter",
    tweetId: params.tweetId,
    tweetUrl: params.tweetUrl,
    postBehavior: params.postBehavior,
    retryCount: params.retryCount,
    finalLength: params.post.length,
    variations: params.variations,
    originalVersion: params.originalVersion,
    imageIds: params.imageIds,
    imageData: params.imageData,
    platformSpecific: {
      postContent: params.post,
      generatedAt: new Date().toISOString(),
      hasImages: (params.imageIds?.length ?? 0) > 0,
    },
  }
}

/**
 * Creates LinkedIn post-specific metadata
 */
export function createLinkedInPostMetadata(params: {
  agentId: string
  characterId?: string
  status: "queued" | "executed" | "rejected" | "failed"
  thought: string
  post: string
  selectedTopic?: string
  selectedAdjective?: string
  userProvidedContent?: string
  memoryContextSize: number
  rulesApplied?: string[]
  avoidedPatterns?: string[]
  appliedRulesCount?: number
  recentActionsCount?: number
  constraintsCount?: number
  topicPreferencesCount?: number
  styleGuidelinesCount?: number
  successfulExamplesCount?: number
  postId?: string
  postUrl?: string
  isDraft?: boolean
  visibility?: "public" | "connections" | "logged-in"
  contentType?: "article" | "post" | "image" | "video"
  variations?: Array<{
    post: string
    thought: string
    style?: string
    objectives?: string[]
    lengthType?: "shorter" | "standard" | "longer"
  }>
}): LinkedInActionMetadata {
  const baseMetadata = createBaseActionMetadata({
    platform: "linkedin",
    actionType: "post",
    agentId: params.agentId,
    characterId: params.characterId,
    status: params.status,
    thought: params.thought,
    contentLength: params.post.length,
    selectedTopic: params.selectedTopic,
    selectedAdjective: params.selectedAdjective,
    userProvidedContent: params.userProvidedContent,
    memoryContextSize: params.memoryContextSize,
    rulesApplied: params.rulesApplied,
    avoidedPatterns: params.avoidedPatterns,
    appliedRulesCount: params.appliedRulesCount,
    recentActionsCount: params.recentActionsCount,
    constraintsCount: params.constraintsCount,
    topicPreferencesCount: params.topicPreferencesCount,
    styleGuidelinesCount: params.styleGuidelinesCount,
    successfulExamplesCount: params.successfulExamplesCount,
  })

  return {
    ...baseMetadata,
    platform: "linkedin",
    postId: params.postId,
    postUrl: params.postUrl,
    isDraft: params.isDraft,
    visibility: params.visibility,
    contentType: params.contentType,
    platformSpecific: {
      postContent: params.post,
      generatedAt: new Date().toISOString(),
      variations: params.variations,
    },
  }
}

/**
 * Creates Twitter interaction-specific metadata
 */
export function createTwitterInteractionMetadata(params: {
  agentId: string
  characterId?: string
  actionType: "like" | "reply" | "repost" | "quote"
  status: "queued" | "executed" | "rejected" | "failed"
  targetTweetId: string
  targetTweetContent: string
  targetTweetAuthor: string
  score: number
  priority: number
  reasoning: string
  generatedContent?: string
  memoryContextSize: number
  rulesApplied?: string[]
  avoidedPatterns?: string[]
  appliedRulesCount?: number
  recentActionsCount?: number
  constraintsCount?: number
  topicPreferencesCount?: number
  styleGuidelinesCount?: number
  successfulExamplesCount?: number
  rateLimitStatus?: {
    count: number
    limit: number
    resetAt: string
  }
}): TwitterInteractionMetadata {
  const baseMetadata = createBaseActionMetadata({
    platform: "twitter",
    actionType: params.actionType,
    agentId: params.agentId,
    characterId: params.characterId,
    status: params.status,
    reasoning: params.reasoning,
    contentLength: params.generatedContent?.length,
    memoryContextSize: params.memoryContextSize,
    rulesApplied: params.rulesApplied,
    avoidedPatterns: params.avoidedPatterns,
    appliedRulesCount: params.appliedRulesCount,
    recentActionsCount: params.recentActionsCount,
    constraintsCount: params.constraintsCount,
    topicPreferencesCount: params.topicPreferencesCount,
    styleGuidelinesCount: params.styleGuidelinesCount,
    successfulExamplesCount: params.successfulExamplesCount,
  })

  return {
    ...baseMetadata,
    platform: "twitter",
    actionType: params.actionType,
    targetTweetId: params.targetTweetId,
    targetTweetContent: params.targetTweetContent,
    targetTweetAuthor: params.targetTweetAuthor,
    score: params.score,
    priority: params.priority,
    generatedContent: params.generatedContent,
    rateLimitStatus: params.rateLimitStatus,
    platformSpecific: {
      targetTweet: {
        id: params.targetTweetId,
        content: params.targetTweetContent,
        author: params.targetTweetAuthor,
      },
      actionScore: params.score,
      actionPriority: params.priority,
      decisionMadeAt: new Date().toISOString(),
    },
  }
}

/**
 * Update metadata when action is executed
 */
export function updateMetadataOnExecution(
  metadata: BaseActionMetadata,
  executionData?: {
    postId?: string
    postUrl?: string
    executedAt?: string
  },
): BaseActionMetadata {
  return {
    ...metadata,
    status: "executed",
    executedAt: executionData?.executedAt || new Date().toISOString(),
    platformSpecific: {
      ...metadata.platformSpecific,
      ...executionData,
    },
  }
}

/**
 * Update metadata when action is rejected
 */
export function updateMetadataOnRejection(
  metadata: BaseActionMetadata,
  rejectionReason?: string,
): BaseActionMetadata {
  return {
    ...metadata,
    status: "rejected",
    rejectedAt: new Date().toISOString(),
    platformSpecific: {
      ...metadata.platformSpecific,
      rejectionReason,
    },
  }
}

/**
 * Extract memory context metrics from categorized memories for metadata
 */
export function extractMemoryContextMetrics(categorizedMemories: {
  successfulExamples: any[]
  constraints: any[]
  topicPreferences: any[]
  styleGuidelines: any[]
  recentActions: any[]
  contextualMemories?: any[]
  applicableRules: any[]
  allMemories: any[]
}): {
  memoryContextSize: number
  appliedRulesCount: number
  recentActionsCount: number
  constraintsCount: number
  topicPreferencesCount: number
  styleGuidelinesCount: number
  successfulExamplesCount: number
} {
  return {
    memoryContextSize: categorizedMemories.allMemories.length,
    appliedRulesCount: categorizedMemories.applicableRules.length,
    recentActionsCount: categorizedMemories.recentActions.length,
    constraintsCount: categorizedMemories.constraints.length,
    topicPreferencesCount: categorizedMemories.topicPreferences.length,
    styleGuidelinesCount: categorizedMemories.styleGuidelines.length,
    successfulExamplesCount: categorizedMemories.successfulExamples.length,
  }
}

/**
 * Legacy function for backward compatibility with existing Twitter post client
 */
export function extractLegacyMemoryContextMetrics(categorizedMemories: {
  successfulExamples: any[]
  constraints: any[]
  topicPreferences: any[]
  styleGuidelines: any[]
  recentPosts: any[]
  applicableRules: any[]
  allMemories: any[]
}): {
  memoryContextSize: number
  appliedRulesCount: number
  recentActionsCount: number
  constraintsCount: number
  topicPreferencesCount: number
  styleGuidelinesCount: number
  successfulExamplesCount: number
} {
  return {
    memoryContextSize: categorizedMemories.allMemories.length,
    appliedRulesCount: categorizedMemories.applicableRules.length,
    recentActionsCount: categorizedMemories.recentPosts.length, // Note: recentPosts in legacy
    constraintsCount: categorizedMemories.constraints.length,
    topicPreferencesCount: categorizedMemories.topicPreferences.length,
    styleGuidelinesCount: categorizedMemories.styleGuidelines.length,
    successfulExamplesCount: categorizedMemories.successfulExamples.length,
  }
}
