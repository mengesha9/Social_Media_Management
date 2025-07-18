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
}

export class OnboardingMemoryService {
  private memoryAdapter: MemoryAdapter
  private temporalLearningService: TemporalLearningService
  private agentManager: AgentManager

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
    this.agentManager = new AgentManager()
    this.temporalLearningService = new TemporalLearningService(this.agentManager)
  }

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

        // Try to find existing memory for this item
        const existingMemories = await this.memoryAdapter.searchMemories({
          agentId,
          query: item.post,
          limit: 1,
        })

        if (existingMemories.memories.length > 0) {
          const existingMemory = existingMemories.memories[0]
          logger.info(
            `[OnboardingMemoryService] Found existing memory ${existingMemory.id} for item ${item.id}`,
          )

          // Update the memory with feedback
          await this.memoryAdapter.updateMemory(existingMemory.id, agentId, {
            feedback: {
              score: isApproved ? 1 : -1,
              type: isApproved ? "excellent" : "irrelevant",
              reason: isApproved
                ? "User approved this content during onboarding"
                : "User rejected this content during onboarding",
              timestamp: new Date(),
            },
            importance: isApproved ? 2.5 : 0.5, // Boost or reduce importance
          })

          memoriesProcessed++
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
            memoriesProcessed++

            logger.debug(`[OnboardingMemoryService] Created approval memories for item ${item.id}`)
          } else if (isRejected) {
            // Create memory for rejected post - this is what NOT to do
            await this.memoryAdapter.createMemory({
              agentId,
              type: "knowledge",
              content: {
                text: `Avoid content like: "${item.post}" - User rejected this style/approach`,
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
                },
              },
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "rejection",
                topic: item.topic,
                adjective: item.selectedAdjective,
                thought: item.thought,
                postType: item.type,
                rejectedContent: item.post,
                ...(item.type === "reply" && { replyingTo: item.replyingTo }),
              },
            })
            memoriesProcessed++

            logger.debug(`[OnboardingMemoryService] Created rejection memory for item ${item.id}`)
          }
        }
      }

      logger.info(
        `[OnboardingMemoryService] Processed feedback for ${memoriesProcessed} memories`,
      )

      return { success: true, memoriesProcessed }
    } catch (error) {
      logger.error("[OnboardingMemoryService] Failed to process feedback on memories:", error)
      return {
        success: false,
        memoriesProcessed: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  async findExistingMemoryForItem(
    agentId: string,
    item: OnboardingFeedbackItem,
  ) {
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
          memory.metadata?.actionSignature === `${item.type}_${item.topic}_${item.selectedAdjective}_${item.post.length}`,
        ]
        
        // If any strategy matches, return the memory
        if (strategies.some(match => match)) {
          logger.debug(`[OnboardingMemoryService] Found metadata match for item ${item.id} using strategy ${strategies.findIndex(s => s) + 1}`)
          return memory
        }
      }

      logger.warn(`[OnboardingMemoryService] No existing memory found for item ${item.id} (post: "${item.post.substring(0, 50)}...")`)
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
