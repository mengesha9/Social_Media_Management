import { db, quotaUsageTable, eq } from '@squib/db'

export interface QuotaLimits {
  monthlyReads: number
  monthlyWrites: number
  maxTweetsPerInterval: number
  intervalMinutes: number
}

export interface QuotaUsage {
  monthlyReads: number
  monthlyWrites: number
  intervalTweets: number
  intervalStartTime: Date
  monthStartTime: Date
}

export interface TwitterRateLimitInfo {
  remaining: number
  limit: number
  reset: Date
}

export class TwitterQuotaManager {
  private limits: QuotaLimits
  private usage: QuotaUsage
  private readonly credentialsId: string

  constructor(credentialsId: string, limits?: Partial<QuotaLimits>) {
    this.credentialsId = credentialsId
    this.limits = {
      monthlyReads: 10000,
      monthlyWrites: 50000,
      maxTweetsPerInterval: 200,
      intervalMinutes: 15,
      ...limits
    }

    this.usage = this.initializeUsage()
  }

  private initializeUsage(): QuotaUsage {
    const now = new Date()
    return {
      monthlyReads: 0,
      monthlyWrites: 0,
      intervalTweets: 0,
      intervalStartTime: now,
      monthStartTime: new Date(now.getFullYear(), now.getMonth(), 1)
    }
  }

  private resetIfNeeded(): void {
    const now = new Date()
    
    // Reset monthly counters if we're in a new month
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    if (currentMonth > this.usage.monthStartTime) {
      this.usage.monthlyReads = 0
      this.usage.monthlyWrites = 0
      this.usage.monthStartTime = currentMonth
    }

    // Reset interval counters if interval has passed
    const intervalMs = this.limits.intervalMinutes * 60 * 1000
    if (now.getTime() - this.usage.intervalStartTime.getTime() >= intervalMs) {
      this.usage.intervalTweets = 0
      this.usage.intervalStartTime = now
    }
  }

  async checkQuota(operation: 'read' | 'write'): Promise<{ allowed: boolean; reason?: string }> {
    this.resetIfNeeded()

    if (operation === 'read') {
      if (this.usage.monthlyReads >= this.limits.monthlyReads) {
        return { 
          allowed: false, 
          reason: `Monthly read limit exceeded (${this.limits.monthlyReads})` 
        }
      }
    } else if (operation === 'write') {
      if (this.usage.monthlyWrites >= this.limits.monthlyWrites) {
        return { 
          allowed: false, 
          reason: `Monthly write limit exceeded (${this.limits.monthlyWrites})` 
        }
      }

      if (this.usage.intervalTweets >= this.limits.maxTweetsPerInterval) {
        const nextResetTime = new Date(
          this.usage.intervalStartTime.getTime() + 
          this.limits.intervalMinutes * 60 * 1000
        )
        return { 
          allowed: false, 
          reason: `Rate limit exceeded. Resets at ${nextResetTime.toISOString()}` 
        }
      }
    }

    return { allowed: true }
  }

  async incrementQuota(operation: 'read' | 'write', count: number = 1): Promise<void> {
    this.resetIfNeeded()

    if (operation === 'read') {
      this.usage.monthlyReads += count
    } else if (operation === 'write') {
      this.usage.monthlyWrites += count
      this.usage.intervalTweets += count
    }

    // In a real implementation, you would persist this to the database
    await this.persistUsage()
  }

  getUsageStats(): QuotaUsage & { limits: QuotaLimits } {
    this.resetIfNeeded()
    return {
      ...this.usage,
      limits: this.limits
    }
  }

  getRemainingQuota(): {
    monthlyReads: number
    monthlyWrites: number
    intervalTweets: number
    timeUntilIntervalReset: number
    timeUntilMonthReset: number
  } {
    this.resetIfNeeded()
    
    const now = new Date()
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
    const nextInterval = new Date(
      this.usage.intervalStartTime.getTime() + 
      this.limits.intervalMinutes * 60 * 1000
    )

    return {
      monthlyReads: Math.max(0, this.limits.monthlyReads - this.usage.monthlyReads),
      monthlyWrites: Math.max(0, this.limits.monthlyWrites - this.usage.monthlyWrites),
      intervalTweets: Math.max(0, this.limits.maxTweetsPerInterval - this.usage.intervalTweets),
      timeUntilIntervalReset: Math.max(0, nextInterval.getTime() - now.getTime()),
      timeUntilMonthReset: nextMonth.getTime() - now.getTime()
    }
  }

  private async persistUsage(): Promise<void> {
    try {
      // Upsert quota usage data to database
      const existingRecord = await db
        .select()
        .from(quotaUsageTable)
        .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
        .limit(1)

      if (existingRecord.length > 0) {
        // Update existing record
        await db
          .update(quotaUsageTable)
          .set({
            monthlyReads: this.usage.monthlyReads,
            monthlyWrites: this.usage.monthlyWrites,
            intervalTweets: this.usage.intervalTweets,
            intervalStartTime: this.usage.intervalStartTime,
            monthStartTime: this.usage.monthStartTime,
            updatedAt: new Date(),
          })
          .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
      } else {
        // Insert new record
        await db.insert(quotaUsageTable).values({
          credentialsId: this.credentialsId,
          monthlyReads: this.usage.monthlyReads,
          monthlyWrites: this.usage.monthlyWrites,
          intervalTweets: this.usage.intervalTweets,
          intervalStartTime: this.usage.intervalStartTime,
          monthStartTime: this.usage.monthStartTime,
        })
      }
    } catch (error) {
      console.error(`Failed to persist quota usage for ${this.credentialsId}:`, error)
      // Don't throw error - quota tracking shouldn't break the main flow
    }
  }

  async loadUsageFromDatabase(): Promise<void> {
    try {
      const record = await db
        .select()
        .from(quotaUsageTable)
        .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
        .limit(1)

      if (record.length > 0) {
        const usage = record[0]
        this.usage = {
          monthlyReads: usage.monthlyReads,
          monthlyWrites: usage.monthlyWrites,
          intervalTweets: usage.intervalTweets,
          intervalStartTime: usage.intervalStartTime,
          monthStartTime: usage.monthStartTime,
        }
      }
    } catch (error) {
      console.error(`Failed to load quota usage for ${this.credentialsId}:`, error)
      // Keep the initialized usage on error
    }
  }

  parseRateLimitHeaders(headers: Headers): TwitterRateLimitInfo | null {
    try {
      const remaining = headers.get('x-rate-limit-remaining')
      const limit = headers.get('x-rate-limit-limit')
      const reset = headers.get('x-rate-limit-reset')

      if (!remaining || !limit || !reset) {
        return null
      }

      return {
        remaining: parseInt(remaining, 10),
        limit: parseInt(limit, 10),
        reset: new Date(parseInt(reset, 10) * 1000) // Convert Unix timestamp to Date
      }
    } catch (error) {
      console.error('Failed to parse rate limit headers:', error)
      return null
    }
  }

  updateFromRateLimitHeaders(rateLimitInfo: TwitterRateLimitInfo): void {
    // Update our internal limits based on what Twitter reports
    // This helps us stay more accurate to Twitter's actual limits
    const now = new Date()
    
    // If the reset time is in the future and we have fewer remaining requests
    // than our internal counter suggests, adjust our usage
    if (rateLimitInfo.reset > now) {
      const timeUntilReset = rateLimitInfo.reset.getTime() - now.getTime()
      const minutesUntilReset = Math.ceil(timeUntilReset / (1000 * 60))
      
      // Update interval limits if this appears to be a 15-minute window
      if (minutesUntilReset <= 15) {
        const expectedRemaining = this.limits.maxTweetsPerInterval - this.usage.intervalTweets
        
        // If Twitter reports fewer remaining than we expect, sync our usage
        if (rateLimitInfo.remaining < expectedRemaining) {
          const actualUsed = rateLimitInfo.limit - rateLimitInfo.remaining
          this.usage.intervalTweets = actualUsed
          this.usage.intervalStartTime = new Date(rateLimitInfo.reset.getTime() - (15 * 60 * 1000))
          
          // Rate limit sync info (debug only)
          if (process.env.NODE_ENV === 'development' && process.env.OAUTH_DEBUG === 'true') {
            console.log('🔄 Synced quota usage with Twitter rate limits:', {
              twitterRemaining: rateLimitInfo.remaining,
              twitterLimit: rateLimitInfo.limit,
              ourUsage: this.usage.intervalTweets,
              resetTime: rateLimitInfo.reset.toISOString()
            })
          }
        }
      }
    }
  }
}