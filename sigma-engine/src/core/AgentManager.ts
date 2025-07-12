import { SigmaRuntime } from "./SigmaRuntime"
import { agentLogsTable, db, inArray, agentsTable, eq } from "@squib/db"
import logger from "@squib/logger"
import getAgentById from "../utils/getAgentById"
import { FullAgent } from "../types/agent"
import { CONFIG } from "../config"
import { AgentLockManager } from "./AgentLockManager"
import { TemporalLearningService } from "../memory/TemporalLearningService"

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
  private lockManager: AgentLockManager
  private temporalLearningService: TemporalLearningService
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
  ]

  constructor() {
    this.lockManager = new AgentLockManager()
    this.temporalLearningService = new TemporalLearningService()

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
    // Only return agent if this instance owns it
    if (!this.lockManager.isOwnedByThisInstance(agentId)) {
      logger.warn(`Agent ${agentId} is not owned by this instance`)
      return undefined
    }
    return this.agents.get(agentId)
  }

  /**
   * Get agent regardless of ownership (for internal use only)
   */
  private getAgentInternal(agentId: string): SigmaRuntime | undefined {
    return this.agents.get(agentId)
  }

  async startAgent(agentId: string): Promise<StartAgentResult> {
    try {
      // Check if agent is already running locally
      if (this.agents.has(agentId)) {
        return {
          success: false,
          error: "Agent is already running on this instance",
        }
      }

      const agentData = await getAgentById(agentId)
      if (!agentData) {
        return {
          success: false,
          error: "Agent is not found",
        }
      }

      if (agentData.status === "running") {
        return {
          success: false,
          error: "Agent is already running",
        }
      }

      if (agentData.status === "starting") {
        return {
          success: false,
          error: "Agent is already starting",
        }
      }

      await db
        .update(agentsTable)
        .set({
          status: "starting",
        })
        .where(eq(agentsTable.id, agentId))

      // Try to acquire lock for this agent
      const lockResult = await this.lockManager.acquireLock(agentId)
      if (!lockResult.success) {
        if (lockResult.ownedByInstance) {
          logger.info(
            `Request rejected for agent ${agentId} because it is owned by instance: ${lockResult.ownedByInstance}`,
          )
        }
        if (lockResult.error) {
          logger.warn(`Lock blocked request for agent ${agentId} with error: ${lockResult.error}`)
        }
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
          })
          .where(eq(agentsTable.id, agentId))
        return {
          success: false,
          error: lockResult.error || "Failed to acquire agent lock",
          details: lockResult.ownedByInstance
            ? `Agent is currently owned by instance: ${lockResult.ownedByInstance}`
            : undefined,
        }
      }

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
        await this.lockManager.releaseLock(agentId)
        await db
          .update(agentsTable)
          .set({
            status: "stopped",
          })
          .where(eq(agentsTable.id, agentId))
      }

      return result
    } catch (error) {
      logger.error(`Error starting agent ${agentId}:`, error)
      // Make sure to release lock on error
      await this.lockManager.releaseLock(agentId)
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

        const runtime = new SigmaRuntime(agentData)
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

        logger.error(`Failed to start agent ${agentId} on attempt ${attempt}:`, errorMessage)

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
      const runtime = new SigmaRuntime(agentData)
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
      logger.error(`Failed to start agent ${agentId}:`, errorMessage)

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
      if (process.env.NODE_ENV !== "development") {
        // Check if this instance owns the agent only in prod
        if (!this.lockManager.isOwnedByThisInstance(agentId)) {
          const owner = await this.lockManager.getAgentOwner(agentId)
          return {
            success: false,
            error: owner
              ? `Agent is owned by instance ${owner}, cannot stop from this instance`
              : "Agent is not owned by this instance",
          }
        }
      }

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

      // Release the lock
      await this.lockManager.releaseLock(agentId)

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
      const isOwnedByThisInstance = this.lockManager.isOwnedByThisInstance(agent.id)

      return {
        id: agent.id,
        status: !!runtime && isOwnedByThisInstance ? "running" : "stopped",
        lastActivity: agent.lastActivity || null,
      }
    })
  }

  /**
   * Get status for agents owned by this instance only
   */
  async getOwnedAgentsStatus(): Promise<AgentStatus[]> {
    const ownedAgentIds = this.lockManager.getOwnedAgents()

    if (ownedAgentIds.length === 0) {
      return []
    }

    const dbAgents = await db
      .select()
      .from(agentsTable)
      .where(inArray(agentsTable.id, ownedAgentIds))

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

    // Start temporal learning service
    this.temporalLearningService.start()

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
          logger.info(`Attempting to acquire lock for agent ${agent.id} (${agent.name})`)

          // Try to acquire lock (will succeed if agent was orphaned)
          const lockResult = await this.lockManager.acquireLock(agent.id)

          if (!lockResult.success) {
            logger.info(
              `Agent ${agent.id} is owned by another instance (${lockResult.ownedByInstance}), skipping`,
            )
            skipedAgents.push(agent.id)
            continue
          }

          // If we got the lock, try to start the agent
          const agentData = await getAgentById(agent.id)
          if (!agentData) {
            logger.error(`Agent data not found for ${agent.id}`)
            await this.lockManager.releaseLock(agent.id)
            failedAgents.push(agent.id)
            continue
          }

          const result = await this.attemptStartAgent(agent.id, agentData)

          if (!result.success) {
            logger.error(`Failed to restart agent ${agent.id}: ${result.error}`)
            await this.lockManager.releaseLock(agent.id)
            failedAgents.push(agent.id)
          } else {
            logger.info(`Successfully recovered agent ${agent.id}`)
            recoveredAgents.push(agent.id)
          }
        } catch (error) {
          logger.error(`Error recovering agent ${agent.id}:`, error)
          await this.lockManager.releaseLock(agent.id)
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
        const isOwnedByThisInstance = this.lockManager.isOwnedByThisInstance(dbAgent.id)

        if (!isActuallyRunning && isOwnedByThisInstance) {
          logger.warn(
            `Health check: Agent ${dbAgent.id} (${dbAgent.name}) is marked as running but not found in active agents, attempting to restart`,
          )

          try {
            const result = await this.startAgent(dbAgent.id)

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

    // Stop all running agents owned by this instance
    // const ownedAgentIds = this.lockManager.getOwnedAgents()
    // const stopPromises = ownedAgentIds.map((agentId) => this.stopAgent(agentId))

    // await Promise.allSettled(stopPromises)

    // Shutdown lock manager (releases all locks)
    await this.lockManager.shutdown()

    // Clear all state
    this.agents.clear()
    this.agentRetries.clear()
  }

  /**
   * Get lock manager diagnostics
   */
  async getLockDiagnostics() {
    return await this.lockManager.getDiagnostics()
  }

  /**
   * Get temporal learning service for feedback processing
   */
  getTemporalLearningService(): TemporalLearningService {
    return this.temporalLearningService
  }
}
