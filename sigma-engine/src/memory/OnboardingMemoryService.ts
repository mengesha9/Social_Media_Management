import logger from "@squib/logger"
import { MemoryAdapter } from "./MemoryAdapter"
import { TemporalLearningService } from "./TemporalLearningService"
import { AgentManager } from "../core/AgentManager"

export type OnboardingFeedbackItem = {
  id: string
  post: string
  topic: string
  selectedAdjective: string
  thought: string
  type: "post" | "reply"
  replyingTo?: string
  isRejected: boolean | null
  feedback?: string // Added missing feedback property
}

export class OnboardingMemoryService {
  private memoryAdapter: MemoryAdapter
  private temporalLearningService: TemporalLearningService


  constructor(temporalLearningService: TemporalLearningService) {
    this.memoryAdapter = new MemoryAdapter()
    this.temporalLearningService = temporalLearningService
  }

  /**
   * Process onboarding feedback by updating existing memories with feedback
   * This follows the memories.md approach of updating memories with feedback rather than creating new ones
   */
  async processFeedbackOnMemories(
    agentId: string,
    feedbackItems: OnboardingFeedbackItem[],
    characterId?: string,
  ): Promise<{
    success: boolean
    memoriesProcessed: number
    memoriesCreated: number
    error?: string
  }> {
    try {
      let memoriesProcessed = 0
      let memoriesCreated = 0

      logger.info(
        `[OnboardingMemoryService] Processing feedback for ${feedbackItems.length} items for agent ${agentId}`,
      )

      // Process each feedback item
      for (const item of feedbackItems) {
        // Only process items that have been approved or rejected
        if (item.isRejected === null) {
          continue
        }

        const isApproved = item.isRejected === false
        const isRejected = item.isRejected === true

        // Find existing memory for this post/reply
        const existingMemory = await this.findExistingMemoryForOnboardingItem(agentId, item)

        if (existingMemory) {
          // Update existing memory with feedback using TemporalLearningService
          if (isApproved) {
            await this.temporalLearningService.processFeedback(existingMemory.id, agentId, {
              type: "approval",
              userId: "system", // Onboarding feedback is system-generated
              characterId: characterId, // Enable character evolution
            })
            memoriesProcessed++
            logger.debug(
              `[OnboardingMemoryService] Processed approval feedback for memory ${existingMemory.id}`,
            )
          } else if (isRejected) {
            await this.temporalLearningService.processFeedback(existingMemory.id, agentId, {
              type: item.feedback ? "user_feedback" : "rejection",
              feedbackText: item.feedback || undefined,
              userId: "system", // Onboarding feedback is system-generated
              characterId: characterId, // Enable character evolution
            })
            memoriesProcessed++
            logger.debug(
              `[OnboardingMemoryService] Processed rejection feedback for memory ${existingMemory.id}`,
            )
          }
        } else {
          logger.warn(`[OnboardingMemoryService] No existing memory found for item ${item.id}`)
          if (isApproved) {
            // Create memory for approved post - this is a good example to learn from
            await this.memoryAdapter.createMemory({
              agentId,
              type: "post",
              content: {
                text: item.post,
              },
              importance: 2.0, // High importance for approved examples
              context: {
                platform: "twitter",
                type: "topic",
                id: `onboarding_feedback_${item.id}`,
                metadata: {
                  onboarding: true,
                  feedbackType: "approval",
                  topic: item.topic,
                },
              },
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "approval",
                topic: item.topic,
                adjective: item.selectedAdjective,
                thought: item.thought,
                postType: item.type,
                ...(item.type === "reply" && { replyingTo: item.replyingTo }),
              },
            })
            memoriesCreated++

            // Create additional memory for the positive feedback pattern
            await this.memoryAdapter.createMemory({
              agentId,
              type: "knowledge",
              content: {
                text: `User approved ${item.type}: "${item.post}" - Topic: ${item.topic}, Style: ${item.selectedAdjective}. This represents the quality and style the user wants.`,
              },
              importance: 1.8,
              context: {
                platform: "twitter",
                type: "topic",
                id: `onboarding_pattern_${item.id}`,
                metadata: {
                  onboarding: true,
                  feedbackType: "approval_pattern",
                  topic: item.topic,
                },
              },
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "approval_pattern",
                topic: item.topic,
                adjective: item.selectedAdjective,
                postType: item.type,
              },
            })
            memoriesCreated++

            logger.debug(`[OnboardingMemoryService] Created approval memories for item ${item.id}`)
          }

          if (isRejected && item.feedback) {
            // Create memory for rejected post with specific feedback
            await this.memoryAdapter.createMemory({
              agentId,
              type: "knowledge",
              content: {
                text: `User rejected ${item.type}: "${item.post}" with feedback: "${item.feedback}". Topic: ${item.topic}, Style: ${item.selectedAdjective}. Avoid similar content and patterns.`,
              },
              importance: 2.2, // Higher importance for rejection feedback
              context: {
                platform: "twitter",
                type: "topic",
                id: `onboarding_rejection_${item.id}`,
                metadata: {
                  onboarding: true,
                  feedbackType: "rejection",
                  topic: item.topic,
                  rejectionReason: item.feedback,
                },
              },
              metadata: {
                onboarding: true,
                source: "onboarding_feedback",
                feedbackType: "rejection",
                topic: item.topic,
                adjective: item.selectedAdjective,
                thought: item.thought,
                postType: item.type,
                rejectionReason: item.feedback,
                ...(item.type === "reply" && { replyingTo: item.replyingTo }),
              },
            })
            memoriesCreated++

            logger.debug(`[OnboardingMemoryService] Created rejection memory for item ${item.id}`)
          }
        }

        logger.info(
          `[OnboardingMemoryService] Processed feedback for ${memoriesProcessed} memories`,
        )
      }
      return { success: true, memoriesProcessed, memoriesCreated }
    } catch (error) {
      logger.error("[OnboardingMemoryService] Error processing feedback:", error)
      return {
        success: false,
        memoriesProcessed: 0,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Find existing memory for an onboarding item by searching for content match
   */
  private async findExistingMemoryForOnboardingItem(agentId: string, item: OnboardingFeedbackItem) {
    try {
      // First try exact text match with semantic search
      const searchResults = await this.memoryAdapter.searchMemories({
        agentId,
        query: item.post,
        type: item.type === "post" ? "post" : "interaction",
        limit: 5, // Get more results to check matches
        orderBy: "relevance",
      })

      // Check for exact text match in top results
      for (const memory of searchResults.memories) {
        if (memory.content.text === item.post) {
          logger.debug(`[OnboardingMemoryService] Found exact text match for item ${item.id}`)
          return memory
        }
      }

      // If no exact text match, try comprehensive metadata search
      const allMemories = await this.memoryAdapter.searchMemories({
        agentId,
        type: item.type === "post" ? "post" : "interaction",
        limit: 100, // Get more results to check metadata thoroughly
      })

      for (const memory of allMemories.memories) {
        const metadata = memory.metadata || {}
        const contextualData = memory.metadata?.contextualData || {}

        // Multiple matching strategies for robustness
        const strategies = [
          // Strategy 1: Direct metadata match
          metadata.source === "onboarding_generation" &&
            metadata.selectedTopic === item.topic &&
            metadata.selectedAdjective === item.selectedAdjective &&
            metadata.thought === item.thought,

          // Strategy 2: Contextual data match (from comprehensive metadata)
          contextualData.thoughtProcess === item.thought &&
            contextualData.topicContext === item.topic &&
            contextualData.adjectiveContext === item.selectedAdjective &&
            contextualData.platform === "twitter" &&
            contextualData.phase === "onboarding",

          // Strategy 3: Pattern tags match
          memory.metadata?.patternTags?.includes("onboarding") &&
            memory.metadata?.patternTags?.includes(item.topic) &&
            memory.metadata?.patternTags?.includes(item.selectedAdjective) &&
            memory.metadata?.contextualData?.thoughtProcess === item.thought,

          // Strategy 4: Action signature match
          memory.metadata?.actionSignature ===
            `${item.type}_${item.topic}_${item.selectedAdjective}_${item.post.length}`,
        ]

        // If any strategy matches, return the memory
        if (strategies.some((match) => match)) {
          logger.debug(
            `[OnboardingMemoryService] Found metadata match for item ${item.id} using strategy ${strategies.findIndex((s) => s) + 1}`,
          )
          return memory
        }
      }

      logger.warn(
        `[OnboardingMemoryService] No existing memory found for item ${item.id} (post: "${item.post.substring(0, 50)}...")`,
      )
      return null
    } catch (error) {
      logger.error(
        `[OnboardingMemoryService] Error finding existing memory for item ${item.id}:`,
        error,
      )
      return null
    }
  }

  /**
   * @deprecated Use processFeedbackOnMemories instead
   * This method violates memories.md by creating new memories from feedback
   */
  async createMemoriesFromFeedback(
    agentId: string,
    feedbackItems: OnboardingFeedbackItem[],
  ): Promise<{ success: boolean; memoriesCreated: number; error?: string }> {
    logger.warn(
      "[OnboardingMemoryService] createMemoriesFromFeedback is deprecated. Use processFeedbackOnMemories instead.",
    )

    // Redirect to the correct method
    const result = await this.processFeedbackOnMemories(agentId, feedbackItems)
    return {
      success: result.success,
      memoriesCreated: result.memoriesProcessed,
      error: result.error,
    }
  }
}
