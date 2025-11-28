import { db, sql } from "@squib/db"
import logger from "@squib/logger"
import crypto from "crypto"

interface LockResult {
  acquired: boolean
  lockId?: string
}

interface LockOptions {
  ttlSeconds?: number
  autoRelease?: boolean
  maxRetries?: number
  retryDelayMs?: number
}

// track active locks to prevent double release
const activeLocks = new Map<string, { timeoutId: NodeJS.Timeout; acquiredAt: number }>()

export class DistributedLock {
  /**
   * Acquire a distributed lock using PostgreSQL advisory locks
   * @param key - Unique key for the lock
   * @param options - Lock options including TTL, auto-release, and retry settings
   * @returns Promise<LockResult>
   */
  static async acquire(
    key: string,
    options: LockOptions = {}
  ): Promise<LockResult> {
    const {
      ttlSeconds = 300,
      autoRelease = true,
      maxRetries = 0,
      retryDelayMs = 1000,
    } = options

    let attempt = 0
    const maxAttempts = maxRetries + 1

    while (attempt < maxAttempts) {
      try {
        const lockId = this.hashKey(key)

        const result = await db.execute(
          sql`SELECT pg_try_advisory_lock(${lockId}) as acquired`
        )

        const acquired = result[0]?.acquired as boolean

        if (acquired) {
          if (autoRelease) {
            const timeoutId = setTimeout(() => {
              this.release(key).catch((err) =>
                logger.error(
                  `[DistributedLock] Failed to auto-release lock ${key}:`,
                  err
                )
              )
              activeLocks.delete(key)
            }, ttlSeconds * 1000)

            activeLocks.set(key, {
              timeoutId,
              acquiredAt: Date.now(),
            })
          }

          logger.info(
            `[DistributedLock] Acquired lock for ${key}${attempt > 0 ? ` (after ${attempt} retries)` : ""}`
          )
          return { acquired: true, lockId: lockId.toString() }
        }

        if (attempt < maxAttempts - 1) {
          const delay = retryDelayMs * Math.pow(2, attempt)
          logger.debug(
            `[DistributedLock] Lock ${key} not available, retrying in ${delay}ms (attempt ${attempt + 1}/${maxAttempts})`
          )
          await new Promise((resolve) => setTimeout(resolve, delay))
          attempt++
          continue
        }

        logger.warn(
          `[DistributedLock] Could not acquire lock for ${key} after ${maxAttempts} attempts`
        )
        return { acquired: false }
      } catch (error) {
        logger.error(`[DistributedLock] Error acquiring lock for ${key}:`, error)

        if (attempt < maxAttempts - 1) {
          const delay = retryDelayMs * Math.pow(2, attempt)
          await new Promise((resolve) => setTimeout(resolve, delay))
          attempt++
          continue
        }

        return { acquired: false }
      }
    }

    return { acquired: false }
  }

  /**
   * Release a distributed lock
   * @param key - Unique key for the lock
   */
  static async release(key: string): Promise<void> {
    try {
      // clear any pending auto-release timeout
      const activeLock = activeLocks.get(key)
      if (activeLock) {
        clearTimeout(activeLock.timeoutId)
        activeLocks.delete(key)
        const holdDuration = Date.now() - activeLock.acquiredAt
        logger.debug(
          `[DistributedLock] Cleared auto-release timer for ${key} (held for ${holdDuration}ms)`
        )
      }

      const lockId = this.hashKey(key)
      const result = await db.execute(
        sql`SELECT pg_advisory_unlock(${lockId}) as released`
      )

      const released = result[0]?.released as boolean
      if (released) {
        logger.info(`[DistributedLock] Released lock for ${key}`)
      } else {
        logger.warn(
          `[DistributedLock] Attempted to release lock ${key} that was not held by this session`
        )
      }
    } catch (error) {
      logger.error(`[DistributedLock] Error releasing lock for ${key}:`, error)
      activeLocks.delete(key)
    }
  }

  /**
   * Execute a function with a distributed lock
   * @param key - Unique key for the lock
   * @param fn - Function to execute
   * @param ttlSeconds - Time to live in seconds (used as safety timeout)
   * @param maxRetries - Maximum number of retry attempts (default: 2)
   * @param retryDelayMs - Initial retry delay in milliseconds (default: 1000)
   */
  static async withLock<T>(
    key: string,
    fn: () => Promise<T>,
    ttlSeconds: number = 300,
    maxRetries: number = 2,
    retryDelayMs: number = 1000
  ): Promise<T | null> {
    const startTime = Date.now()

    const lock = await this.acquire(key, {
      ttlSeconds,
      autoRelease: false,
      maxRetries,
      retryDelayMs,
    })

    if (!lock.acquired) {
      logger.warn(
        `[DistributedLock] Could not acquire lock for ${key} after ${maxRetries + 1} attempts, skipping execution`
      )
      return null
    }

    try {
      const result = await fn()
      const executionTime = Date.now() - startTime
      logger.debug(
        `[DistributedLock] Executed function with lock ${key} in ${executionTime}ms`
      )
      return result
    } catch (error) {
      logger.error(
        `[DistributedLock] Error executing function with lock ${key}:`,
        error
      )
      throw error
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