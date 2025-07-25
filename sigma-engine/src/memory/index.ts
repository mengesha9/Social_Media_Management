// Core memory system exports
export { MemoryAdapter } from "./MemoryAdapter"
export { EmbeddingService } from "./embedding"
export { ContextManager } from "./context"
export { TemporalLearningService } from "./TemporalLearningService"

// Type exports
export type {
  Memory,
  MemorySearchOptions,
  MemoryCreateOptions,
  MemoryUpdateOptions,
  MemoryRetrievalResult,
} from "./types"

export type { ContextScope } from "./context"
export type { EmbeddingConfig, EmbeddingRequest, EmbeddingResponse } from "./embedding"
