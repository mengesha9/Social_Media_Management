import { db, sql } from "@squib/db"
import logger from "@squib/logger"

interface LockResult {
  acquired: boolean
  lockId?: string
}

export class DistributedLock {
  /**
   * Acquire a distributed lock using PostgreSQL advisory locks
   * @param key - Unique key for the lock
   * @param ttlSeconds - Time to live in seconds (default 5 minutes)
   * @returns Promise<LockResult>
   */
  static async acquire(key: string, ttlSeconds: number = 300): Promise<LockResult> {
    try {
      // Generate a numeric hash from the string key
      const lockId = this.hashKey(key)
      
      // Try to acquire advisory lock with timeout
      const result = await db.execute(
        sql`SELECT pg_try_advisory_lock(${lockId}) as acquired`
      )
      
      const acquired = result.rows[0]?.acquired as boolean
      
      if (acquired) {
        // Set up automatic release after TTL
        setTimeout(() => {
          this.release(key).catch(err => 
            logger.error(`[DistributedLock] Failed to auto-release lock ${key}:`, err)
          )
        }, ttlSeconds * 1000)
        
        logger.info(`[DistributedLock] Acquired lock for ${key}`)
        return { acquired: true, lockId: lockId.toString() }
      }
      
      return { acquired: false }
    } catch (error) {
      logger.error(`[DistributedLock] Error acquiring lock for ${key}:`, error)
      return { acquired: false }
    }
  }

  /**
   * Release a distributed lock
   * @param key - Unique key for the lock
   */
  static async release(key: string): Promise<void> {
    try {
      const lockId = this.hashKey(key)
      await db.execute(
        sql`SELECT pg_advisory_unlock(${lockId})`
      )
      logger.info(`[DistributedLock] Released lock for ${key}`)
    } catch (error) {
      logger.error(`[DistributedLock] Error releasing lock for ${key}:`, error)
    }
  }

  /**
   * Execute a function with a distributed lock
   * @param key - Unique key for the lock
   * @param fn - Function to execute
   * @param ttlSeconds - Time to live in seconds
   */
  static async withLock<T>(
    key: string,
    fn: () => Promise<T>,
    ttlSeconds: number = 300
  ): Promise<T | null> {
    const lock = await this.acquire(key, ttlSeconds)
    
    if (!lock.acquired) {
      logger.warn(`[DistributedLock] Could not acquire lock for ${key}, skipping execution`)
      return null
    }

    try {
      return await fn()
    } finally {
      await this.release(key)
    }
  }

  /**
   * Generate a numeric hash from a string key
   * PostgreSQL advisory locks require bigint
   */
  private static hashKey(key: string): number {
    let hash = 0
    for (let i = 0; i < key.length; i++) {
      const char = key.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash // Convert to 32-bit integer
    }
    return Math.abs(hash)
  }
}

// Alternative implementation using a lock table if advisory locks are not available
export class TableBasedLock {
  static async acquire(key: string, ttlSeconds: number = 300): Promise<LockResult> {
    try {
      const expiresAt = new Date(Date.now() + ttlSeconds * 1000)
      
      // Try to insert a lock record
      const result = await db.execute(sql`
        INSERT INTO distributed_locks (lock_key, expires_at, acquired_at)
        VALUES (${key}, ${expiresAt}, NOW())
        ON CONFLICT (lock_key) DO NOTHING
        RETURNING lock_key
      `)
      
      if (result.rowCount > 0) {
        return { acquired: true, lockId: key }
      }
      
      // Check if existing lock is expired
      const deleteResult = await db.execute(sql`
        DELETE FROM distributed_locks
        WHERE lock_key = ${key} AND expires_at < NOW()
        RETURNING lock_key
      `)
      
      if (deleteResult.rowCount > 0) {
        // Try to acquire again
        return this.acquire(key, ttlSeconds)
      }
      
      return { acquired: false }
    } catch (error) {
      logger.error(`[TableBasedLock] Error acquiring lock for ${key}:`, error)
      return { acquired: false }
    }
  }

  static async release(key: string): Promise<void> {
    try {
      await db.execute(sql`
        DELETE FROM distributed_locks
        WHERE lock_key = ${key}
      `)
    } catch (error) {
      logger.error(`[TableBasedLock] Error releasing lock for ${key}:`, error)
    }
  }
}