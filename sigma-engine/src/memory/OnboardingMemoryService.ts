import logger from "@squib/logger"
import { MemoryAdapter } from "./MemoryAdapter"
import { TemporalLearningService } from "./TemporalLearningService"

export type OnboardingFeedbackItem = {
  id: string
  type: "post" | "reply"
  post: string
  replyingTo?: string
  thought: string
  selectedAdjective: string
  topic: string
  isRejected: boolean | null
  feedback: string | null
}

export class OnboardingMemoryService {
  private memoryAdapter: MemoryAdapter
  private temporalLearningService: TemporalLearningService

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
    this.temporalLearningService = new TemporalLearningService()
  }

  /**
   * Process onboarding feedback by updating existing memories with feedback
   * This follows the memories.md approach of updating memories with feedback rather than creating new ones
   */
  async processFeedbackOnMemories(
    agentId: string,
    feedbackItems: OnboardingFeedbackItem[],
    characterId?: string,
  ): Promise<{ success: boolean; memoriesProcessed: number; error?: string }> {
    try {
      let memoriesProcessed = 0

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
            logger.debug(`[OnboardingMemoryService] Processed approval feedback for memory ${existingMemory.id}`)
          } else if (isRejected) {
            await this.temporalLearningService.processFeedback(existingMemory.id, agentId, {
              type: item.feedback ? "user_feedback" : "rejection",
              feedbackText: item.feedback || undefined,
              userId: "system", // Onboarding feedback is system-generated
              characterId: characterId, // Enable character evolution
            })
            memoriesProcessed++
            logger.debug(`[OnboardingMemoryService] Processed rejection feedback for memory ${existingMemory.id}`)
          }
        } else {
          logger.warn(`[OnboardingMemoryService] No existing memory found for item ${item.id}`)
        }
      }

      logger.info(
        `[OnboardingMemoryService] Processed feedback for ${memoriesProcessed} memories`,
      )
      return { success: true, memoriesProcessed }
    } catch (error) {
      logger.error("[OnboardingMemoryService] Error processing feedback:", error)
      return {
        success: false,
        memoriesProcessed: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Find existing memory for an onboarding item by searching for content match
   */
  private async findExistingMemoryForOnboardingItem(
    agentId: string,
    item: OnboardingFeedbackItem,
  ) {
    try {
      // Search for existing memory with matching content
      const searchResults = await this.memoryAdapter.searchMemories({
        agentId,
        query: item.post,
        type: item.type === "post" ? "post" : "interaction",
        limit: 1,
        orderBy: "relevance",
      })

      if (searchResults.memories.length > 0) {
        const memory = searchResults.memories[0]
        
        // Verify this is actually the same content (not just similar)
        if (memory.content.text === item.post) {
          return memory
        }
      }

      // If no exact match found, try searching by metadata
      const allMemories = await this.memoryAdapter.searchMemories({
        agentId,
        type: item.type === "post" ? "post" : "interaction",
        limit: 50, // Get more results to check metadata
      })

      for (const memory of allMemories.memories) {
        // Check if metadata matches (this is more reliable for onboarding content)
        const metadata = memory.content.metadata || {}
        if (
          metadata.source === "onboarding_generation" &&
          metadata.selectedTopic === item.topic &&
          metadata.selectedAdjective === item.selectedAdjective &&
          metadata.thought === item.thought
        ) {
          return memory
        }
      }

      return null
    } catch (error) {
      logger.error(`[OnboardingMemoryService] Error finding existing memory for item ${item.id}:`, error)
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
