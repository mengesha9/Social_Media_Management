import { MemoryAdapter } from "./MemoryAdapter"
import { ContextManager } from "./context"
import { TemporalDecayEngine, FeedbackLearningEngine } from "./temporal"
import { Memory, MemoryCreateOptions } from "./types"
import { logger } from "../utils/logger"

/**
 * Example: Integrating memory system with LinkedIn client
 */
export class LinkedInMemoryIntegration {
  private memoryAdapter: MemoryAdapter
  private contextManager = ContextManager

  constructor(agentId: string) {
    this.memoryAdapter = new MemoryAdapter()
  }

  /**
   * Example: Store a LinkedIn post creation as memory
   */
  async storePostMemory(
    agentId: string,
    postContent: string,
    postId: string,
    engagement?: {
      likes: number
      comments: number
      shares: number
    }
  ): Promise<string> {
    // Create context for this post
    const context = ContextManager.createLinkedinConversationContext(postId, {
      platform: "linkedin",
      postType: "original",
      engagement,
      createdAt: new Date(),
    })

    const memoryOptions: MemoryCreateOptions = {
      agentId,
      type: "post",
      content: {
        text: postContent,
        metadata: {
          platform: "linkedin",
          postId,
          postUrl: `https://linkedin.com/posts/${postId}`,
          engagement,
          performance: {
            reach: engagement?.likes || 0,
            impressions: (engagement?.likes || 0) * 10, // Estimate
            engagementRate: engagement
              ? (engagement.likes + engagement.comments + engagement.shares) /
                Math.max(engagement.likes * 10, 1)
              : 0,
          },
        },
      },
      context: {
        id: context.contextId,
        platform: "linkedin",
        type: context.contextType as
          | "thread"
          | "conversation"
          | "user_interaction"
          | "post_chain"
          | "topic"
          | "event",
        metadata: context.metadata,
      },
      importance: 1.0, // Will be adjusted based on engagement
      generateEmbedding: true,
    }

    const memoryId = await this.memoryAdapter.createMemory(memoryOptions)

    logger.info("Stored LinkedIn post memory:", {
      memoryId,
      postId,
      engagement,
    })

    return memoryId
  }

  /**
   * Example: Store user interaction memory
   */
  async storeInteractionMemory(
    agentId: string,
    interaction: {
      type: "like" | "comment" | "share" | "mention"
      fromUserId: string
      fromUsername: string
      content?: string
      postId: string
      sentiment?: "positive" | "negative" | "neutral"
    }
  ): Promise<string> {
    const context = ContextManager.createUserInteractionContext(
      interaction.fromUserId,
      "linkedin",
      {
        interactionType: interaction.type,
        postId: interaction.postId,
        username: interaction.fromUsername,
        sentiment: interaction.sentiment,
      }
    )

    const memoryOptions: MemoryCreateOptions = {
      agentId,
      type: "interaction",
      content: {
        text:
          interaction.content ||
          `User ${interaction.fromUsername} ${interaction.type}d a post`,
        metadata: {
          interactionType: interaction.type,
          otherUserId: interaction.fromUserId,
          otherUsername: interaction.fromUsername,
          sentiment: interaction.sentiment,
          wasInitiatedByAgent: false,
          platform: "linkedin",
        },
      },
      context: {
        id: context.contextId,
        platform: "linkedin",
        type: context.contextType as
          | "thread"
          | "conversation"
          | "user_interaction"
          | "post_chain"
          | "topic"
          | "event",
        metadata: context.metadata,
      },
      userId: interaction.fromUserId,
      platformId: interaction.postId,
      importance: interaction.type === "comment" ? 1.3 : 1.0, // Comments are more valuable
      generateEmbedding: true,
    }

    return await this.memoryAdapter.createMemory(memoryOptions)
  }

  /**
   * Example: Get memories for content generation context
   */
  async getContentGenerationContext(
    agentId: string,
    topic?: string,
    platform = "linkedin"
  ): Promise<{
    recentPosts: Memory[]
    successfulContent: Memory[]
    userInteractions: Memory[]
    relevantKnowledge: Memory[]
  }> {
    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    // Get recent posts to avoid repetition
    const recentPosts = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      createdAfter: oneWeekAgo,
      orderBy: "recency",
      limit: 10,
    })

    // Get successful content (high engagement or positive feedback)
    const successfulContent = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      minImportance: 1.5, // Above average importance
      orderBy: "importance",
      limit: 5,
    })

    // Get recent user interactions for context
    const userInteractions = await this.memoryAdapter.searchMemories({
      agentId,
      type: "interaction",
      createdAfter: oneWeekAgo,
      orderBy: "recency",
      limit: 15,
    })

    // Get relevant knowledge if topic is specified
    let relevantKnowledge: Memory[] = []
    if (topic) {
      const knowledgeResult = await this.memoryAdapter.searchMemories({
        agentId,
        type: "knowledge",
        query: topic,
        orderBy: "relevance",
        limit: 5,
      })
      relevantKnowledge = knowledgeResult.memories
    }

    return {
      recentPosts: recentPosts.memories,
      successfulContent: successfulContent.memories,
      userInteractions: userInteractions.memories,
      relevantKnowledge,
    }
  }

  /**
   * Example: Update post memory with engagement data
   */
  async updatePostEngagement(
    agentId: string,
    postId: string,
    engagement: {
      likes: number
      comments: number
      shares: number
      views?: number
    }
  ): Promise<void> {
    // Find the memory for this post
    const postMemories = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      query: postId,
      limit: 1,
    })

    if (postMemories.memories.length === 0) {
      logger.warn("No memory found for post:", postId)
      return
    }

    const memory = postMemories.memories[0]

    // Calculate new importance based on engagement
    const totalEngagement =
      engagement.likes + engagement.comments + engagement.shares
    const newImportance = Math.min(3.0, 1.0 + totalEngagement / 100) // Cap at 3.0

    // Update memory with new engagement data
    await this.memoryAdapter.updateMemory(memory.id, agentId, {
      importance: newImportance,
      metadata: {
        ...memory.metadata,
        engagement,
        lastEngagementUpdate: new Date(),
      },
    })

    logger.info("Updated post memory with engagement:", {
      postId,
      engagement,
      newImportance,
    })
  }
}

/**
 * Example: AI Content Generation with Memory Context
 */
export class AIContentGenerator {
  private memoryAdapter: MemoryAdapter
  private temporalEngine: TemporalDecayEngine
  private feedbackEngine: FeedbackLearningEngine

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
    this.temporalEngine = new TemporalDecayEngine()
    this.feedbackEngine = new FeedbackLearningEngine()
  }

  /**
   * Example: Generate LinkedIn post with memory context
   */
  async generateLinkedInPost(
    agentId: string,
    topic: string,
    options?: {
      audience?: "professional" | "casual" | "technical"
      length?: "short" | "medium" | "long"
      includeCallToAction?: boolean
    }
  ): Promise<{
    content: string
    context: {
      relevantMemories: Memory[]
      avoidedTopics: string[]
      styleLearnings: string[]
    }
  }> {
    // Get memory context
    const memoryContext = await this.getMemoryContext(
      agentId,
      topic,
      "linkedin"
    )

    // Analyze recent content to avoid repetition
    const recentTopics = this.extractRecentTopics(memoryContext.recentPosts)

    // Get successful content patterns
    const successPatterns = this.analyzeSuccessPatterns(
      memoryContext.successfulContent
    )

    // Get user interaction insights
    const audienceInsights = this.analyzeAudienceEngagement(
      memoryContext.userInteractions
    )

    // TODO: Integrate with actual LLM for content generation
    // This is a placeholder showing how memory context would be used
    const content = this.generateContentPlaceholder(topic, {
      recentTopics,
      successPatterns,
      audienceInsights,
      options,
    })

    return {
      content,
      context: {
        relevantMemories: [
          ...memoryContext.recentPosts,
          ...memoryContext.successfulContent,
          ...memoryContext.relevantKnowledge,
        ],
        avoidedTopics: recentTopics,
        styleLearnings: successPatterns.map((p) => p.pattern),
      },
    }
  }

  /**
   * Example: Get comprehensive memory context for content generation
   */
  private async getMemoryContext(
    agentId: string,
    topic: string,
    platform: string
  ): Promise<{
    recentPosts: Memory[]
    successfulContent: Memory[]
    userInteractions: Memory[]
    relevantKnowledge: Memory[]
    topicHistory: Memory[]
  }> {
    const now = new Date()
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    // Get recent posts to avoid repetition
    const recentPosts = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      createdAfter: oneWeekAgo,
      orderBy: "recency",
      limit: 10,
    })

    // Get successful content patterns
    const successfulContent = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      minImportance: 1.5,
      createdAfter: oneMonthAgo,
      orderBy: "importance",
      limit: 8,
    })

    // Get user interactions for audience insights
    const userInteractions = await this.memoryAdapter.searchMemories({
      agentId,
      type: "interaction",
      createdAfter: oneWeekAgo,
      orderBy: "recency",
      limit: 20,
    })

    // Get relevant knowledge
    const relevantKnowledge = await this.memoryAdapter.searchMemories({
      agentId,
      type: "knowledge",
      query: topic,
      orderBy: "relevance",
      limit: 5,
    })

    // Get topic history
    const topicHistory = await this.memoryAdapter.searchMemories({
      agentId,
      query: topic,
      createdAfter: oneMonthAgo,
      orderBy: "relevance",
      limit: 10,
    })

    return {
      recentPosts: recentPosts.memories,
      successfulContent: successfulContent.memories,
      userInteractions: userInteractions.memories,
      relevantKnowledge: relevantKnowledge.memories,
      topicHistory: topicHistory.memories,
    }
  }

  /**
   * Extract topics from recent posts to avoid repetition
   */
  private extractRecentTopics(recentPosts: Memory[]): string[] {
    const topics: string[] = []

    for (const post of recentPosts) {
      // Extract topics from metadata or content
      if (post.metadata?.topics) {
        topics.push(...post.metadata.topics)
      }

      // Simple keyword extraction from content
      const content = post.content.text.toLowerCase()
      const keywords = content.match(/\b\w{4,}\b/g) || []
      topics.push(...keywords.slice(0, 3)) // Take first 3 keywords
    }

    // Return unique topics
    return [...new Set(topics)]
  }

  /**
   * Analyze patterns from successful content
   */
  private analyzeSuccessPatterns(successfulContent: Memory[]): Array<{
    pattern: string
    importance: number
    examples: string[]
  }> {
    const patterns: Array<{
      pattern: string
      importance: number
      examples: string[]
    }> = []

    // Analyze engagement patterns
    const highEngagementPosts = successfulContent.filter(
      (post) => post.metadata?.engagement?.likes > 50
    )

    if (highEngagementPosts.length > 0) {
      patterns.push({
        pattern: "High engagement posts tend to be more conversational",
        importance: 1.2,
        examples: highEngagementPosts
          .slice(0, 2)
          .map((p) => p.content.text.slice(0, 100)),
      })
    }

    // Analyze content length patterns
    const shortPosts = successfulContent.filter(
      (post) => post.content.text.length < 200
    )
    const longPosts = successfulContent.filter(
      (post) => post.content.text.length > 500
    )

    if (shortPosts.length > longPosts.length) {
      patterns.push({
        pattern: "Shorter posts perform better for this audience",
        importance: 1.1,
        examples: shortPosts.slice(0, 2).map((p) => p.content.text),
      })
    }

    return patterns
  }

  /**
   * Analyze audience engagement patterns
   */
  private analyzeAudienceEngagement(interactions: Memory[]): {
    preferredTopics: string[]
    engagementTimes: number[]
    sentimentDistribution: Record<string, number>
  } {
    const topicCounts: Record<string, number> = {}
    const times: number[] = []
    const sentiments: Record<string, number> = {
      positive: 0,
      negative: 0,
      neutral: 0,
    }

    for (const interaction of interactions) {
      // Extract topics from interaction metadata
      if (interaction.metadata?.topics) {
        for (const topic of interaction.metadata.topics) {
          topicCounts[topic] = (topicCounts[topic] || 0) + 1
        }
      }

      // Extract engagement times
      const hour = interaction.createdAt.getHours()
      times.push(hour)

      // Count sentiment
      const sentiment = interaction.metadata?.sentiment || "neutral"
      sentiments[sentiment] = (sentiments[sentiment] || 0) + 1
    }

    // Get top topics
    const preferredTopics = Object.entries(topicCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([topic]) => topic)

    return {
      preferredTopics,
      engagementTimes: times,
      sentimentDistribution: sentiments,
    }
  }

  /**
   * Placeholder for actual AI content generation
   * In real implementation, this would use an LLM with the memory context
   */
  private generateContentPlaceholder(
    topic: string,
    context: {
      recentTopics: string[]
      successPatterns: Array<{ pattern: string; importance: number }>
      audienceInsights: any
      options?: any
    }
  ): string {
    // This is a placeholder - real implementation would use LLM
    let content = `Exploring insights on ${topic}...`

    // Apply learned patterns
    if (
      context.successPatterns.some((p) => p.pattern.includes("conversational"))
    ) {
      content +=
        "\n\nWhat's your experience with this? I'd love to hear your thoughts!"
    }

    if (context.audienceInsights.preferredTopics.length > 0) {
      content += `\n\n#${context.audienceInsights.preferredTopics[0]}`
    }

    return content
  }

  /**
   * Example: Store generated content as memory for future learning
   */
  async storeGeneratedContent(
    agentId: string,
    content: string,
    topic: string,
    platform: string,
    generationContext: {
      relevantMemories: Memory[]
      usedPatterns: string[]
    }
  ): Promise<string> {
    const context = ContextManager.createTopicContext(topic, platform, {
      generatedContent: true,
      usedPatterns: generationContext.usedPatterns,
      sourceMemories: generationContext.relevantMemories.map((m) => m.id),
    })

    const memoryOptions: MemoryCreateOptions = {
      agentId,
      type: "post",
      content: {
        text: content,
        metadata: {
          platform,
          topic,
          generated: true,
          generationTimestamp: new Date(),
          usedPatterns: generationContext.usedPatterns,
          sourceMemoryCount: generationContext.relevantMemories.length,
        },
      },
      context: {
        id: context.contextId,
        platform: "linkedin",
        type: context.contextType as
          | "thread"
          | "conversation"
          | "user_interaction"
          | "post_chain"
          | "topic"
          | "event",
        metadata: context.metadata,
      },
      importance: 1.0, // Will be updated based on performance
      generateEmbedding: true,
    }

    return await this.memoryAdapter.createMemory(memoryOptions)
  }
}

/**
 * Example: Memory-Enhanced Agent Manager
 */
export class MemoryEnhancedAgentManager {
  private memoryAdapter: MemoryAdapter
  private contentGenerator: AIContentGenerator
  private linkedinIntegration: LinkedInMemoryIntegration

  constructor(agentId: string) {
    this.memoryAdapter = new MemoryAdapter()
    this.contentGenerator = new AIContentGenerator()
    this.linkedinIntegration = new LinkedInMemoryIntegration(agentId)
  }

  /**
   * Example: Complete workflow for LinkedIn post creation with memory
   */
  async createLinkedInPostWithMemory(
    agentId: string,
    topic: string,
    options?: {
      audience?: "professional" | "casual" | "technical"
      length?: "short" | "medium" | "long"
    }
  ): Promise<{
    content: string
    memoryId: string
    context: any
  }> {
    // Generate content using memory context
    const generation = await this.contentGenerator.generateLinkedInPost(
      agentId,
      topic,
      options
    )

    // Store the generated content as memory
    const memoryId = await this.contentGenerator.storeGeneratedContent(
      agentId,
      generation.content,
      topic,
      "linkedin",
      {
        relevantMemories: generation.context.relevantMemories,
        usedPatterns: generation.context.styleLearnings,
      }
    )

    // TODO: Actually post to LinkedIn using the LinkedIn client
    // const linkedinClient = new LinkedInClient(agentData)
    // const post = await linkedinClient.createPost({ text: generation.content })

    // Store the actual post memory (with real post ID)
    // await this.linkedinIntegration.storePostMemory(agentId, generation.content, post.id)

    return {
      content: generation.content,
      memoryId,
      context: generation.context,
    }
  }

  /**
   * Example: Process user feedback to improve future content
   */
  async processFeedbackAndLearn(
    agentId: string,
    memoryId: string,
    feedback: {
      helpful: boolean
      score: number // -1 to 1
      reason?: string
    }
  ): Promise<void> {
    const feedbackData = {
      score: feedback.score,
      type: feedback.helpful ? ("helpful" as const) : ("irrelevant" as const),
      reason: feedback.reason,
      userId: "system", // Could be actual user ID
      timestamp: new Date(),
    }

    await this.memoryAdapter.updateMemory(memoryId, agentId, {
      feedback: feedbackData,
    })

    logger.info("Processed user feedback for memory:", {
      memoryId,
      feedback: feedbackData,
    })
  }

  /**
   * Example: Get insights for agent performance improvement
   */
  async getAgentInsights(agentId: string): Promise<{
    memoryStats: any
    contentPerformance: any
    improvementSuggestions: string[]
  }> {
    // Get memory insights
    const memoryInsights = await this.memoryAdapter.getMemoryInsights(agentId)

    // Get recent content performance
    const recentPosts = await this.memoryAdapter.searchMemories({
      agentId,
      type: "post",
      createdAfter: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      orderBy: "recency",
      limit: 20,
    })

    const avgEngagement =
      recentPosts.memories
        .filter((p) => p.metadata?.engagement)
        .reduce((sum, p) => {
          const eng = p.metadata?.engagement
          return (
            sum + (eng?.likes || 0) + (eng?.comments || 0) + (eng?.shares || 0)
          )
        }, 0) / Math.max(recentPosts.memories.length, 1)

    const improvementSuggestions: string[] = []

    if (avgEngagement < 10) {
      improvementSuggestions.push(
        "Consider posting more engaging content - current average engagement is low"
      )
    }

    if (memoryInsights.metrics.feedbackScore < 0) {
      improvementSuggestions.push(
        "Focus on content relevance - feedback indicates content may not be meeting audience needs"
      )
    }

    return {
      memoryStats: memoryInsights,
      contentPerformance: {
        averageEngagement: avgEngagement,
        totalPosts: recentPosts.memories.length,
        engagementTrend: "stable", // Could calculate actual trend
      },
      improvementSuggestions,
    }
  }
}

// Export usage examples
export const MemoryUsageExamples = {
  LinkedInMemoryIntegration,
  AIContentGenerator,
  MemoryEnhancedAgentManager,
}

// Example usage documentation
export const USAGE_EXAMPLES = `
## Memory System Usage Examples

### 1. Basic Memory Storage
\`\`\`typescript
const memoryAdapter = new MemoryAdapter()

// Store a LinkedIn post
const memoryId = await memoryAdapter.createMemory({
  agentId: "agent-123",
  type: "post",
  content: {
    text: "Just shared insights about AI development...",
    metadata: { platform: "linkedin", engagement: { likes: 15 } }
  },
  context: ContextManager.createLinkedinConversationContext("post-456"),
  generateEmbedding: true
})
\`\`\`

### 2. Semantic Search
\`\`\`typescript
// Find relevant memories for content generation
const memories = await memoryAdapter.searchMemories({
  agentId: "agent-123",
  query: "artificial intelligence trends",
  type: "knowledge",
  orderBy: "relevance",
  limit: 5
})
\`\`\`

### 3. Content Generation with Memory Context
\`\`\`typescript
const generator = new AIContentGenerator()

const result = await generator.generateLinkedInPost(
  "agent-123",
  "machine learning",
  { audience: "professional", length: "medium" }
)

console.log("Generated content:", result.content)
console.log("Used memories:", result.context.relevantMemories.length)
\`\`\`

### 4. Feedback Learning
\`\`\`typescript
// Process user feedback
await memoryAdapter.updateMemory(memoryId, "agent-123", {
  feedback: {
    score: 0.8,
    type: "helpful",
    reason: "Very relevant for current project"
  }
})
\`\`\`

### 5. Context Management
\`\`\`typescript
// Create different types of contexts
const threadContext = ContextManager.createTwitterThreadContext("thread-123")
const userContext = ContextManager.createUserInteractionContext("user-456", "linkedin")
const topicContext = ContextManager.createTopicContext("AI ethics", "linkedin")
\`\`\`
`
