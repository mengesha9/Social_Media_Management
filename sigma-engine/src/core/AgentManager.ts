import { SigmaRuntime } from "./SigmaRuntime"
import { agentLogsTable, db, inArray, agentsTable, eq, usersTable, and } from "@squib/db"
import logger from "@squib/logger"
import getAgentById from "../utils/getAgentById"
import { FullAgent } from "../types/agent"
import { CONFIG } from "../config"
import { TemporalLearningService } from "../memory/TemporalLearningService"
import { CreationClient } from "../creation/client"
import { DatabaseScheduler } from "../scheduling/DatabaseScheduler"
import { TimelinePoolManager } from "../utils/TimelinePoolManager"

export interface AgentStatus {
  id: string
  status: "running" | "starting" | "stopped"
  lastActivity: Date | null
}

export interface StartAgentResult {
  success: boolean
  error?: string
  details?: string
}

export interface StopAgentResult {
  success: boolean
  error?: string
}

interface AgentRetryInfo {
  count: number
  lastAttempt: Date
  errors: string[]
}

export class AgentManager {
  private agents: Map<string, SigmaRuntime> = new Map()
  private agentRetries: Map<string, AgentRetryInfo> = new Map()
  private creationClients: Map<string, CreationClient> = new Map()
  private temporalLearningService: TemporalLearningService
  private databaseScheduler: DatabaseScheduler
  private nonRetryableErrors: string[] = [
    "account_blocked",
    "bad_password",
    "no_credentials",
    "invalid_credentials_client_type",
    "Agent is already running",
    "no_settings",
    "invalid_settings_client_type",
    "invalid_credentials",
    "Authentication cancelled by user", // Add cancellation as non-retryable
    "Maximum 2FA attempts exceeded",
    "Timeout waiting for 2fa code",
    "2FA code timeout",
    // ONLY actual OAuth errors that require re-authentication (conservative approach)
    // Removed broad patterns like "unauthorized", "forbidden", "access denied" that could be temporary
    "OAuth validation failed",
    "Token expired and no refresh token available",
    "OAuth re-authentication required", 
    "invalid_token",
    "token_expired",
    "invalid_grant",
    "invalid_client",
    "token_revoked",
    "authorization_revoked",
  ]

  constructor() {
    this.temporalLearningService = new TemporalLearningService(this)
    this.databaseScheduler = new DatabaseScheduler(this)

    setInterval(() => {
      this.healthCheckAllAgents()
    }, CONFIG.manager.healthCheckInterval)
  }

  async restartAgent(agentId: string): Promise<StartAgentResult> {
    const result = await this.stopAgent(agentId)
    if (result.success) {
      return await this.startAgent(agentId)
    }
    return result
  }

  async getAgentStatus(agentId: string | string[]) {
    let agentData: AgentStatus[]
    if (Array.isArray(agentId)) {
      const dbAgents = await db
        .select({
          status: agentsTable.status,
          lastActivity: agentsTable.lastActivity,
          id: agentsTable.id,
        })
        .from(agentsTable)
        .where(inArray(agentsTable.id, agentId))
        .limit(1)
      agentData = dbAgents.map((agent) => ({
        status: agent.status,
        lastActivity: agent.lastActivity,
        id: agent.id,
      }))
    } else {
      const dbAgent = await db
        .select()
        .from(agentsTable)
        .where(eq(agentsTable.id, agentId))
        .limit(1)

      if (!dbAgent) {
        return null
      }
      agentData = dbAgent.map((agent) => ({
        status: agent.status,
        lastActivity: agent.lastActivity,
        id: agent.id,
      }))
    }

    return agentData
  }

  getAgent(agentId: string): SigmaRuntime | undefined {
    return this.agents.get(agentId)
  }

  /**
   * Get agent regardless of ownership (for internal use only)
   */
  private getAgentInternal(agentId: string): SigmaRuntime | undefined {
    return this.agents.get(agentId)
  }

  async startAgent(agentId: string, force: boolean = false): Promise<StartAgentResult> {
    let agentData: Awaited<ReturnType<typeof getAgentById>> = null
    try {
      // Check if agent is already running locally
      if (this.agents.has(agentId) && this.agents.get(agentId)?.isAgentRunning()) {
        logger.info(`Agent ${agentId} is already running on this instance`)
        return {
          success: false,
          error: "Agent is already running on this instance",
        }
      }

      agentData = await getAgentById(agentId)
      if (!agentData) {
        logger.error("Agent not found in database", {
          context: "AgentManager.startAgent",
          agentId,
          timestamp: new Date().toISOString()
        })
        return {
          success: false,
          error: "Agent is not found",
        }
      }

      if (agentData.status === "running" && !force) {
        logger.info("Agent is already running", {
          context: "AgentManager.startAgent",
          agentId,
          userId: agentData.userId,
          status: agentData.status,
          timestamp: new Date().toISOString()
        })
        return {
          success: false,
          error: "Agent is already running",
        }
      }

      if (agentData.status === "starting" && !force) {
        logger.info("Agent is already starting", {
          context: "AgentManager.startAgent",
          agentId,
          userId: agentData.userId,
          status: agentData.status,
          timestamp: new Date().toISOString()
        })
        return {
          success: false,
          error: "Agent is already starting",
        }
      }

      // CHECK USER PLAN BEFORE STARTING AGENT
      // This prevents agents from starting if user's plan doesn't allow it
      if (!agentData.userId) {
        logger.error("Agent has no userId", {
          context: "AgentManager.startAgent",
          agentId,
        })
        return {
          success: false,
          error: "Agent configuration error: no user ID",
        }
      }
      
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, agentData.userId),
      })

      if (!user) {
        logger.error("User not found when trying to start agent", {
          context: "AgentManager.startAgent",
          agentId,
          userId: agentData.userId,
        })
        return {
          success: false,
          error: "User not found",
        }
      }

      // Check if user's plan allows running agents
      if (user.concurrentAgentLimit === 0) {
        logger.warn("User's plan does not allow running agents", {
          context: "AgentManager.startAgent",
          agentId,
          userId: agentData.userId,
          userPlan: user.plan,
          concurrentAgentLimit: user.concurrentAgentLimit,
        })
        
        // Update agent status to reflect this
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
            statusReason: `Cannot start - ${user.plan === "free" ? "Free plan" : "Expired plan"} does not allow running agents`,
          })
          .where(eq(agentsTable.id, agentId))
        
        return {
          success: false,
          error: `Your ${user.plan || "current"} plan does not allow running agents. Please upgrade to start agents.`,
        }
      }

      // Check if user has already reached their concurrent agent limit
      const runningAgents = await db.query.agentsTable.findMany({
        where: and(
          eq(agentsTable.userId, agentData.userId!), // We already checked userId is not null above
          eq(agentsTable.status, "running")
        ),
      })

      if (runningAgents.length >= user.concurrentAgentLimit) {
        logger.warn("User has reached concurrent agent limit", {
          context: "AgentManager.startAgent",
          agentId,
          userId: agentData.userId,
          runningAgents: runningAgents.length,
          concurrentAgentLimit: user.concurrentAgentLimit,
        })
        
        return {
          success: false,
          error: `You have reached your concurrent agent limit of ${user.concurrentAgentLimit}. Please stop another agent first or upgrade your plan.`,
        }
      }

      await db
        .update(agentsTable)
        .set({
          status: "starting",
        })
        .where(eq(agentsTable.id, agentId))

      // Attempt to start the agent with retries (synchronous)
      const result = await this.attemptStartAgentWithRetries(agentId, agentData)

      if (result.success) {
        // Clear retry count on successful start
        this.agentRetries.delete(agentId)

        // Update database status
        await db
          .update(agentsTable)
          .set({
            status: "running",
            lastActivity: new Date(),
          })
          .where(eq(agentsTable.id, agentId))
      } else {
        // Release lock if start failed after all retries
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
          })
          .where(eq(agentsTable.id, agentId))
      }

      return result
    } catch (error) {
      logger.error("Error starting agent", {
        context: "AgentManager.startAgent",
        agentId,
        userId: agentData?.userId || "unknown",
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString()
      })
      // Make sure to release lock on error

      await db
        .update(agentsTable)
        .set({
          status: "stopped",
        })
        .where(eq(agentsTable.id, agentId))
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  private async attemptStartAgentWithRetries(
    agentId: string,
    agentData: FullAgent,
  ): Promise<StartAgentResult> {
    let lastError = ""
    const errors: string[] = []

    // Try initial attempt + retries
    for (let attempt = 1; attempt <= CONFIG.manager.maxStartRetries + 1; attempt++) {
      try {
        logger.info(
          `Starting agent ${agentId} - attempt ${attempt}/${CONFIG.manager.maxStartRetries + 1}`,
        )

        const runtime = new SigmaRuntime(agentData, this)
        await runtime.start()

        // Set up crash recovery monitoring for runtime failures (not startup)
        this.setupCrashRecovery(agentId, runtime)

        this.agents.set(agentId, runtime)

        logger.info(`Agent ${agentId} started successfully on attempt ${attempt}`)
        return {
          success: true,
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error"
        lastError = errorMessage
        errors.push(`Attempt ${attempt}: ${errorMessage}`)

        logger.error("Failed to start agent on attempt", {
          context: "AgentManager.attemptStartAgentWithRetries",
          agentId,
          userId: agentData.userId,
          attempt,
          maxAttempts: CONFIG.manager.maxStartRetries + 1,
          errorMessage,
          timestamp: new Date().toISOString()
        })

        // Don't retry for authentication failures or cancellation
        if (this.nonRetryableErrors.includes(errorMessage)) {
          // Special handling for cancellation - don't mark as failed, just return gracefully
          if (errorMessage === "Authentication cancelled by user") {
            logger.info(`Agent ${agentId} start was cancelled by user`)
            return {
              success: false,
              error: "Authentication cancelled by user",
              details: "User cancelled the authentication process",
            }
          }

          await this.markAgentFailed(agentId, errorMessage)
          return {
            success: false,
            error: errorMessage,
            details: "Authentication failed - not retrying",
          }
        }

        // If this was the last attempt, mark as failed
        if (attempt >= CONFIG.manager.maxStartRetries + 1) {
          await this.markAgentFailed(
            agentId,
            `Failed after ${CONFIG.manager.maxStartRetries + 1} attempts: ${errors.join(", ")}`,
          )
          return {
            success: false,
            error: lastError,
            details: `Maximum retries exceeded. Errors: ${errors.join(", ")}`,
          }
        }

        // Wait before next attempt (with exponential backoff)
        const delay =
          CONFIG.manager.crashRetryDelay[attempt - 1] ||
          CONFIG.manager.crashRetryDelay[CONFIG.manager.crashRetryDelay.length - 1]
        logger.info(`Waiting ${delay}ms before retry ${attempt + 1} for agent ${agentId}`)
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }

    // This should never be reached, but just in case
    return {
      success: false,
      error: lastError,
      details: "Unexpected end of retry loop",
    }
  }

  private async attemptStartAgent(
    agentId: string,
    agentData: FullAgent,
  ): Promise<StartAgentResult> {
    try {
      const runtime = new SigmaRuntime(agentData, this)
      await runtime.start()

      // Set up crash recovery monitoring
      this.setupCrashRecovery(agentId, runtime)

      this.agents.set(agentId, runtime)

      return {
        success: true,
        error: undefined,
        details: undefined,
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error("Failed to start agent", {
        context: "AgentManager.attemptStartAgent",
        agentId,
        userId: agentData.userId,
        errorMessage,
        timestamp: new Date().toISOString()
      })

      // Handle specific error types
      if (this.nonRetryableErrors.includes(errorMessage)) {
        // Don't retry for authentication failures
        await this.markAgentFailed(agentId, errorMessage)
        return {
          success: false,
          error: errorMessage,
          details: "Authentication failed - not retrying",
        }
      }

      // Attempt recovery for other errors
      const shouldRetry = await this.handleAgentCrash(agentId, errorMessage)

      if (!shouldRetry) {
        return {
          success: false,
          error: errorMessage,
          details: "Will retry automatically",
        }
      } else {
        return {
          success: false,
          error: errorMessage,
          details: "Maximum retries exceeded",
        }
      }
    }
  }

  private setupCrashRecovery(agentId: string, runtime: SigmaRuntime) {
    // Set up periodic health check since we can't rely on events
    const healthCheckInterval: NodeJS.Timeout = setInterval(async () => {
      try {
        if (!runtime.isAgentRunning()) {
          logger.error(`Agent ${agentId} health check failed`)
          clearInterval(healthCheckInterval)

          // Remove from active agents
          this.agents.delete(agentId)

          // Attempt recovery
          await this.handleAgentCrash(agentId, "Health check failed")
        }
      } catch (error) {
        logger.error(`Agent ${agentId} health check error:`, error)
        clearInterval(healthCheckInterval)

        // Remove from active agents
        this.agents.delete(agentId)

        // Attempt recovery
        await this.handleAgentCrash(agentId, `Health check error: ${error}`)
      }
    }, 10000) // Check every 10 seconds

    // Store the interval so we can clear it later
    ;(runtime as any)._healthCheckInterval = healthCheckInterval
  }

  private async handleAgentCrash(agentId: string, errorMessage: string): Promise<boolean> {
    const retryInfo = this.agentRetries.get(agentId) || {
      count: 0,
      lastAttempt: new Date(),
      errors: [],
    }

    retryInfo.count++
    retryInfo.lastAttempt = new Date()
    retryInfo.errors.push(errorMessage)
    this.agentRetries.set(agentId, retryInfo)

    logger.warn(
      `Agent ${agentId} crash attempt ${retryInfo.count}/${CONFIG.manager.maxStartRetries}`,
    )

    if (retryInfo.count >= CONFIG.manager.maxStartRetries) {
      logger.error(`Agent ${agentId} exceeded maximum retries, marking as failed`)
      await this.markAgentFailed(
        agentId,
        `Failed after ${CONFIG.manager.maxStartRetries} attempts: ${retryInfo.errors.join(", ")}`,
      )
      return false
    }

    // Schedule retry with exponential backoff
    const delay = CONFIG.manager.crashRetryDelay[retryInfo.count - 1]
    logger.info(`Scheduling retry for agent ${agentId} in ${delay}ms`)

    setTimeout(async () => {
      await this.retryStartAgent(agentId)
    }, delay)

    return true
  }

  private async retryStartAgent(agentId: string) {
    logger.info(`Retrying start for agent ${agentId}`)

    try {
      // Load fresh agent data
      const agentData = await getAgentById(agentId)

      if (!agentData) {
        logger.error(`Agent ${agentId} not found during retry`)
        return
      }

      const result = await this.attemptStartAgent(agentId, agentData)

      if (result.success) {
        logger.info(`Agent ${agentId} successfully restarted`)
      } else {
        logger.error(`Agent ${agentId} retry failed:`, result.error)
      }
    } catch (error) {
      logger.error(`Error during agent ${agentId} retry:`, error)
    }
  }

  private async markAgentFailed(agentId: string, errorMessage: string) {
    await db
      .update(agentsTable)
      .set({
        status: "stopped",
        lastActivity: new Date(),
      })
      .where(eq(agentsTable.id, agentId))
    await db.insert(agentLogsTable).values({
      agentId,
      level: "fatal",
      message: errorMessage,
    })

    // Clean up retry info
    this.agentRetries.delete(agentId)
  }

  async stopAgent(agentId: string): Promise<StopAgentResult> {
    try {
      const runtime = this.getAgentInternal(agentId)
      if (!runtime) {
        return {
          success: false,
          error: "Agent not found or not running on this instance",
        }
      }

      // Clear health check interval
      const healthCheckInterval = (runtime as any)._healthCheckInterval
      if (healthCheckInterval) {
        clearInterval(healthCheckInterval)
      }

      // Stop the runtime
      await runtime.stop()

      // Remove from active agents
      this.agents.delete(agentId)

      // Clear any pending retries
      this.agentRetries.delete(agentId)

      // Update database status
      await db
        .update(agentsTable)
        .set({
          status: "stopped",
          lastActivity: new Date(),
        })
        .where(eq(agentsTable.id, agentId))

      return { success: true }
    } catch (error) {
      logger.error(`Error stopping agent ${agentId}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  async getAllAgentsStatus(): Promise<AgentStatus[]> {
    const dbAgents = await db.select().from(agentsTable)

    return dbAgents.map((agent) => {
      const runtime = this.agents.get(agent.id)
      return {
        id: agent.id,
        status: !!runtime ? "running" : "stopped",
        lastActivity: agent.lastActivity || null,
      }
    })
  }

  getActiveAgentCount(): number {
    return this.agents.size
  }

  // when process is started, we check if agents were previously running when the process was shut off

  // only perform health checks if the agents instance matches your instance
  async initialHealthCheck() {
    logger.info("Initializing agent manager - checking for agents that can be recovered")

    // Initialize timeline pool manager (hot refresh detection)
    const timelinePoolManager = TimelinePoolManager.getInstance()
    await timelinePoolManager.initialize()

    // Start temporal learning service
    this.temporalLearningService.start()

    // Start database scheduler
    await this.databaseScheduler.start()

    try {
      // mark starting agents as stoppped
      await db
        .update(agentsTable)
        .set({
          status: "stopped",
        })
        .where(eq(agentsTable.status, "starting"))
    } catch (error) {
      logger.error("Error marking starting agents as stopped:", error)
    }

    try {
      // Find all agents marked as running in the database
      const runningAgents = await db
        .select()
        .from(agentsTable)
        .where(eq(agentsTable.status, "running"))

      if (runningAgents.length === 0) {
        logger.info("No agents found marked as running in database")
        return
      }

      logger.info(
        `Found ${runningAgents.length} agents marked as running, attempting to acquire locks and restart available ones`,
      )

      const recoveredAgents: string[] = []
      const skipedAgents: string[] = []
      const failedAgents: string[] = []

      for (const agent of runningAgents) {
        try {
          // If we got the lock, try to start the agent
          const agentData = await getAgentById(agent.id)
          if (!agentData) {
            logger.error(`Agent data not found for ${agent.id}`)
            failedAgents.push(agent.id)
            continue
          }

          const result = await this.attemptStartAgent(agent.id, agentData)

          if (!result.success) {
            logger.error(`Failed to restart agent ${agent.id}: ${result.error}`)
            failedAgents.push(agent.id)
          } else {
            logger.info(`Successfully recovered agent ${agent.id}`)
            recoveredAgents.push(agent.id)
          }
        } catch (error) {
          logger.error(`Error recovering agent ${agent.id}:`, error)
          failedAgents.push(agent.id)
        }
      }

      logger.info(`Initial health check complete:`)
      logger.info(`- Recovered agents: ${recoveredAgents.length}`)
      logger.info(`- Skipped (owned by other instances): ${skipedAgents.length}`)
      logger.info(`- Failed to recover: ${failedAgents.length}`)

      if (failedAgents.length > 0) {
        // Mark failed agents as not running
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
            lastActivity: new Date(),
          })
          .where(inArray(agentsTable.id, failedAgents))
      }
    } catch (error) {
      logger.error("Error during initial health check:", error)
    }
  }

  // only perform health checks if the agents instance matches your instance
  private async healthCheckAllAgents() {
    try {
      logger.debug("Running health check for all agents")

      // Get all agents marked as running in the database
      const dbRunningAgents = await db
        .select()
        .from(agentsTable)
        .where(eq(agentsTable.status, "running"))

      if (dbRunningAgents.length === 0) {
        logger.debug("No agents marked as running in database")
        return
      }

      const failedAgents: string[] = []

      for (const dbAgent of dbRunningAgents) {
        const isActuallyRunning = this.agents.has(dbAgent.id)

        if (!isActuallyRunning) {
          logger.warn(
            `Health check: Agent ${dbAgent.id} (${dbAgent.name}) is marked as running but not found in active agents, attempting to restart`,
          )

          try {
            const result = await this.startAgent(dbAgent.id, true)

            if (!result.success) {
              failedAgents.push(dbAgent.id)
            }
          } catch (error) {
            failedAgents.push(dbAgent.id)
          }
        }
      }

      if (failedAgents.length > 0) {
        logger.error(
          `Health check: Failed to restart ${failedAgents.length} agents. Agent IDs: ${failedAgents.join(", ")}. Marking as zombie agents and setting to not running`,
        )
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
            lastActivity: new Date(),
          })
          .where(inArray(agentsTable.id, failedAgents))
        await db.insert(agentLogsTable).values(
          failedAgents.map((agentId) => ({
            agentId,
            level: "warn",
            message: "Failed to restart agent during health check",
          })),
        )
      } else {
        logger.debug("Health check completed successfully - all agents running as expected")
      }
    } catch (error) {
      logger.error("Error during health check:", error)
    }
  }

  async shutdown() {
    logger.info("Shutting down agent manager")

    // Stop temporal learning service
    this.temporalLearningService.stop()

    // Stop database scheduler
    await this.databaseScheduler.stop()

    // Stop all running agents owned by this instance
    // const ownedAgentIds = this.lockManager.getOwnedAgents()
    // const stopPromises = ownedAgentIds.map((agentId) => this.stopAgent(agentId))

    // await Promise.allSettled(stopPromises)

    // Clear all state
    this.agents.clear()
    this.agentRetries.clear()
  }

  /**
   * Get temporal learning service for feedback processing
   */
  getTemporalLearningService(): TemporalLearningService {
    return this.temporalLearningService
  }

  /**
   * Get database scheduler for persistent scheduling
   */
  getDatabaseScheduler(): DatabaseScheduler {
    return this.databaseScheduler
  }

  /**
   * Store a CreationClient for an onboarding process
   */
  setCreationClient(onboardingId: string, client: CreationClient): void {
    this.creationClients.set(onboardingId, client)
    logger.info(`Stored CreationClient for onboarding ${onboardingId}`)
  }

  /**
   * Get a CreationClient by onboarding ID
   */
  getCreationClient(onboardingId: string): CreationClient | undefined {
    return this.creationClients.get(onboardingId)
  }

  /**
   * Remove a CreationClient when no longer needed
   */
  removeCreationClient(onboardingId: string): void {
    this.creationClients.delete(onboardingId)
    logger.info(`Removed CreationClient for onboarding ${onboardingId}`)
  }
}
