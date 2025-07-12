// Core memory system exports
export { MemoryAdapter } from "./MemoryAdapter"
export { EmbeddingService } from "./embedding"
export { ContextManager } from "./context"
export { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"

// Internal imports for factory functions
import { MemoryAdapter } from "./MemoryAdapter"
import { EmbeddingService } from "./embedding"
import { ContextManager } from "./context"
import { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"
import {
  LinkedInMemoryIntegration,
  AIContentGenerator,
  MemoryEnhancedAgentManager,
} from "./integration-examples"
import type { TemporalDecayConfig } from "./types"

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
export type {
  EmbeddingConfig,
  EmbeddingRequest,
  EmbeddingResponse,
} from "./embedding"

// Integration examples
export {
  LinkedInMemoryIntegration,
  AIContentGenerator,
  MemoryEnhancedAgentManager,
  MemoryUsageExamples,
  USAGE_EXAMPLES,
} from "./integration-examples"

/**
 * Create a complete memory system instance for an agent
 */
export function createMemorySystem(
  agentId: string,
  config?: {
    embedding?: Partial<import("./embedding").EmbeddingConfig>
    temporalDecay?: Partial<TemporalDecayConfig>
  }
) {
  const embeddingService = new EmbeddingService(config?.embedding)
  const memoryAdapter = new MemoryAdapter(
    embeddingService,
    config?.temporalDecay
  )
  const temporalEngine = new TemporalDecayEngine(config?.temporalDecay)
  const feedbackEngine = new FeedbackLearningEngine()

  return {
    memoryAdapter,
    embeddingService,
    temporalEngine,
    feedbackEngine,
    contextManager: ContextManager,

    // Integration helpers
    linkedinIntegration: new LinkedInMemoryIntegration(agentId),
    contentGenerator: new AIContentGenerator(),
    agentManager: new MemoryEnhancedAgentManager(agentId),
  }
}

/**
 * Quick setup for basic memory functionality
 */
export function createBasicMemory(agentId: string) {
  return {
    adapter: new MemoryAdapter(),
    context: ContextManager,
  }
}

export default {
  MemoryAdapter,
  EmbeddingService,
  ContextManager,
  TemporalDecayEngine,
  FeedbackLearningEngine,
  createMemorySystem,
  createBasicMemory,
}
