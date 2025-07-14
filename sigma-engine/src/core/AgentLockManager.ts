import { db, agentLocksTable, agentCoordinationTable, eq, and, lt, sql, inArray } from "@squib/db"
import logger from "@squib/logger"
import { getSupabase } from "../utils/getSupabase"
import { v4 as uuidv4 } from "uuid"
import { CONFIG } from "../config"

// We are going to temporarily disable all of this

export interface AgentLockInfo {
  agentId: string
  instanceId: string
  lockKey: string
  acquiredAt: Date
  lastHeartbeat: Date
}

export interface LockAcquisitionResult {
  success: boolean
  alreadyOwned?: boolean
  ownedByInstance?: string
  error?: string
}

export class AgentLockManager {
  private instanceId: string
  private supabase = getSupabase()
  private heartbeatInterval: NodeJS.Timeout | null = null
  private ownedLocks: Set<string> = new Set() // Track agent IDs we own
  private readonly HEARTBEAT_INTERVAL = CONFIG.lockManager.heartbeatInterval
  private readonly STALE_LOCK_THRESHOLD = CONFIG.lockManager.staleLockThreshold
  private readonly LOCK_CLEANUP_INTERVAL = CONFIG.lockManager.lockCleanupInterval

  constructor() {
    // Generate unique instance ID for this container/process

    this.instanceId = `instance_${uuidv4()}_${Date.now()}`
    logger.info(`AgentLockManager initialized with instanceId: ${this.instanceId}`)

    this.startHeartbeat()
    this.startLockCleanup()
  }

  /**
   * Attempt to acquire an advisory lock for an agent
   */
  async acquireLock(agentId: string): Promise<LockAcquisitionResult> {
    try {
      if (process.env.NODE_ENV === "development") {
        return {
          success: true,
        }
      }

      const lockKey = this.generateLockKey(agentId)

      // Check if we already own this lock
      if (this.ownedLocks.has(agentId)) {
        logger.warn(`Agent ${agentId} is already owned by this instance`)
        return { success: true, alreadyOwned: true }
      }

      // Check if another instance already owns this agent
      const existingLock = await this.getExistingLock(agentId)
      if (existingLock && !this.isLockStale(existingLock)) {
        logger.warn(`Agent ${agentId} is already owned by instance ${existingLock.instanceId}`)
        return {
          success: false,
          ownedByInstance: existingLock.instanceId,
          error: `Agent ${agentId} is already owned by instance ${existingLock.instanceId}`,
        }
      }

      // Try to acquire PostgreSQL advisory lock
      const lockAcquired = await this.acquireAdvisoryLock(lockKey)
      if (!lockAcquired) {
        logger.warn(`Failed to acquire advisory lock for agent ${agentId}`)
        return {
          success: false,
          error: `Failed to acquire advisory lock for agent ${agentId}`,
        }
      }

      try {
        // Clean up any stale locks first
        if (existingLock) {
          logger.warn(`Force releasing stale lock for agent ${agentId}`)
          await this.forceReleaseLock(agentId)
        }

        // Record lock in database
        await db
          .insert(agentLocksTable)
          .values({
            agentId,
            instanceId: this.instanceId,
            lockKey,
            acquiredAt: new Date(),
            lastHeartbeat: new Date(),
          })
          .onConflictDoUpdate({
            target: agentLocksTable.agentId,
            set: {
              instanceId: this.instanceId,
              lockKey,
              acquiredAt: new Date(),
              lastHeartbeat: new Date(),
            },
          })

        // Update coordination table
        await db
          .insert(agentCoordinationTable)
          .values({
            agentId,
            ownerInstanceId: this.instanceId,
            lastStatusUpdate: new Date(),
          })
          .onConflictDoUpdate({
            target: agentCoordinationTable.agentId,
            set: {
              ownerInstanceId: this.instanceId,
              lastStatusUpdate: new Date(),
              failoverCount: sql`${agentCoordinationTable.failoverCount} + 1`,
            },
          })

        this.ownedLocks.add(agentId)
        logger.info(`Successfully acquired lock for agent ${agentId}`)

        return { success: true }
      } catch (dbError) {
        logger.error(`Failed to acquire lock for agent ${agentId}:`, dbError)
        // If database operations fail, release the advisory lock
        await this.releaseAdvisoryLock(lockKey)
        throw dbError
      }
    } catch (error) {
      logger.error(`Failed to acquire lock for agent ${agentId}:`, error)
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  /**
   * Release a lock for an agent
   */
  async releaseLock(agentId: string): Promise<boolean> {
    try {
      if (process.env.NODE_ENV === "development") {
        return true
      }

      if (process.env.NODE_ENV !== "development") {
        if (!this.ownedLocks.has(agentId)) {
          logger.warn(`Attempted to release lock for agent ${agentId} but we don't own it`)
          return false
        }
      }

      const existingLock = await this.getExistingLock(agentId)
      if (!existingLock || existingLock.instanceId !== this.instanceId) {
        logger.warn(`Cannot release lock for agent ${agentId} - not owned by this instance`)
        return false
      }

      // Release advisory lock
      const released = await this.releaseAdvisoryLock(existingLock.lockKey)
      if (!released) {
        logger.warn(`Failed to release advisory lock for agent ${agentId}`)
      }

      // Remove from database
      await db
        .delete(agentLocksTable)
        .where(
          and(
            eq(agentLocksTable.agentId, agentId),
            eq(agentLocksTable.instanceId, this.instanceId),
          ),
        )

      // Update coordination table
      await db
        .update(agentCoordinationTable)
        .set({
          ownerInstanceId: null,
          lastStatusUpdate: new Date(),
        })
        .where(eq(agentCoordinationTable.agentId, agentId))

      this.ownedLocks.delete(agentId)
      logger.info(`Successfully released lock for agent ${agentId}`)

      return true
    } catch (error) {
      logger.error(`Failed to release lock for agent ${agentId}:`, error)
      return false
    }
  }

  /**
   * Check if this instance owns a specific agent
   */
  isOwnedByThisInstance(agentId: string): boolean {
    if (process.env.NODE_ENV === "development") {
      return true
    }

    return this.ownedLocks.has(agentId)
  }

  /**
   * Get the instance ID that owns a specific agent
   */
  async getAgentOwner(agentId: string): Promise<string | null> {
    try {
      const coordination = await db.query.agentCoordinationTable.findFirst({
        where: eq(agentCoordinationTable.agentId, agentId),
      })

      return coordination?.ownerInstanceId || null
    } catch (error) {
      logger.error(`Failed to get agent owner for ${agentId}:`, error)
      return null
    }
  }

  /**
   * Get all agents owned by this instance
   */
  getOwnedAgents(): string[] {
    return Array.from(this.ownedLocks)
  }

  /**
   * Force release all locks owned by this instance
   */
  async releaseAllLocks(): Promise<void> {
    logger.info(`Releasing all locks for instance ${this.instanceId}`)

    const ownedAgents = Array.from(this.ownedLocks)
    const releasePromises = ownedAgents.map((agentId) => this.releaseLock(agentId))

    await Promise.allSettled(releasePromises)

    // Release all advisory locks for this session
    await this.releaseAllAdvisoryLocks()

    this.ownedLocks.clear()
  }

  /**
   * Start heartbeat to keep locks alive
   */
  private startHeartbeat(): void {
    return
    this.heartbeatInterval = setInterval(async () => {
      await this.sendHeartbeat()
    }, this.HEARTBEAT_INTERVAL)
  }

  /**
   * Send heartbeat for all owned locks
   */
  private async sendHeartbeat(): Promise<void> {
    return
    if (this.ownedLocks.size === 0) {
      return
    }

    try {
      const ownedAgents = Array.from(this.ownedLocks)

      // Update heartbeat for all owned locks
      await db
        .update(agentLocksTable)
        .set({ lastHeartbeat: new Date() })
        .where(
          and(
            inArray(agentLocksTable.agentId, ownedAgents),
            eq(agentLocksTable.instanceId, this.instanceId),
          ),
        )

      // Update coordination table
      await db
        .update(agentCoordinationTable)
        .set({ lastStatusUpdate: new Date() })
        .where(
          and(
            inArray(agentCoordinationTable.agentId, ownedAgents),
            eq(agentCoordinationTable.ownerInstanceId, this.instanceId),
          ),
        )

      logger.debug(`Sent heartbeat for ${ownedAgents.length} agents`)
    } catch (error) {
      logger.error("Failed to send heartbeat:", error)
    }
  }

  /**
   * Start periodic cleanup of stale locks
   */
  private startLockCleanup(): void {
    return
    setInterval(async () => {
      await this.cleanupStaleLocks()
    }, this.LOCK_CLEANUP_INTERVAL)
  }

  /**
   * Clean up stale locks from dead instances
   */
  private async cleanupStaleLocks(): Promise<void> {
    return
    try {
      const staleThreshold = new Date(Date.now() - this.STALE_LOCK_THRESHOLD)

      // Find stale locks
      const staleLocks = await db.query.agentLocksTable.findMany({
        where: lt(agentLocksTable.lastHeartbeat, staleThreshold),
      })

      if (staleLocks.length === 0) {
        return
      }

      logger.info(`Found ${staleLocks.length} stale locks, cleaning up...`)

      for (const staleLock of staleLocks) {
        await this.forceReleaseLock(staleLock.agentId)
        logger.info(
          `Cleaned up stale lock for agent ${staleLock.agentId} from instance ${staleLock.instanceId}`,
        )
      }
    } catch (error) {
      logger.error("Failed to cleanup stale locks:", error)
    }
  }

  /**
   * Force release a lock (used for cleanup)
   */
  private async forceReleaseLock(agentId: string): Promise<void> {
    try {
      // Remove from database
      await db.delete(agentLocksTable).where(eq(agentLocksTable.agentId, agentId))

      // Update coordination table
      await db
        .update(agentCoordinationTable)
        .set({
          ownerInstanceId: null,
          lastStatusUpdate: new Date(),
        })
        .where(eq(agentCoordinationTable.agentId, agentId))
    } catch (error) {
      logger.error(`Failed to force release lock for agent ${agentId}:`, error)
    }
  }

  /**
   * Get existing lock info for an agent
   */
  private async getExistingLock(agentId: string): Promise<AgentLockInfo | null> {
    try {
      const lock = await db.query.agentLocksTable.findFirst({
        where: eq(agentLocksTable.agentId, agentId),
      })

      return lock || null
    } catch (error) {
      logger.error(`Failed to get existing lock for agent ${agentId}:`, error)
      return null
    }
  }

  /**
   * Check if a lock is stale (heartbeat too old)
   */
  private isLockStale(lock: AgentLockInfo): boolean {
    const staleThreshold = Date.now() - this.STALE_LOCK_THRESHOLD
    return lock.lastHeartbeat.getTime() < staleThreshold
  }

  /**
   * Generate a consistent lock key for an agent
   */
  private generateLockKey(agentId: string): string {
    return `agent_lock_${agentId}`
  }

  /**
   * Acquire PostgreSQL advisory lock
   */
  private async acquireAdvisoryLock(lockKey: string): Promise<boolean> {
    try {
      const { data } = await this.supabase.rpc("pg_try_advisory_lock", {
        key: this.hashLockKey(lockKey),
      })

      return data === true
    } catch (error) {
      logger.error(`Failed to acquire advisory lock ${lockKey}:`, error)
      return false
    }
  }

  /**
   * Release PostgreSQL advisory lock
   */
  private async releaseAdvisoryLock(lockKey: string): Promise<boolean> {
    try {
      const { data } = await this.supabase.rpc("pg_advisory_unlock", {
        key: this.hashLockKey(lockKey),
      })
      logger.info(`Released advisory lock ${lockKey} with data:`, data)

      return data === true
    } catch (error) {
      logger.error(`Failed to release advisory lock ${lockKey}:`, error)
      return false
    }
  }

  /**
   * Release all advisory locks for this session
   */
  private async releaseAllAdvisoryLocks(): Promise<void> {
    try {
      await this.supabase.rpc("pg_advisory_unlock_all")
    } catch (error) {
      logger.error("Failed to release all advisory locks:", error)
    }
  }

  /**
   * Convert lock key to integer hash for PostgreSQL
   */
  private hashLockKey(lockKey: string): number {
    let hash = 0
    for (let i = 0; i < lockKey.length; i++) {
      const char = lockKey.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash)
  }

  /**
   * Cleanup when shutting down
   */
  async shutdown(): Promise<void> {
    logger.info("Shutting down AgentLockManager")

    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval)
      this.heartbeatInterval = null
    }

    await this.releaseAllLocks()
  }

  /**
   * Get diagnostic information about locks
   */
  async getDiagnostics(): Promise<{
    instanceId: string
    ownedAgents: string[]
    totalLocks: number
    staleLocks: number
  }> {
    try {
      const allLocks = await db.query.agentLocksTable.findMany()
      const staleThreshold = new Date(Date.now() - this.STALE_LOCK_THRESHOLD)
      const staleLocks = allLocks.filter((lock) => lock.lastHeartbeat < staleThreshold)

      return {
        instanceId: this.instanceId,
        ownedAgents: this.getOwnedAgents(),
        totalLocks: allLocks.length,
        staleLocks: staleLocks.length,
      }
    } catch (error) {
      logger.error("Failed to get diagnostics:", error)
      return {
        instanceId: this.instanceId,
        ownedAgents: this.getOwnedAgents(),
        totalLocks: 0,
        staleLocks: 0,
      }
    }
  }
}
