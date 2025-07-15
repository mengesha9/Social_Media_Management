// Core memory system exports
export { MemoryAdapter } from "./MemoryAdapter"
export { EmbeddingService } from "./embedding"
export { ContextManager } from "./context"
export { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"
export { TemporalLearningService } from "./TemporalLearningService"
export { OnboardingMemoryService } from "./OnboardingMemoryService"

// Type exports
export type {
  Memory,
  MemorySearchOptions,
  MemoryCreateOptions,
  MemoryUpdateOptions,
  TemporalDecayConfig,
  PlatformMemoryContext,
  MemoryRetrievalResult,
  MemoryInsight,
  PostMemory,
  InteractionMemory,
  KnowledgeMemory,
  SocialMemory,
} from "./types"

export type { TemporalScore } from "./temporal"
export type { ContextScope } from "./context"
export type { EmbeddingConfig, EmbeddingRequest, EmbeddingResponse } from "./embedding"
