import logger from "@squib/logger"
import { MemoryAdapter } from "./MemoryAdapter"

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

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  /**
   * Create memories from onboarding feedback
   */
  async createMemoriesFromFeedback(
    agentId: string,
    feedbackItems: OnboardingFeedbackItem[],
  ): Promise<{ success: boolean; memoriesCreated: number; error?: string }> {
    try {
      let memoriesCreated = 0

      logger.info(
        `[OnboardingMemoryService] Creating memories from ${feedbackItems.length} feedback items for agent ${agentId}`,
      )

      // Process each feedback item
      for (const item of feedbackItems) {
        // Only create memories for items that have been approved or rejected
        if (item.isRejected === null) {
          continue
        }

        const isApproved = item.isRejected === false
        const isRejected = item.isRejected === true

        if (isApproved) {
          // Create memory for approved post - this is a good example to learn from
          await this.memoryAdapter.createMemory({
            agentId,
            type: "post",
            content: {
              text: item.post,
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "approval",
                topic: item.topic,
                adjective: item.selectedAdjective,
                thought: item.thought,
                postType: item.type,
                ...(item.type === "reply" && { replyingTo: item.replyingTo }),
              },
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
          })
          memoriesCreated++

          // Create additional memory for the positive feedback pattern
          await this.memoryAdapter.createMemory({
            agentId,
            type: "knowledge",
            content: {
              text: `User approved ${item.type}: "${item.post}" - Topic: ${item.topic}, Style: ${item.selectedAdjective}. This represents the quality and style the user wants.`,
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "approval_pattern",
                topic: item.topic,
                adjective: item.selectedAdjective,
                postType: item.type,
              },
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
              metadata: {
                source: "onboarding_feedback",
                feedbackType: "rejection",
                topic: item.topic,
                adjective: item.selectedAdjective,
                thought: item.thought,
                postType: item.type,
                rejectionReason: item.feedback,
                ...(item.type === "reply" && { replyingTo: item.replyingTo }),
              },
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
          })
          memoriesCreated++

          logger.debug(`[OnboardingMemoryService] Created rejection memory for item ${item.id}`)
        }
      }

      logger.info(
        `[OnboardingMemoryService] Created ${memoriesCreated} memories from onboarding feedback`,
      )
      return { success: true, memoriesCreated }
    } catch (error) {
      logger.error("[OnboardingMemoryService] Error creating feedback memories:", error)
      return {
        success: false,
        memoriesCreated: 0,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }
}
