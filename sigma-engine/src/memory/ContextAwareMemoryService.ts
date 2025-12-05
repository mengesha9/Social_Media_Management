import logger from "@squib/logger"
import {
  BaseMemoryContext,
  CategorizedMemories,
  DEFAULT_MEMORY_CONFIGS,
  MemoryContextRequest,
  MemoryContextResponse,
  MemoryRetrievalConfig,
  StructuredMemoryContext,
} from "./context-types"
import { MemoryAdapter } from "./MemoryAdapter"
import { TemporalLearningService } from "./TemporalLearningService"
import { Memory } from "./types"

/**
 * ContextAwareMemoryService
 *
 * Abstracts advanced memory fetching capabilities for use across different platform clients.
 * Provides multi-modal memory retrieval, intelligent categorization, and structured context
 * building for enhanced AI decision making.
 */
export class ContextAwareMemoryService {
  private memoryAdapter: MemoryAdapter
  private temporalService: TemporalLearningService

  constructor(temporalService: TemporalLearningService) {
    this.temporalService = temporalService
    this.memoryAdapter = temporalService.getMemoryAdapter()
  }

  /**
   * Get comprehensive memory context for content generation or decision making
   * Now uses semantic search with rich embeddings
   */
  async getMemoryContext(request: MemoryContextRequest): Promise<MemoryContextResponse> {
    const startTime = Date.now()
    logger.debug("Starting memory context retrieval", {
      platform: request.context.platform,
      actionType: request.context.actionType,
      agentId: request.context.agentId,
    })

    try {
      // Build semantic search query with all context
      const searchQuery = this.buildSemanticSearchQuery(request.context)

      // Search for relevant memories using semantic similarity
      const searchResult = await this.memoryAdapter.searchMemories({
        agentId: request.context.agentId,
        query: searchQuery,
        platform: request.context.platform,
        action: request.context.actionType,
        limit: request.config?.limit || 50,
        orderBy: "relevance",
      })

      // Independently fetch recently rejected memories so hard-negative feedback is never lost
      const rejectedResult = await this.memoryAdapter.searchMemories({
        agentId: request.context.agentId,
        action: request.context.actionType,
        platform: request.context.platform,
        status: "rejected",
        limit: request.config?.hardConstraintLimit || 25,
        orderBy: "recency",
      })

      const combinedMemories = this.mergeWithRejectedMemories(
        searchResult.memories,
        rejectedResult.memories,
      )

      // Categorize memories based on content and feedback
      const categorizedMemories = await this.categorizeMemories(combinedMemories, request.context)

      // Build structured context for LLM prompts
      const structuredContext = await this.buildEnhancedStructuredContext(
        categorizedMemories,
        request.context,
      )

      const retrievalTimeMs = Date.now() - startTime

      const response: MemoryContextResponse = {
        categorizedMemories,
        structuredContext,
        contextMetrics: {
          totalMemoriesRetrieved: combinedMemories.length,
          searchQueriesExecuted: 2, // semantic search + explicit rejected query
          categoriesPopulated: this.countPopulatedCategories(categorizedMemories),
          retrievalTimeMs,
        },
      }

      logger.debug("Memory context retrieval completed", {
        platform: request.context.platform,
        actionType: request.context.actionType,
        rejectedMemoriesAdded: rejectedResult.memories.length,
        totalMemories: response.contextMetrics.totalMemoriesRetrieved,
        timeMs: retrievalTimeMs,
      })

      return response
    } catch (error) {
      logger.error("Failed to retrieve memory context:", error)
      // Return empty context as fallback
      return {
        categorizedMemories: {
          successfulExamples: [],
          constraints: [],
          topicPreferences: [],
          styleGuidelines: [],
          recentActions: [],
          contextualMemories: [],
          documentKnowledge: [],
          applicableRules: [],
          allMemories: [],
        },
        structuredContext: {
          sections: [],
          summary: {
            hasSuccessfulExamples: false,
            hasConstraints: false,
            hasTopicPreferences: false,
            hasStyleGuidelines: false,
            hasApplicableRules: false,
            hasRecentActions: false,
            hasContextualMemories: false,
            hasDocumentKnowledge: false,
          },
        },
        contextMetrics: {
          totalMemoriesRetrieved: 0,
          searchQueriesExecuted: 0,
          categoriesPopulated: 0,
          retrievalTimeMs: Date.now() - startTime,
        },
      }
    }
  }

  /**
   * Get memory context with default configuration for a specific action type
   */
  async getDefaultMemoryContext(
    context: BaseMemoryContext,
    overrideConfig?: Partial<MemoryRetrievalConfig>,
  ): Promise<MemoryContextResponse> {
    const actionKey = `${context.platform}_${context.actionType}`
    const defaultConfig = DEFAULT_MEMORY_CONFIGS[actionKey] || DEFAULT_MEMORY_CONFIGS.twitter_post

    const finalConfig: MemoryRetrievalConfig = {
      ...defaultConfig,
      ...overrideConfig,
    }

    return this.getMemoryContext({ context, config: finalConfig })
  }

  /**
   * Combine semantic search results with explicit rejected memories, deduplicating by ID so that
   * persistent user feedback is always present in downstream categorization.
   */
  private mergeWithRejectedMemories(primary: Memory[], rejected: Memory[]): Memory[] {
    if (rejected.length === 0) {
      return primary
    }

    const merged = new Map<string, Memory>()

    for (const memory of primary) {
      merged.set(memory.id, memory)
    }

    for (const memory of rejected) {
      if (!merged.has(memory.id)) {
        merged.set(memory.id, memory)
      }
    }

    return Array.from(merged.values())
  }

  /**
   * Build enhanced structured context from categorized memories
   */
  private async buildEnhancedStructuredContext(
    categorizedMemories: CategorizedMemories,
    context: BaseMemoryContext,
  ): Promise<StructuredMemoryContext> {
    const sections: string[] = []
    const summary = {
      hasSuccessfulExamples: categorizedMemories.successfulExamples.length > 0,
      hasConstraints: categorizedMemories.constraints.length > 0,
      hasTopicPreferences: categorizedMemories.topicPreferences.length > 0,
      hasStyleGuidelines: categorizedMemories.styleGuidelines.length > 0,
      hasApplicableRules: categorizedMemories.applicableRules.length > 0,
      hasRecentActions: categorizedMemories.recentActions.length > 0,
      hasContextualMemories: categorizedMemories.contextualMemories.length > 0,
      hasDocumentKnowledge: categorizedMemories.documentKnowledge.length > 0,
    }

    // Build successful examples section
    if (summary.hasSuccessfulExamples) {
      const examples = categorizedMemories.successfulExamples
        .slice(0, 5) // Limit to avoid overwhelming the prompt
        .map((memory) => {
          const content = memory.content
          const feedback = memory.feedback?.reason ? ` (${memory.feedback.reason})` : ""
          return `- ${content}${feedback}`
        })
        .join("\n")

      sections.push(`<successful_examples>
Recent successful ${context.platform} ${context.actionType}s:
${examples}
</successful_examples>`)
    }

    // Build recent actions section
    if (summary.hasRecentActions) {
      const recentActions = categorizedMemories.recentActions
        .slice(0, 5)
        .map((memory) => memory.content)
        .filter((content) => content.length > 0)
        .join("\n")

      if (recentActions.length > 0) {
        sections.push(`<recent_actions>
Recent ${context.platform} ${context.actionType}s that are pending (Do not repeat content):
${recentActions}
</recent_actions>`)
      }
    }

    // Build constraints section
    if (summary.hasConstraints) {
      const seenConstraints = new Set<string>()
      const constraintLines: string[] = []

      for (const memory of categorizedMemories.constraints.slice(0, 10)) {
        const feedback = memory.feedback?.reason?.toUpperCase() || "AVOID THIS PATTERN"
        const keywords =
          memory.feedback?.keywords && memory.feedback.keywords.length > 0
            ? ` KEYWORDS: ${memory.feedback.keywords.join(", ")}`
            : ""
        const content = memory.content
        const line = content
          ? `- HARD AVOID: ${feedback}${keywords} (Example: "${content}")`
          : `- HARD AVOID: ${feedback}${keywords}`

        if (!seenConstraints.has(line)) {
          seenConstraints.add(line)
          constraintLines.push(line)
        }
      }

      const constraints = constraintLines.join("\n")

      sections.push(`<constraints>
 Important things to avoid in ${context.platform} ${context.actionType}s:
 ${constraints}
 </constraints>`)
    }

    // Build topic preferences section
    if (summary.hasTopicPreferences) {
      const topics = categorizedMemories.topicPreferences
        .slice(0, 8)
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Preferred topic"
          const content = memory.content
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

      sections.push(`<topic_preferences>
Preferred topics and themes for ${context.platform} ${context.actionType}s:
${topics}
</topic_preferences>`)
    }

    // Build style guidelines section
    if (summary.hasStyleGuidelines) {
      const guidelines = categorizedMemories.styleGuidelines
        .slice(0, 8)
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Style preference"
          const content = memory.content
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

      sections.push(`<style_guidelines>
Style and formatting preferences for ${context.platform} ${context.actionType}s:
${guidelines}
</style_guidelines>`)
    }

    // Build contextual memories section (for interactions)
    if (summary.hasContextualMemories) {
      const contextual = categorizedMemories.contextualMemories
        .slice(0, 6)
        .map((memory) => {
          const content = memory.content
          const feedback = memory.feedback?.reason ? ` (${memory.feedback.reason})` : ""
          return `- ${content}${feedback}`
        })
        .join("\n")

      sections.push(`<contextual_memories>
Related context and examples:
${contextual}
</contextual_memories>`)
    }

    // Build document knowledge section
    if (summary.hasDocumentKnowledge) {
      const documentKnowledge = categorizedMemories.documentKnowledge
        .slice(0, 6) // Limit document knowledge to avoid overwhelming prompt
        .map((memory) => {
          const content = memory.content
          const importance =
            memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
          const chunkType =
            memory.tags?.find((tag) => tag.startsWith("chunk_type:"))?.split(":")[1] || "context"
          const source =
            memory.tags?.find((tag) => tag.startsWith("source:"))?.split(":")[1] || "document"
          return `- [${importance.toUpperCase()}] ${content} (Source: ${source})`
        })
        .join("\n")

      sections.push(`<document_knowledge>
Relevant knowledge from uploaded documents:
${documentKnowledge}
</document_knowledge>`)
    }

    // Build applicable rules section
    if (summary.hasApplicableRules) {
      const rules = categorizedMemories.applicableRules
        .slice(0, 5)
        .map((rule) => `- ${rule.condition}: ${rule.action} (priority: ${rule.priority})`)
        .join("\n")

      sections.push(`<applicable_rules>
Learned rules for ${context.platform} ${context.actionType}s:
${rules}
</applicable_rules>`)
    }

    logger.debug(`Built enhanced structured context with ${sections.length} sections`, {
      platform: context.platform,
      actionType: context.actionType,
    })

    return { sections, summary }
  }

  /**
   * Count how many categories have memories
   */
  private countPopulatedCategories(memories: CategorizedMemories): number {
    let count = 0
    if (memories.successfulExamples.length > 0) count++
    if (memories.constraints.length > 0) count++
    if (memories.topicPreferences.length > 0) count++
    if (memories.styleGuidelines.length > 0) count++
    if (memories.recentActions.length > 0) count++
    if (memories.contextualMemories.length > 0) count++
    if (memories.documentKnowledge.length > 0) count++
    if (memories.applicableRules.length > 0) count++
    return count
  }

  /**
   * Build semantic search query that includes all relevant context
   */
  private buildSemanticSearchQuery(context: BaseMemoryContext): string {
    const parts: string[] = []

    // Add action context
    parts.push(`Action: ${context.actionType}`)
    parts.push(`Platform: ${context.platform}`)

    // Add specific context
    if (context.topic) parts.push(`Topic: ${context.topic}`)
    if (context.adjective) parts.push(`Style: ${context.adjective}`)
    if (context.userContent) parts.push(`User content: ${context.userContent}`)
    if (context.targetContent) parts.push(`Target content: ${context.targetContent}`)
    if (context.query) parts.push(`Query: ${context.query}`)

    return parts.join("\n")
  }

  /**
   * Categorize memories based on their content and feedback
   * This replaces the complex multi-modal retrieval with simple categorization
   */
  private async categorizeMemories(
    memories: Memory[],
    context: BaseMemoryContext,
  ): Promise<CategorizedMemories> {
    const categorized: CategorizedMemories = {
      successfulExamples: [],
      constraints: [],
      topicPreferences: [],
      styleGuidelines: [],
      recentActions: [],
      contextualMemories: [],
      documentKnowledge: [],
      applicableRules: [],
      allMemories: memories,
    }

    // Categorize each memory based on its content and feedback
    for (const memory of memories) {
      // Recent actions (last 7 days)
      const isRecent = Date.now() - memory.createdAt.getTime() < 7 * 24 * 60 * 60 * 1000
      if (isRecent && memory.action === context.actionType) {
        categorized.recentActions.push(memory)
      }

      // Successful examples (approved with positive feedback)
      if (memory.status === "approved" && memory.feedback?.score && memory.feedback.score > 0) {
        categorized.successfulExamples.push(memory)
      }

      // Constraints (rejected or negative feedback)
      if (memory.status === "rejected" || (memory.feedback?.score && memory.feedback.score < 0)) {
        categorized.constraints.push(memory)

        // Check if it's also a style guideline
        if (memory.feedback?.reason && this.isStyleFeedback(memory.feedback.reason)) {
          categorized.styleGuidelines.push(memory)
        }
      }

      // Topic preferences (memories with topic tags)
      if (memory.tags?.some((tag) => context.topic && tag.includes(context.topic))) {
        categorized.topicPreferences.push(memory)
      }

      // Document knowledge (memories from documents with knowledge action)
      if (memory.action === "knowledge" && memory.platform === "document") {
        categorized.documentKnowledge.push(memory)
      }

      // Contextual memories (all relevant memories)
      categorized.contextualMemories.push(memory)
    }

    return categorized
  }

  /**
   * Check if feedback is about style
   */
  private isStyleFeedback(feedbackText: string): boolean {
    const styleKeywords = [
      "tone",
      "style",
      "formal",
      "casual",
      "friendly",
      "professional",
      "voice",
      "manner",
      "approach",
      "emoji",
      "hashtag",
      "punctuation",
    ]
    const lowerText = feedbackText.toLowerCase()
    return styleKeywords.some((keyword) => lowerText.includes(keyword))
  }
}
