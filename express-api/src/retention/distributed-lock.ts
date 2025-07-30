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
      
      const acquired = result[0]?.acquired as boolean
      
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
    // Use a more robust hashing approach to minimize collisions
    const crypto = require('crypto')
    
    // Create SHA-256 hash of the key
    const hash = crypto.createHash('sha256').update(key).digest()
    
    // Convert first 8 bytes to a positive bigint that fits in PostgreSQL's bigint range
    // PostgreSQL bigint range is -9223372036854775808 to 9223372036854775807
    // We'll use only positive values for simplicity
    let result = 0n
    for (let i = 0; i < 8; i++) {
      result = (result << 8n) | BigInt(hash[i])
    }
    
    // Ensure the result fits in safe JavaScript number range and is positive
    // Max safe integer is 9007199254740991 (2^53 - 1)
    const maxSafeInt = BigInt(Number.MAX_SAFE_INTEGER)
    result = result % maxSafeInt
    
    return Number(result)
  }
}