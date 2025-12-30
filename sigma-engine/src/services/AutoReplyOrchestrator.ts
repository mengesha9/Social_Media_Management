import { actionsTable, and, db, eq, gte, incomingRepliesTable } from "@squib/db"
import logger from "@squib/logger"
import { SigmaRuntime } from "../core/SigmaRuntime"
import { classifyReply } from "../engagement/replyClassifier"
import getAgentById from "../utils/getAgentById"
import { AutoResponseService } from "./AutoResponseService"
import { ReplyMonitoringService } from "./ReplyMonitoringService"
import { UserPreferenceTracker } from "./UserPreferenceTracker"

export class AutoReplyOrchestrator {
  private replyMonitor: ReplyMonitoringService
  private autoResponse: AutoResponseService
  private preferenceTracker: UserPreferenceTracker

  constructor() {
    this.replyMonitor = new ReplyMonitoringService()
    this.autoResponse = new AutoResponseService()
    this.preferenceTracker = new UserPreferenceTracker()
  }

  /**
   * Main orchestration method - processes auto-replies for an agent
   */
  async processAutoReplies(agentId: string, runtime?: SigmaRuntime): Promise<void> {
    try {
      logger.info(`[AutoReply] Starting auto-reply processing for agent ${agentId}`)

      // Get agent data
      const agent = await getAgentById(agentId)

      if (!agent || !agent.character) {
        logger.error(`[AutoReply] Agent or character not found: ${agentId}`)
        return
      }

      // Check if agent has reply behavior disabled
      const replyBehavior = (agent.settings?.settings as any)?.replyBehavior || "approval"
      logger.info(`[AutoReply] Agent ${agent.name} reply behavior: ${replyBehavior}`)

      if (replyBehavior === "disabled") {
        logger.info(`[AutoReply] Reply behavior disabled for agent ${agent.name}, skipping`)
        return
      }

      // 1. Monitor for new replies (requires platform clients)
      if (runtime) {
        logger.info(`[AutoReply] Monitoring platforms for new replies to agent ${agent.name}`)
        await this.monitorPlatformReplies(agentId, runtime)
      } else {
        logger.warn(
          `[AutoReply] No runtime provided for agent ${agent.name}, skipping platform monitoring`,
        )
      }

      // 2. Get unprocessed replies
      const unprocessedReplies = await db
        .select()
        .from(incomingRepliesTable)
        .where(
          and(eq(incomingRepliesTable.agentId, agentId), eq(incomingRepliesTable.processed, false)),
        )

      logger.info(
        `[AutoReply] Found ${unprocessedReplies.length} unprocessed replies for agent ${agent.name}`,
      )

      // 3. Process each reply
      for (const reply of unprocessedReplies) {
        await this.processSingleReply(reply, agent)
      }

      // 4. Execute auto-approved responses
      await this.executeAutoResponses(agentId, runtime)

      logger.info(`[AutoReply] Completed auto-reply processing for agent ${agent.name}`)
    } catch (error) {
      logger.error(`[AutoReply] Error in processAutoReplies for agent ${agentId}:`, error)
    }
  }

  /**
   * Monitor platform for new replies
   */
  private async monitorPlatformReplies(agentId: string, runtime: SigmaRuntime): Promise<void> {
    try {
      // Get platform client from runtime
      const platformClient = runtime.getPlatformClient()

      if (!platformClient) {
        logger.warn(`No platform client found for agent ${agentId}`)
        return
      }

      // Monitor based on platform type
      if (platformClient.constructor.name === "TwitterClient") {
        const twitterClient = (platformClient as any).oauthClient
        await this.replyMonitor.monitorTwitterReplies(agentId, twitterClient)
      } else if (platformClient.constructor.name === "LinkedInClient") {
        await this.replyMonitor.monitorLinkedInReplies(agentId, platformClient)
      } else if (platformClient.constructor.name === "RedditClient") {
        const redditClient = (platformClient as any).oauthClient
        await this.replyMonitor.monitorRedditComments(agentId, redditClient)
      }
    } catch (error) {
      logger.error(`Error monitoring platform replies:`, error)
    }
  }

  /**
   * Process a single incoming reply
   */
  private async processSingleReply(reply: any, agent: any): Promise<void> {
    try {
      // 0. Skip if this reply is from the agent itself (prevent self-reply loop)
      const agentTwitterUserId = agent.credentials?.data?.oauthData?.userId
      if (agentTwitterUserId && reply.authorId === agentTwitterUserId) {
        logger.debug(
          `[AutoReply] Skipping reply ${reply.platformReplyId} - authored by agent itself`,
        )
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      // 1. Check user preferences
      const shouldRespond = await this.preferenceTracker.shouldAutoRespond({
        agentId: reply.agentId,
        platformUserId: reply.authorId,
      })

      if (!shouldRespond) {
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      // 2. Get parent post content for topic similarity
      let parentPostContent: string | undefined
      if (reply.parentActionId) {
        const parentAction = await db.query.actionsTable.findFirst({
          where: eq(actionsTable.id, reply.parentActionId),
        })
        if (parentAction) {
          const parentData = parentAction.data as any
          parentPostContent =
            parentAction.type === "post"
              ? parentData.content?.text || parentData.content || ""
              : parentData.content || ""
        }
      }

      // 3. Classify reply
      const classification = await classifyReply(
        reply.replyContent,
        agent.character,
        parentPostContent,
      )

      // 4. Update moderation flags
      await db
        .update(incomingRepliesTable)
        .set({
          flaggedAsSpam: classification.isSpam,
          flaggedAsInappropriate: classification.isInappropriate,
          moderationScore: classification.moderationScore,
        })
        .where(eq(incomingRepliesTable.id, reply.id))

      // 5. Skip if inappropriate
      if (!classification.shouldAutoRespond) {
        logger.info(
          `Reply ${reply.platformReplyId} classified as inappropriate/spam/irrelevant, skipping auto-response`,
        )
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      // 6. Check minimum confidence threshold
      const minConfidence = (agent.settings?.settings as any)?.minConfidence || 0.6 // Default 0.6
      if (classification.topicSimilarity < minConfidence) {
        logger.info(
          `Reply ${reply.platformReplyId} skipped due to low confidence (similarity: ${classification.topicSimilarity.toFixed(2)}, threshold: ${minConfidence.toFixed(2)})`,
        )
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      logger.info(
        `Reply ${reply.platformReplyId} passed confidence check (similarity: ${classification.topicSimilarity.toFixed(2)}, threshold: ${minConfidence.toFixed(2)})`,
      )

      // 7. Check agent-wide daily reply cap
      const dailyCap = (agent.settings?.settings as any)?.dailyReplyCap || 50 // Default 50 replies/day
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const todayRepliesCount = await db
        .select()
        .from(incomingRepliesTable)
        .where(
          and(
            eq(incomingRepliesTable.agentId, reply.agentId),
            eq(incomingRepliesTable.responseGenerated, true),
            gte(incomingRepliesTable.createdAt, today),
          ),
        )

      if (todayRepliesCount.length >= dailyCap) {
        logger.info(
          `Reply ${reply.platformReplyId} skipped due to daily cap (${todayRepliesCount.length}/${dailyCap} replies today)`,
        )
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      logger.info(
        `Reply ${reply.platformReplyId} within daily cap (${todayRepliesCount.length}/${dailyCap} replies today)`,
      )

      // 8. Apply reply rate percentage (random sampling)
      const replyRate = (agent.settings?.settings as any)?.replyRate || 1.0 // Default 100%
      const randomRoll = Math.random()

      if (randomRoll > replyRate) {
        logger.info(
          `Reply ${reply.platformReplyId} skipped by reply rate filter (rate: ${(replyRate * 100).toFixed(0)}%, roll: ${(randomRoll * 100).toFixed(0)}%)`,
        )
        await this.markAsProcessedWithoutResponse(reply.id)
        return
      }

      logger.info(
        `Reply ${reply.platformReplyId} passed reply rate filter (rate: ${(replyRate * 100).toFixed(0)}%, roll: ${(randomRoll * 100).toFixed(0)}%)`,
      )

      // 9. Generate and create auto-response
      await this.autoResponse.generateAutoResponse(reply)

      // 10. Track interaction
      await this.preferenceTracker.trackInteraction({
        agentId: reply.agentId,
        platformUserId: reply.authorId,
        platformUsername: reply.authorUsername,
        interactionType: "reply",
      })

      logger.info(`Successfully processed reply ${reply.platformReplyId}`)
    } catch (error) {
      logger.error(`Error processing single reply ${reply.platformReplyId}:`, error)
    }
  }

  /**
   * Execute auto-approved responses via SigmaRuntime
   */
  private async executeAutoResponses(agentId: string, runtime?: SigmaRuntime): Promise<void> {
    try {
      // Get approved auto-reply actions
      const allAutoReplyActions = await db
        .select()
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, agentId),
            eq(actionsTable.type, "reply"),
            eq(actionsTable.status, "approved"),
          ),
        )

      // Filter out actions that haven't been posted yet
      const autoReplyActions = allAutoReplyActions.filter((action) => {
        const actionData = action.data as any
        return !actionData.posted
      })

      if (autoReplyActions.length === 0) {
        logger.debug(`No auto-approved responses to execute for agent ${agentId}`)
        return
      }

      logger.info(
        `Executing ${autoReplyActions.length} auto-approved responses for agent ${agentId}`,
      )

      if (!runtime) {
        logger.error(`SigmaRuntime not provided for agent ${agentId}`)
        return
      }

      // Execute each action
      for (const action of autoReplyActions) {
        try {
          await runtime.approveAction(action)
          logger.info(`Executed auto-response action ${action.id}`)
        } catch (error) {
          logger.error(`Error executing auto-response action ${action.id}:`, error)
        }
      }
    } catch (error) {
      logger.error(`Error executing auto-responses:`, error)
    }
  }

  /**
   * Mark reply as processed without generating response
   */
  private async markAsProcessedWithoutResponse(replyId: string): Promise<void> {
    await db
      .update(incomingRepliesTable)
      .set({
        processed: true,
        responseGenerated: false,
        processedAt: new Date(),
      })
      .where(eq(incomingRepliesTable.id, replyId))
  }
}
