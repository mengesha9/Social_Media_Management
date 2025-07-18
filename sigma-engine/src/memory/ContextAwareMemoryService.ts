import logger from "@squib/logger"
import { MemoryAdapter } from "./MemoryAdapter"
import { Memory } from "./types"
import {
  BaseMemoryContext,
  MemoryRetrievalConfig,
  CategorizedMemories,
  StructuredMemoryContext,
  MemoryContextRequest,
  MemoryContextResponse,
  MemorySearchQueries,
  DEFAULT_MEMORY_CONFIGS,
  PlatformType,
  ActionType,
} from "./context-types"
import { TemporalLearningService } from "./TemporalLearningService"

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
   */
  async getMemoryContext(request: MemoryContextRequest): Promise<MemoryContextResponse> {
    const startTime = Date.now()
    logger.debug("Starting memory context retrieval", {
      platform: request.context.platform,
      actionType: request.context.actionType,
      agentId: request.context.agentId,
    })

    try {
      // Get multi-modal memories with categorization
      const categorizedMemories = await this.retrieveMultiModalMemories(
        request.context,
        request.config,
      )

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
          totalMemoriesRetrieved: categorizedMemories.allMemories.length,
          searchQueriesExecuted: this.calculateSearchQueriesExecuted(request.config),
          categoriesPopulated: this.countPopulatedCategories(categorizedMemories),
          retrievalTimeMs,
        },
      }

      logger.debug("Memory context retrieval completed", {
        platform: request.context.platform,
        actionType: request.context.actionType,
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
   * Multi-modal memory retrieval for enhanced content generation
   * Retrieves different types of memories and feedback to provide comprehensive context
   */
  private async retrieveMultiModalMemories(
    context: BaseMemoryContext,
    config: MemoryRetrievalConfig,
  ): Promise<CategorizedMemories> {
    try {
      const baseLimit = config.limit || 15
      const searchLimit = config.searchLimit || Math.max(3, Math.floor(baseLimit / 4))

      // Build search queries based on configuration
      const searchQueries = this.buildSearchQueries(context, config, searchLimit)

      // Execute all searches in parallel for performance
      const searchPromises = searchQueries.map(async (search) => {
        const searchContext = {
          ...context,
          query: search.query,
        }

        const result = await this.temporalService.getContextAwareMemories(
          context.agentId,
          searchContext,
          {
            limit: search.limit,
            includeRules: search.type === "constraints" || config.includeApplicableRules,
          },
        )

        return {
          type: search.type,
          memories: result.memories,
          rules: result.applicableRules,
        }
      })

      const searchResults = await Promise.all(searchPromises)

      // Categorize memories by type and content
      const categorizedMemories = await this.categorizeMemoriesByContent(searchResults, context)

      // Get applicable rules from clustering service if requested
      const applicableRules = config.includeApplicableRules
        ? await this.temporalService
            .getClusteringService()
            .getApplicableRules(context.agentId, context)
        : []

      // Merge all memories for deduplication
      const allMemories = Array.from(
        new Map(
          searchResults.flatMap((result) => result.memories).map((memory) => [memory.id, memory]),
        ).values(),
      )

      logger.debug(
        `Multi-modal memory retrieval completed for ${context.platform} ${context.actionType}`,
        {
          agentId: context.agentId,
          totalMemories: allMemories.length,
          successfulExamples: categorizedMemories.successfulExamples.length,
          constraints: categorizedMemories.constraints.length,
          topicPreferences: categorizedMemories.topicPreferences.length,
          styleGuidelines: categorizedMemories.styleGuidelines.length,
          recentActions: categorizedMemories.recentActions.length,
          contextualMemories: categorizedMemories.contextualMemories.length,
          applicableRules: applicableRules.length,
        },
      )

      return {
        ...categorizedMemories,
        applicableRules,
        allMemories,
      }
    } catch (error) {
      logger.error("Failed to retrieve multi-modal memories:", error)
      // Fallback to basic memory retrieval
      const fallbackResult = await this.temporalService.getContextAwareMemories(
        context.agentId,
        context,
        config,
      )

      return {
        successfulExamples: fallbackResult.memories,
        constraints: [],
        topicPreferences: [],
        styleGuidelines: [],
        recentActions: [],
        contextualMemories: [],
        applicableRules: fallbackResult.applicableRules,
        allMemories: fallbackResult.memories,
      }
    }
  }

  /**
   * Build search queries based on context and configuration
   */
  private buildSearchQueries(
    context: BaseMemoryContext,
    config: MemoryRetrievalConfig,
    searchLimit: number,
  ): Array<{ type: string; query: string; limit: number }> {
    const queries: Array<{ type: string; query: string; limit: number }> = []

    if (config.includeSuccessfulExamples) {
      queries.push({
        type: "successful_examples",
        query: `successful ${context.platform} ${context.actionType}s${context.topic ? ` about ${context.topic}` : ""}`,
        limit: searchLimit,
      })
    }

    if (config.includeConstraints) {
      queries.push({
        type: "constraints",
        query: `things to avoid in ${context.platform} ${context.actionType}s, user feedback about restrictions and limitations`,
        limit: searchLimit,
      })
    }

    if (config.includeRecentActions) {
      queries.push({
        type: "recent_actions",
        query: `recent ${context.platform} ${context.actionType}s${context.topic ? `, about ${context.topic}` : ""}`,
        limit: searchLimit,
      })
    }

    if (config.includeTopicPreferences) {
      queries.push({
        type: "topic_preferences",
        query: `preferred topics and themes for ${context.platform} content${context.topic ? `, topics related to ${context.topic}` : ""}`,
        limit: searchLimit,
      })
    }

    if (config.includeStyleGuidelines) {
      queries.push({
        type: "style_guidelines",
        query: `style preferences and formatting guidelines for ${context.platform} ${context.actionType}s`,
        limit: searchLimit,
      })
    }

    if (config.includeContextualMemories && context.targetContent) {
      queries.push({
        type: "contextual_memories",
        query: `feedback and examples related to: ${context.targetContent}`,
        limit: searchLimit,
      })
    }

    // If user provided specific content, add a targeted search for that
    if (context.userContent) {
      queries.push({
        type: "user_content_related",
        query: `feedback and examples related to: ${context.userContent}`,
        limit: searchLimit,
      })
    }

    return queries
  }

  /**
   * Categorize memories by their content type and feedback nature
   */
  private async categorizeMemoriesByContent(
    searchResults: Array<{
      type: string
      memories: Memory[]
      rules: any[]
    }>,
    context: BaseMemoryContext,
  ): Promise<{
    successfulExamples: Memory[]
    constraints: Memory[]
    topicPreferences: Memory[]
    styleGuidelines: Memory[]
    recentActions: Memory[]
    contextualMemories: Memory[]
  }> {
    const categorized = {
      successfulExamples: [] as Memory[],
      constraints: [] as Memory[],
      topicPreferences: [] as Memory[],
      styleGuidelines: [] as Memory[],
      recentActions: [] as Memory[],
      contextualMemories: [] as Memory[],
    }

    // Process each search result
    for (const result of searchResults) {
      // Separate pending/queued from executed memories
      const nonPendingMemories = result.memories.filter(
        (memory) => memory.metadata?.status !== "queued",
      )
      const pendingMemories = result.memories.filter(
        (memory) => memory.metadata?.status === "queued" && !memory.metadata?.executed,
      )

      // Add pending memories to recent actions
      if (pendingMemories.length > 0) {
        categorized.recentActions.push(...pendingMemories)
      }

      // Categorize non-pending memories
      for (const memory of nonPendingMemories) {
        const categories = await this.determineMemoryCategories(memory, result.type, context)

        // Add memory to appropriate categories (memories can belong to multiple categories)
        categories.forEach((category) => {
          if (
            category === "successful_examples" &&
            memory.metadata?.executed &&
            !categorized.successfulExamples.some((m) => m.id === memory.id)
          ) {
            categorized.successfulExamples.push(memory)
          } else if (
            category === "constraints" &&
            !categorized.constraints.some((m) => m.id === memory.id)
          ) {
            categorized.constraints.push(memory)
          } else if (
            category === "topic_preferences" &&
            !categorized.topicPreferences.some((m) => m.id === memory.id)
          ) {
            categorized.topicPreferences.push(memory)
          } else if (
            category === "style_guidelines" &&
            !categorized.styleGuidelines.some((m) => m.id === memory.id)
          ) {
            categorized.styleGuidelines.push(memory)
          } else if (
            category === "contextual_memories" &&
            !categorized.contextualMemories.some((m) => m.id === memory.id)
          ) {
            categorized.contextualMemories.push(memory)
          }
        })
      }
    }

    return categorized
  }

  /**
   * Determine what categories a memory belongs to based on its content and feedback
   */
  private async determineMemoryCategories(
    memory: Memory,
    searchType: string,
    context: BaseMemoryContext,
  ): Promise<string[]> {
    const categories: string[] = []

    // If memory has feedback, analyze it
    if (memory.feedback) {
      const feedbackText = memory.feedback.reason?.toLowerCase() || ""

      // Check for constraint-type feedback
      if (this.isConstraintFeedback(feedbackText)) {
        categories.push("constraints")
      }

      // Check for topic-related feedback
      if (this.isTopicFeedback(feedbackText)) {
        categories.push("topic_preferences")
      }

      // Check for style-related feedback
      if (this.isStyleFeedback(feedbackText)) {
        categories.push("style_guidelines")
      }

      // If feedback is positive and about successful content AND it's not a rejected action
      if (
        memory.metadata?.executed &&
        (memory.feedback.type === "helpful" ||
          (memory.feedback.score !== undefined && memory.feedback.score > 0))
      ) {
        categories.push("successful_examples")
      }
    }

    // If no feedback, categorize based on search type and memory metadata
    if (categories.length === 0) {
      switch (searchType) {
        case "successful_examples":
          // Only categorize as successful if the action was executed
          if (memory.metadata?.executed) {
            categories.push("successful_examples")
          }
          break
        case "constraints":
          categories.push("constraints")
          break
        case "topic_preferences":
          categories.push("topic_preferences")
          break
        case "style_guidelines":
          categories.push("style_guidelines")
          break
        case "contextual_memories":
        case "user_content_related":
          categories.push("contextual_memories")
          // User content can belong to multiple categories, but only successful if executed
          categories.push("topic_preferences")
          if (memory.metadata?.executed) {
            categories.push("successful_examples")
          }
          break
        default:
          break
      }
    }

    return categories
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
    }

    // Build successful examples section
    if (summary.hasSuccessfulExamples) {
      const examples = categorizedMemories.successfulExamples
        .slice(0, 5) // Limit to avoid overwhelming the prompt
        .map((memory) => {
          const content = this.extractMemoryContent(memory)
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
        .map((memory) => this.extractMemoryContent(memory))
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
      const constraints = categorizedMemories.constraints
        .slice(0, 10) // Constraints are crucial, allow more
        .map((memory) => {
          const feedback = memory.feedback?.reason || "Avoid this pattern"
          const content = this.extractMemoryContent(memory)
          return content ? `- ${feedback} (Example: "${content}")` : `- ${feedback}`
        })
        .join("\n")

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
          const content = this.extractMemoryContent(memory)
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
          const content = this.extractMemoryContent(memory)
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
          const content = this.extractMemoryContent(memory)
          const feedback = memory.feedback?.reason ? ` (${memory.feedback.reason})` : ""
          return `- ${content}${feedback}`
        })
        .join("\n")

      sections.push(`<contextual_memories>
Related context and examples:
${contextual}
</contextual_memories>`)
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
   * Extract content from memory for display in structured context
   */
  private extractMemoryContent(memory: Memory): string {
    return (
      memory.content.text ||
      memory.metadata?.postContent ||
      memory.metadata?.generatedContent ||
      memory.metadata?.originalContent ||
      "No content"
    )
  }

  /**
   * Check if feedback contains constraint-type instructions
   */
  private isConstraintFeedback(feedbackText: string): boolean {
    const constraintKeywords = [
      "don't",
      "do not",
      "avoid",
      "never",
      "stop",
      "quit",
      "remove",
      "exclude",
      "without",
      "no more",
      "less",
      "reduce",
      "eliminate",
      "prevent",
      "restrict",
      "refrain",
      "abstain",
      "cease",
      "discontinue",
      "skip",
      "omit",
      "drop",
    ]

    return constraintKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Check if feedback contains topic-related instructions
   */
  private isTopicFeedback(feedbackText: string): boolean {
    const topicKeywords = [
      "talk about",
      "discuss",
      "focus on",
      "mention",
      "cover",
      "address",
      "explore",
      "share about",
      "post about",
      "write about",
      "include",
      "add",
      "incorporate",
      "feature",
      "highlight",
      "emphasize",
      "concentrate on",
      "delve into",
      "touch on",
    ]

    return topicKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Check if feedback contains style-related instructions
   */
  private isStyleFeedback(feedbackText: string): boolean {
    const styleKeywords = [
      "tone",
      "style",
      "format",
      "hashtag",
      "emoji",
      "professional",
      "casual",
      "formal",
      "informal",
      "friendly",
      "serious",
      "humorous",
      "length",
      "short",
      "long",
      "structure",
      "organization",
      "voice",
      "manner",
      "approach",
      "way",
    ]

    return styleKeywords.some((keyword) => feedbackText.includes(keyword))
  }

  /**
   * Calculate how many search queries will be executed based on config
   */
  private calculateSearchQueriesExecuted(config: MemoryRetrievalConfig): number {
    let count = 0
    if (config.includeSuccessfulExamples) count++
    if (config.includeConstraints) count++
    if (config.includeRecentActions) count++
    if (config.includeTopicPreferences) count++
    if (config.includeStyleGuidelines) count++
    if (config.includeContextualMemories) count++
    return count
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
    if (memories.applicableRules.length > 0) count++
    return count
  }
}
