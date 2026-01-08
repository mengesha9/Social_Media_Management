import type { FrequencyConfig } from "@squib/db"
import { agentsTable, and, db, eq, InferSelectModel, lte, scheduledPostsTable } from "@squib/db"
import logger from "@squib/logger"
import { AgentManager } from "../core/AgentManager"

export interface ScheduledPost extends InferSelectModel<typeof scheduledPostsTable> {}

export class DatabaseScheduler {
  private processingInterval: NodeJS.Timeout | null = null
  private agentManager: AgentManager
  private isRunning: boolean = false

  constructor(agentManager: AgentManager) {
    this.agentManager = agentManager
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn("DatabaseScheduler is already running")
      return
    }

    this.isRunning = true
    logger.info("Starting DatabaseScheduler...")

    // Process pending actions every 30 seconds
    this.processingInterval = setInterval(async () => {
      try {
        await this.processPendingPosts()
      } catch (error) {
        logger.error("Error processing scheduled posts:", error)
      }
    }, 30000)

    // Initialize schedules for all active agents
    await this.initializeAgentSchedules()

    logger.info("DatabaseScheduler started successfully")
  }

  async stop(): Promise<void> {
    this.isRunning = false

    if (this.processingInterval) {
      clearInterval(this.processingInterval)
      this.processingInterval = null
    }

    logger.info("DatabaseScheduler stopped")
  }

  /**
   * Create a persistent posting schedule for an agent
   */
  async createPostingSchedule(
    agentId: string,
    client: "twitter" | "linkedin",
    actionType: "post" | "reply" | "like" | "repost" | "quote",
    frequencyConfig: FrequencyConfig,
  ): Promise<string> {
    const nextScheduledAt = this.calculateNextPostTime(frequencyConfig)

    const result = await db
      .insert(scheduledPostsTable)
      .values({
        agentId,
        client,
        actionType,
        scheduledAt: nextScheduledAt,
        nextScheduledAt: nextScheduledAt,
        frequencyConfig,
        status: "pending",
        isActive: true,
      })
      .returning({ id: scheduledPostsTable.id })

    logger.info(
      `Created ${actionType} schedule for agent ${agentId}: next execution at ${nextScheduledAt.toISOString()}`,
    )

    return result[0].id
  }

  /**
   * Update posting frequency for an agent
   */
  async updatePostingFrequency(
    agentId: string,
    actionType: "post" | "reply" | "like" | "repost" | "quote",
    newFrequencyConfig: FrequencyConfig,
  ): Promise<void> {
    // Cancel existing schedules
    await db
      .update(scheduledPostsTable)
      .set({
        status: "cancelled",
        isActive: false,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(scheduledPostsTable.agentId, agentId),
          eq(scheduledPostsTable.actionType, actionType),
          eq(scheduledPostsTable.isActive, true),
        ),
      )

    // Create new schedule with updated frequency
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (agent) {
      await this.createPostingSchedule(
        agentId,
        agent.client as "twitter" | "linkedin",
        actionType,
        newFrequencyConfig,
      )
    }

    logger.info(
      `Updated ${actionType} frequency for agent ${agentId} to ${newFrequencyConfig.maxPerWeek} per week`,
    )
  }

  /**
   * Process all pending scheduled posts that are due
   */
  private async processPendingPosts(): Promise<void> {
    const now = new Date()

    const pendingPosts = await db
      .select()
      .from(scheduledPostsTable)
      .where(
        and(
          eq(scheduledPostsTable.status, "pending"),
          eq(scheduledPostsTable.isActive, true),
          lte(scheduledPostsTable.scheduledAt, now),
        ),
      )
      .limit(20) // Process in batches

    if (pendingPosts.length === 0) {
      return
    }

    logger.debug(`Processing ${pendingPosts.length} scheduled posts`)

    for (const post of pendingPosts) {
      await this.executeScheduledPost(post)
    }
  }

  /**
   * Execute a single scheduled post
   */
  private async executeScheduledPost(scheduledPost: ScheduledPost): Promise<void> {
    try {
      // Mark as executing
      await this.updatePostStatus(scheduledPost.id, "executing")

      const agentData = await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, scheduledPost.agentId),
      })

      if (agentData?.type === "engagement_only" && scheduledPost.actionType === "post") {
        logger.info(`Skipping scheduled post for engagement-only agent ${scheduledPost.agentId}`)
        await this.cancelAgentSchedules(scheduledPost.agentId)
        return
      }

      // Get the agent runtime
      const agent = this.agentManager.getAgent(scheduledPost.agentId)
      if (!agent) {
        throw new Error(`Agent ${scheduledPost.agentId} not found or not running`)
      }

      // Execute the action based on type
      let actionResult = null
      switch (scheduledPost.actionType) {
        case "post":
          actionResult = await agent.createPost("", []) // Automated post
          break
        case "reply":
          // TODO: Implement automated reply logic
          logger.warn(`Automated ${scheduledPost.actionType} not implemented yet`)
          break
        case "like":
        case "repost":
        case "quote":
          // TODO: Implement automated interaction logic
          logger.warn(`Automated ${scheduledPost.actionType} not implemented yet`)
          break
        default:
          throw new Error(`Unknown action type: ${scheduledPost.actionType}`)
      }

      // Mark as completed and schedule next execution
      await this.completeScheduledPost(scheduledPost, actionResult)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)

      // Check if this is an authentication error
      const isAuthError =
        errorMessage.includes("not authenticated") ||
        errorMessage.includes("OAuth re-authentication required") ||
        errorMessage.includes("Authentication failed")

      if (isAuthError) {
        logger.error(
          `Authentication error for agent ${scheduledPost.agentId}, cancelling schedules:`,
          errorMessage,
        )

        // Cancel all schedules for this agent since authentication is broken
        await this.cancelAgentSchedules(scheduledPost.agentId)

        // Stop the agent gracefully
        try {
          await this.agentManager.stopAgent(scheduledPost.agentId)
          logger.info(`Stopped agent ${scheduledPost.agentId} due to authentication failure`)
        } catch (stopError) {
          logger.error(`Failed to stop agent ${scheduledPost.agentId}:`, stopError)
        }
      } else {
        // For non-auth errors, just mark as failed and continue
        logger.error(`Failed to execute scheduled post ${scheduledPost.id}:`, error)
        await this.failScheduledPost(scheduledPost.id, error)
      }
    }
  }

  /**
   * Mark a scheduled post as completed and schedule the next one
   */
  private async completeScheduledPost(
    scheduledPost: ScheduledPost,
    actionResult: any,
  ): Promise<void> {
    const now = new Date()
    const nextExecutionTime = this.calculateNextPostTime(scheduledPost.frequencyConfig)

    await db
      .update(scheduledPostsTable)
      .set({
        status: "pending", // Reset to pending for next execution
        lastExecutedAt: now,
        nextScheduledAt: nextExecutionTime,
        scheduledAt: nextExecutionTime,
        executionCount: scheduledPost.executionCount + 1,
        updatedAt: now,
      })
      .where(eq(scheduledPostsTable.id, scheduledPost.id))

    logger.info(
      `Completed scheduled ${scheduledPost.actionType} for agent ${scheduledPost.agentId}. Next execution: ${nextExecutionTime.toISOString()}`,
    )
  }

  /**
   * Mark a scheduled post as failed
   */
  private async failScheduledPost(scheduledPostId: string, error: any): Promise<void> {
    const errorMessage = error instanceof Error ? error.message : String(error)

    await db
      .update(scheduledPostsTable)
      .set({
        status: "failed",
        errorMessage,
        updatedAt: new Date(),
      })
      .where(eq(scheduledPostsTable.id, scheduledPostId))
  }

  /**
   * Update the status of a scheduled post
   */
  private async updatePostStatus(
    scheduledPostId: string,
    status: "pending" | "executing" | "completed" | "failed" | "cancelled",
  ): Promise<void> {
    await db
      .update(scheduledPostsTable)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(scheduledPostsTable.id, scheduledPostId))
  }

  /**
   * Calculate the next execution time based on frequency config
   */
  private calculateNextPostTime(config: FrequencyConfig): Date {
    const now = new Date()
    // Use the pre-calculated intervalMs, or calculate from daily limit if not provided
    const intervalMs =
      config.intervalMs || (24 * 60 * 60 * 1000) / (config.maxPerDay || config.maxPerWeek / 7)

    let nextTime = new Date(now.getTime() + intervalMs)

    // Add random offset to avoid simultaneous posting (±15 minutes)
    if (config.randomOffset !== false) {
      const randomOffset = (Math.random() - 0.5) * 30 * 60 * 1000 // ±15 minutes
      nextTime = new Date(nextTime.getTime() + randomOffset)
    }

    // Respect quiet hours if configured
    if (config.quietHours) {
      nextTime = this.adjustForQuietHours(nextTime, config.quietHours, config.timezone)
    }

    return nextTime
  }

  /**
   * Adjust scheduled time to avoid quiet hours
   */
  private adjustForQuietHours(
    scheduledTime: Date,
    quietHours: { start: string; end: string },
    timezone?: string,
  ): Date {
    // For now, just use UTC. In production, you'd want to handle timezones properly
    const hour = scheduledTime.getUTCHours()
    const minute = scheduledTime.getUTCMinutes()
    const timeString = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`

    const startHour = parseInt(quietHours.start.split(":")[0])
    const endHour = parseInt(quietHours.end.split(":")[0])

    // Simple quiet hours check (assumes quiet hours don't cross midnight)
    if (hour >= startHour || hour < endHour) {
      // Schedule for end of quiet hours
      const adjustedTime = new Date(scheduledTime)
      adjustedTime.setUTCHours(endHour, 0, 0, 0)
      return adjustedTime
    }

    return scheduledTime
  }

  /**
   * Initialize schedules for all active agents
   */
  private async initializeAgentSchedules(): Promise<void> {
    try {
      const activeAgents = await db
        .select()
        .from(agentsTable)
        .where(eq(agentsTable.status, "running"))

      logger.info(`Initializing schedules for ${activeAgents.length} active agents`)

      for (const agent of activeAgents) {
        await this.initializeScheduleForAgent(agent.id)
      }
    } catch (error) {
      logger.error("Error initializing agent schedules:", error)
    }
  }

  /**
   * Initialize schedule for a specific agent
   */
  async initializeScheduleForAgent(agentId: string): Promise<void> {
    try {
      // Check if agent already has active schedules
      const existingSchedules = await db
        .select()
        .from(scheduledPostsTable)
        .where(
          and(eq(scheduledPostsTable.agentId, agentId), eq(scheduledPostsTable.isActive, true)),
        )

      if (existingSchedules.length > 0) {
        logger.debug(`Agent ${agentId} already has ${existingSchedules.length} active schedules`)
        return
      }

      // Get agent settings to create appropriate schedules
      const agentData = (await db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
        with: {
          settings: true,
        },
      })) as any

      if (!agentData || !agentData.settings) {
        logger.warn(`No settings found for agent ${agentId}`)
        return
      }

      // Skip posting schedules for engagement-only agents (they cannot create posts)
      if (agentData.type === "engagement_only") {
        logger.debug(`Skipping posting schedule for engagement-only agent ${agentId}`)
        return
      }

      const settings = agentData.settings.settings as any

      // Create posting schedule if posting is enabled
      if (settings.postBehavior === "auto" && settings.maxPostsPerWeek > 0) {
        // Note: maxPostsPerWeek is actually daily frequency due to naming confusion
        const actualPostsPerDay = settings.maxPostsPerWeek // This is misnamed but contains daily value
        const dayInMs = 24 * 60 * 60 * 1000
        const intervalMs = dayInMs / actualPostsPerDay

        const frequencyConfig: FrequencyConfig = {
          maxPerWeek: actualPostsPerDay * 7, // Correct weekly calculation
          maxPerDay: actualPostsPerDay, // Actual daily frequency
          intervalMs: intervalMs, // Correct daily interval
          randomOffset: true,
        }

        await this.createPostingSchedule(
          agentId,
          agentData.client as "twitter" | "linkedin",
          "post",
          frequencyConfig,
        )
      }

      // TODO: Add other action types (reply, like, repost, quote) based on settings
    } catch (error) {
      logger.error(`Error initializing schedule for agent ${agentId}:`, error)
    }
  }

  /**
   * Get scheduled posts for an agent
   */
  async getAgentSchedules(agentId: string): Promise<ScheduledPost[]> {
    return await db
      .select()
      .from(scheduledPostsTable)
      .where(and(eq(scheduledPostsTable.agentId, agentId), eq(scheduledPostsTable.isActive, true)))
  }

  /**
   * Cancel all schedules for an agent
   */
  async cancelAgentSchedules(agentId: string): Promise<void> {
    await db
      .update(scheduledPostsTable)
      .set({
        status: "cancelled",
        isActive: false,
        updatedAt: new Date(),
      })
      .where(and(eq(scheduledPostsTable.agentId, agentId), eq(scheduledPostsTable.isActive, true)))

    logger.info(`Cancelled all schedules for agent ${agentId}`)
  }
}
