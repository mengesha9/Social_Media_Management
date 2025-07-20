import { MemoryAdapter } from "./MemoryAdapter"
import { EmbeddingService } from "./embedding"
import { Memory, MemoryCluster, FeedbackPattern, ActionRule } from "./types"
import { MemoryFeedback } from "@squib/db"
import logger from "@squib/logger"
import callLLM from "@squib/llm"
import { z } from "zod"
import { ANTHROPIC_KEY } from "../index"

// Schema for pattern extraction LLM
const patternExtractionSchema = z.object({
  patterns: z.array(
    z.object({
      type: z.string(),
      description: z.string(),
      conditions: z.record(z.any()),
      consistency: z.number().min(0).max(1),
      confidence: z.number().min(0).max(1),
      trend: z.enum(["increasing", "decreasing", "stable"]),
    }),
  ),
  rules: z.array(
    z.object({
      condition: z.string(),
      action: z.string(),
      priority: z.number().min(1).max(10),
      contexts: z.array(z.string()),
      reasoning: z.string(),
    }),
  ),
})

export class MemoryClusteringService {
  private memoryAdapter: MemoryAdapter
  private embeddingService: EmbeddingService
  private clusters: Map<string, MemoryCluster> = new Map()
  private lastClusteringTime: Date | null = null

  constructor(memoryAdapter: MemoryAdapter, embeddingService?: EmbeddingService) {
    this.memoryAdapter = memoryAdapter
    this.embeddingService = embeddingService || new EmbeddingService()
  }

  /**
   * Process a memory for clustering - called when feedback is received
   */
  async processMemoryForClustering(memory: Memory, feedback: MemoryFeedback): Promise<void> {
    try {
      // CRITICAL FIX: Don't process rejected actions as successful patterns
      const isRejectedAction =
        memory.metadata?.status === "rejected" ||
        memory.metadata?.rejectedAt ||
        (feedback.type === "irrelevant" && feedback.reason?.toLowerCase().includes("reject"))

      if (isRejectedAction) {
        logger.debug(`Skipping clustering for rejected action memory ${memory.id}`)
        return
      }

      // Generate action signature for clustering
      const actionSignature = await this.generateActionSignature(memory)

      // Extract context features
      const contextFeatures = this.extractContextFeatures(memory)

      // Find or create cluster
      const cluster = await this.findOrCreateCluster(
        memory.agentId,
        actionSignature,
        contextFeatures,
      )

      // Add memory to cluster
      await this.addMemoryToCluster(cluster, memory)

      // Process feedback for pattern extraction
      await this.processFeedbackForPatterns(cluster, memory, feedback)

      // Update memory with cluster information
      await this.updateMemoryWithClusterInfo(memory, cluster, actionSignature, contextFeatures)

      logger.debug(`Memory ${memory.id} processed for clustering in cluster ${cluster.id}`)
    } catch (error) {
      logger.error(`Failed to process memory ${memory.id} for clustering:`, error)
    }
  }

  /**
   * Get applicable rules for a new action context
   */
  async getApplicableRules(
    agentId: string,
    context: {
      platform: string
      actionType: string
      topic?: string
      adjective?: string
      content?: string
      thought?: string
    },
  ): Promise<ActionRule[]> {
    try {
      // Generate action signature for this context
      const actionSignature = await this.generateActionSignatureFromContext(context)

      // Find similar clusters
      const similarClusters = await this.findSimilarClusters(agentId, actionSignature, context)

      // Collect rules from similar clusters
      const applicableRules: ActionRule[] = []

      for (const cluster of similarClusters) {
        const clusterRules = cluster.generatedRules.filter(
          (rule) => rule.isActive && this.isRuleApplicable(rule, context),
        )

        applicableRules.push(...clusterRules)
      }

      // Sort by priority and success rate
      applicableRules.sort((a, b) => {
        const priorityDiff = b.priority - a.priority
        if (priorityDiff !== 0) return priorityDiff
        return b.successRate - a.successRate
      })

      logger.debug(`Found ${applicableRules.length} applicable rules for context`, context)
      return applicableRules
    } catch (error) {
      logger.error("Failed to get applicable rules:", error)
      return []
    }
  }

  /**
   * Get cluster insights for an agent
   */
  async getClusterInsights(agentId: string): Promise<{
    totalClusters: number
    mostActiveCluster: MemoryCluster | null
    strongestPatterns: FeedbackPattern[]
    mostEffectiveRules: ActionRule[]
    consistencyScore: number
  }> {
    try {
      const agentClusters = Array.from(this.clusters.values()).filter(
        (cluster) => cluster.agentId === agentId,
      )

      const totalClusters = agentClusters.length

      // Find most active cluster
      const mostActiveCluster = agentClusters.reduce(
        (prev, curr) => (curr.totalMemories > prev.totalMemories ? curr : prev),
        agentClusters[0] || null,
      )

      // Get strongest patterns
      const allPatterns = agentClusters.flatMap((cluster) => cluster.feedbackPatterns)
      const strongestPatterns = allPatterns
        .filter((pattern) => pattern.confidence > 0.7)
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 5)

      // Get most effective rules
      const allRules = agentClusters.flatMap((cluster) => cluster.generatedRules)
      const mostEffectiveRules = allRules
        .filter((rule) => rule.successRate > 0.6 && rule.applicationsCount > 2)
        .sort((a, b) => b.successRate - a.successRate)
        .slice(0, 5)

      // Calculate overall consistency score
      const consistencyScore =
        agentClusters.reduce((sum, cluster) => sum + cluster.feedbackConsistency, 0) /
        Math.max(totalClusters, 1)

      return {
        totalClusters,
        mostActiveCluster,
        strongestPatterns,
        mostEffectiveRules,
        consistencyScore,
      }
    } catch (error) {
      logger.error("Failed to get cluster insights:", error)
      return {
        totalClusters: 0,
        mostActiveCluster: null,
        strongestPatterns: [],
        mostEffectiveRules: [],
        consistencyScore: 0,
      }
    }
  }

  /**
   * Generate action signature for clustering
   */
  private async generateActionSignature(memory: Memory): Promise<string> {
    const contextText = this.buildContextText(memory)

    const embedding = await this.embeddingService.generateMemoryEmbedding(contextText, {
      type: memory.type,
      platform: memory.metadata?.platform,
      userContext: "clustering",
    })

    // Convert embedding to a stable signature
    return this.embeddingToSignature(embedding.embedding)
  }

  /**
   * Generate action signature from context (for rule matching)
   */
  private async generateActionSignatureFromContext(context: {
    platform: string
    actionType: string
    topic?: string
    adjective?: string
    content?: string
    thought?: string
  }): Promise<string> {
    const contextText =
      `${context.platform} ${context.actionType} ${context.topic || ""} ${context.adjective || ""} ${context.content || ""} ${context.thought || ""}`.trim()

    const embedding = await this.embeddingService.generateMemoryEmbedding(contextText, {
      platform: context.platform as any,
      userContext: "clustering",
    })

    return this.embeddingToSignature(embedding.embedding)
  }

  /**
   * Extract context features for clustering
   */
  private extractContextFeatures(memory: Memory): Record<string, any> {
    const features: Record<string, any> = {
      platform: memory.metadata?.platform,
      actionType: memory.metadata?.actionType,
      hasHashtags: memory.content.text.includes("#"),
      hasMentions: memory.content.text.includes("@"),
      hasLinks: memory.content.text.includes("http"),
      length: memory.content.text.length,
      timeOfDay: new Date(memory.createdAt).getHours(),
      dayOfWeek: new Date(memory.createdAt).getDay(),
    }

    // Add metadata features
    if (memory.metadata) {
      features.selectedTopic = memory.metadata.selectedTopic
      features.selectedAdjective = memory.metadata.selectedAdjective
      features.characterName = memory.metadata.characterName
      features.thought = memory.metadata.thought
    }

    return features
  }

  /**
   * Find or create cluster for memory
   */
  private async findOrCreateCluster(
    agentId: string,
    actionSignature: string,
    contextFeatures: Record<string, any>,
  ): Promise<MemoryCluster> {
    // Look for existing cluster with similar signature
    const existingCluster = Array.from(this.clusters.values()).find(
      (cluster) =>
        cluster.agentId === agentId &&
        this.calculateSignatureSimilarity(cluster.actionSignature, actionSignature) > 0.8,
    )

    if (existingCluster) {
      return existingCluster
    }

    // Create new cluster
    const clusterId = crypto.randomUUID()
    const newCluster: MemoryCluster = {
      id: clusterId,
      agentId,
      actionSignature,
      contextFeatures,
      memoryIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      feedbackPatterns: [],
      generatedRules: [],
      totalMemories: 0,
      averageImportance: 0,
      feedbackConsistency: 0,
    }

    this.clusters.set(clusterId, newCluster)
    return newCluster
  }

  /**
   * Add memory to cluster
   */
  private async addMemoryToCluster(cluster: MemoryCluster, memory: Memory): Promise<void> {
    if (!cluster.memoryIds.includes(memory.id)) {
      cluster.memoryIds.push(memory.id)
      cluster.totalMemories++
      cluster.averageImportance =
        (cluster.averageImportance * (cluster.totalMemories - 1) + memory.importance) /
        cluster.totalMemories
      cluster.updatedAt = new Date()
    }
  }

  /**
   * Process feedback for pattern extraction
   */
  private async processFeedbackForPatterns(
    cluster: MemoryCluster,
    memory: Memory,
    feedback: MemoryFeedback,
  ): Promise<void> {
    try {
      // Collect recent feedback from cluster
      const recentFeedback = await this.getRecentClusterFeedback(cluster)

      // Use LLM to extract patterns
      const patterns = await this.extractPatternsWithLLM(cluster, recentFeedback, memory, feedback)

      // Update cluster patterns
      await this.updateClusterPatterns(cluster, patterns)

      // Generate rules from patterns
      await this.generateRulesFromPatterns(cluster)
    } catch (error) {
      logger.error(`Failed to process feedback for patterns in cluster ${cluster.id}:`, error)
    }
  }

  /**
   * Extract patterns using LLM
   */
  private async extractPatternsWithLLM(
    cluster: MemoryCluster,
    recentFeedback: Array<{ memory: Memory; feedback: MemoryFeedback }>,
    currentMemory: Memory,
    currentFeedback: MemoryFeedback,
  ): Promise<any> {
    try {
      const contextText = this.buildClusterContextForLLM(
        cluster,
        recentFeedback,
        currentMemory,
        currentFeedback,
      )

      const prompt = `You are analyzing user feedback patterns for an AI agent's social media actions. Your job is to identify consistent patterns and generate actionable rules.

<cluster_context>
${contextText}
</cluster_context>

<task>
Analyze the feedback patterns and identify:
1. Consistent feedback patterns across similar actions
2. Conditions that trigger specific feedback types
3. Actionable rules that could prevent negative feedback
4. Confidence levels for each pattern
5. Trends in feedback over time

Focus on patterns that are:
- Consistent across multiple instances
- Actionable (can be implemented in content generation)
- Specific to the context (not generic advice)
- Based on concrete user feedback

Generate specific rules like:
- "Avoid hashtags in LinkedIn posts about professional topics"
- "Use more formal tone when posting about technical subjects"
- "Include personal anecdotes when discussing career advice"
</task>`

      const response = await callLLM<z.infer<typeof patternExtractionSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large", // Use large model for complex analysis
        maxTokens: 2000,
        temperature: 0.3,
        zodSchema: patternExtractionSchema,
      })

      return response
    } catch (error) {
      logger.error("Failed to extract patterns with LLM:", error)
      return { patterns: [], rules: [] }
    }
  }

  /**
   * Build context text for clustering
   */
  private buildContextText(memory: Memory): string {
    const parts = [
      memory.metadata?.platform || "unknown",
      memory.metadata?.actionType || "unknown",
      memory.metadata?.selectedTopic || "",
      memory.metadata?.selectedAdjective || "",
      memory.content.text.slice(0, 200), // Truncate for efficiency
    ]

    return parts.filter(Boolean).join(" ")
  }

  /**
   * Convert embedding to stable signature
   */
  private embeddingToSignature(embedding: number[]): string {
    // Use a simple hash of the embedding for clustering
    // In production, you might want a more sophisticated approach
    const hash = embedding.reduce((acc, val, idx) => {
      return acc + val * (idx + 1)
    }, 0)

    return Math.abs(hash).toString(36)
  }

  /**
   * Calculate similarity between two signatures
   */
  private calculateSignatureSimilarity(sig1: string, sig2: string): number {
    if (sig1 === sig2) return 1.0

    // Simple string similarity - in production you'd use embedding similarity
    const maxLen = Math.max(sig1.length, sig2.length)
    const minLen = Math.min(sig1.length, sig2.length)

    let matches = 0
    for (let i = 0; i < minLen; i++) {
      if (sig1[i] === sig2[i]) matches++
    }

    return matches / maxLen
  }

  /**
   * Find similar clusters for rule matching
   */
  private async findSimilarClusters(
    agentId: string,
    actionSignature: string,
    context: any,
  ): Promise<MemoryCluster[]> {
    const agentClusters = Array.from(this.clusters.values()).filter(
      (cluster) => cluster.agentId === agentId,
    )

    const similarClusters = agentClusters.filter((cluster) => {
      const similarity = this.calculateSignatureSimilarity(cluster.actionSignature, actionSignature)
      const contextMatch = this.calculateContextSimilarity(cluster.contextFeatures, context)
      return similarity > 0.6 || contextMatch > 0.7
    })

    return similarClusters
  }

  /**
   * Calculate context similarity
   */
  private calculateContextSimilarity(
    features1: Record<string, any>,
    features2: Record<string, any>,
  ): number {
    const keys1 = Object.keys(features1)
    const keys2 = Object.keys(features2)
    const allKeys = new Set([...keys1, ...keys2])

    let matches = 0
    for (const key of allKeys) {
      if (features1[key] === features2[key]) {
        matches++
      }
    }

    return matches / allKeys.size
  }

  /**
   * Check if rule is applicable to context
   */
  private isRuleApplicable(rule: ActionRule, context: any): boolean {
    // Check if any applicable context matches
    return rule.applicableContexts.some((applicableContext) => {
      const contextParts = applicableContext.split(" ")
      return contextParts.every(
        (part) =>
          context.platform?.includes(part) ||
          context.actionType?.includes(part) ||
          context.topic?.includes(part) ||
          context.adjective?.includes(part),
      )
    })
  }

  /**
   * Get recent feedback from cluster
   */
  private async getRecentClusterFeedback(
    cluster: MemoryCluster,
  ): Promise<Array<{ memory: Memory; feedback: MemoryFeedback }>> {
    const feedbackPairs: Array<{ memory: Memory; feedback: MemoryFeedback }> = []

    // Get recent memories from cluster that have feedback
    const recentMemoryIds = cluster.memoryIds.slice(-10) // Last 10 memories

    for (const memoryId of recentMemoryIds) {
      try {
        const memory = await this.memoryAdapter.getMemory(memoryId, cluster.agentId)
        if (memory?.feedback) {
          feedbackPairs.push({ memory, feedback: memory.feedback })
        }
      } catch (error) {
        logger.warn(`Failed to get memory ${memoryId} for feedback analysis:`, error)
      }
    }

    return feedbackPairs
  }

  /**
   * Build cluster context for LLM
   */
  private buildClusterContextForLLM(
    cluster: MemoryCluster,
    recentFeedback: Array<{ memory: Memory; feedback: MemoryFeedback }>,
    currentMemory: Memory,
    currentFeedback: MemoryFeedback,
  ): string {
    const contextParts = []

    // Cluster overview
    contextParts.push(`Cluster: ${cluster.id}`)
    contextParts.push(`Platform: ${cluster.contextFeatures.platform}`)
    contextParts.push(`Action Type: ${cluster.contextFeatures.actionType}`)
    contextParts.push(`Total Memories: ${cluster.totalMemories}`)

    // Recent feedback examples
    contextParts.push("\nRecent Feedback:")
    recentFeedback.forEach((item, idx) => {
      contextParts.push(`${idx + 1}. Content: "${item.memory.content.text.slice(0, 100)}..."`)
      contextParts.push(`   Feedback: ${item.feedback.type} - "${item.feedback.reason}"`)
      contextParts.push(`   Score: ${item.feedback.score}`)
    })

    // Current feedback
    contextParts.push("\nCurrent Feedback:")
    contextParts.push(`Content: "${currentMemory.content.text.slice(0, 100)}..."`)
    contextParts.push(`Feedback: ${currentFeedback.type} - "${currentFeedback.reason}"`)
    contextParts.push(`Score: ${currentFeedback.score}`)

    // Replace any invalid UTF-16 characters with a placeholder
    return contextParts.join("\n").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, "")
  }

  /**
   * Update cluster patterns
   */
  private async updateClusterPatterns(
    cluster: MemoryCluster,
    extractedPatterns: any,
  ): Promise<void> {
    if (!extractedPatterns.patterns) return

    const now = new Date()

    for (const patternData of extractedPatterns.patterns) {
      const existingPattern = cluster.feedbackPatterns.find(
        (p) => p.feedbackType === patternData.type,
      )

      if (existingPattern) {
        // Update existing pattern
        existingPattern.occurrences++
        existingPattern.consistency = patternData.consistency
        existingPattern.confidence = patternData.confidence
        existingPattern.lastSeen = now
        existingPattern.trend = patternData.trend
      } else {
        // Create new pattern
        const newPattern: FeedbackPattern = {
          id: crypto.randomUUID(),
          clusterId: cluster.id,
          feedbackType: patternData.type,
          pattern: patternData.description,
          occurrences: 1,
          consistency: patternData.consistency,
          confidence: patternData.confidence,
          contextConditions: patternData.conditions,
          firstSeen: now,
          lastSeen: now,
          trend: patternData.trend,
        }

        cluster.feedbackPatterns.push(newPattern)
      }
    }

    // Update cluster consistency score
    cluster.feedbackConsistency =
      cluster.feedbackPatterns.reduce((sum, pattern) => sum + pattern.consistency, 0) /
      Math.max(cluster.feedbackPatterns.length, 1)
  }

  /**
   * Generate rules from patterns
   */
  private async generateRulesFromPatterns(cluster: MemoryCluster): Promise<void> {
    // Only generate rules from high-confidence patterns
    const highConfidencePatterns = cluster.feedbackPatterns.filter(
      (pattern) => pattern.confidence > 0.7 && pattern.occurrences >= 2,
    )

    for (const pattern of highConfidencePatterns) {
      const existingRule = cluster.generatedRules.find((rule) => rule.sourcePattern === pattern.id)

      if (!existingRule) {
        const newRule: ActionRule = {
          id: crypto.randomUUID(),
          clusterId: cluster.id,
          condition: `When ${pattern.contextConditions.platform} ${pattern.contextConditions.actionType}`,
          action: pattern.pattern,
          priority: Math.round(pattern.confidence * 10),
          sourcePattern: pattern.id,
          applicableContexts: [
            `${pattern.contextConditions.platform} ${pattern.contextConditions.actionType}`,
            pattern.contextConditions.topic || "",
            pattern.contextConditions.adjective || "",
          ].filter(Boolean),
          successRate: pattern.confidence,
          applicationsCount: 0,
          createdAt: new Date(),
          isActive: true,
        }

        cluster.generatedRules.push(newRule)
      }
    }
  }

  /**
   * Update memory with cluster information
   */
  private async updateMemoryWithClusterInfo(
    memory: Memory,
    cluster: MemoryCluster,
    actionSignature: string,
    contextFeatures: Record<string, any>,
  ): Promise<void> {
    try {
      await this.memoryAdapter.updateMemory(memory.id, memory.agentId, {
        metadata: {
          ...memory.metadata,
          clusterId: cluster.id,
          clusterMetadata: {
            actionSignature,
            contextFeatures,
            patternTags: cluster.feedbackPatterns.map((p) => p.feedbackType),
          },
        },
      })
    } catch (error) {
      logger.error(`Failed to update memory ${memory.id} with cluster info:`, error)
    }
  }
}
