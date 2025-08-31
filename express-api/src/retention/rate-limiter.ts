import logger from "@squib/logger"

interface RateLimitEntry {
  count: number
  resetAt: number
}

export class RateLimiter {
  private limits = new Map<string, RateLimitEntry>()
  private readonly maxRequests: number
  private readonly windowMs: number
  private cleanupInterval: NodeJS.Timeout

  constructor(maxRequests: number = 10, windowMs: number = 60000) {
    this.maxRequests = maxRequests
    this.windowMs = windowMs
    
    // Clean up expired entries every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup()
    }, 60000)
  }

  /**
   * Check if a request is allowed
   * @param key - Unique identifier (e.g., userId, IP address)
   * @returns true if allowed, false if rate limited
   */
  isAllowed(key: string): boolean {
    const now = Date.now()
    const entry = this.limits.get(key)

    if (!entry || entry.resetAt < now) {
      // Create new entry or reset expired one
      this.limits.set(key, {
        count: 1,
        resetAt: now + this.windowMs
      })
      return true
    }

    if (entry.count >= this.maxRequests) {
      logger.warn(`[RateLimiter] Rate limit exceeded for key: ${key}`)
      return false
    }

    // Increment count
    entry.count++
    return true
  }

  /**
   * Get remaining requests for a key
   */
  getRemainingRequests(key: string): number {
    const entry = this.limits.get(key)
    if (!entry || entry.resetAt < Date.now()) {
      return this.maxRequests
    }
    return Math.max(0, this.maxRequests - entry.count)
  }

  /**
   * Get reset time for a key
   */
  getResetTime(key: string): number {
    const entry = this.limits.get(key)
    return entry?.resetAt || Date.now()
  }

  /**
   * Clean up expired entries
   */
  private cleanup() {
    const now = Date.now()
    for (const [key, entry] of this.limits) {
      if (entry.resetAt < now) {
        this.limits.delete(key)
      }
    }
  }

  /**
   * Destroy the rate limiter and clean up
   */
  destroy() {
    clearInterval(this.cleanupInterval)
    this.limits.clear()
  }
}

// Create rate limiters for different endpoints
export const emailTestRateLimiter = new RateLimiter(5, 60000) // 5 requests per minute
export const emailBulkRateLimiter = new RateLimiter(2, 3600000) // 2 requests per hour