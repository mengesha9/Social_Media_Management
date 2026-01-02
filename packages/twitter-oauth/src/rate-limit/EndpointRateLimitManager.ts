import { db, eq, quotaUsageTable } from "@squib/db"
import { TWITTER_RATE_LIMITS, TwitterEndpoint } from "./endpoint-config"
import { EndpointUsage, QuotaCheckResult, RateLimitHeaders } from "./types"
import { getNextDayReset, getNextResetTime, shouldResetWindow } from "./utils"

interface EndpointUsageData {
  used: number
  limit: number
  resetAt: string
  dailyUsed?: number
  dailyLimit?: number
  dailyResetAt?: string
}

export class EndpointRateLimitManager {
  private credentialsId: string
  private usage: Map<TwitterEndpoint, EndpointUsage>

  constructor(credentialsId: string) {
    this.credentialsId = credentialsId
    this.usage = new Map()
    this.initializeAllEndpoints()
  }

  private initializeAllEndpoints(): void {
    Object.values(TwitterEndpoint).forEach((endpoint) => {
      this.usage.set(endpoint, this.initializeEndpointUsage(endpoint))
    })
  }

  private initializeEndpointUsage(endpoint: TwitterEndpoint): EndpointUsage {
    const config = TWITTER_RATE_LIMITS[endpoint]
    const resetAt = getNextResetTime(config.windowMs)

    const usage: EndpointUsage = {
      used: 0,
      limit: config.limit,
      resetAt,
    }

    if (config.dailyLimit !== undefined) {
      usage.dailyUsed = 0
      usage.dailyLimit = config.dailyLimit
      usage.dailyResetAt = getNextDayReset()
    }

    return usage
  }

  async checkQuota(endpoint: TwitterEndpoint): Promise<QuotaCheckResult> {
    this.resetEndpointIfNeeded(endpoint)

    const usage = this.usage.get(endpoint)
    if (!usage) {
      return {
        allowed: false,
        reason: `Unknown endpoint: ${endpoint}`,
        endpoint,
      }
    }

    if (usage.used >= usage.limit) {
      return {
        allowed: false,
        reason: `Rate limit exceeded for ${endpoint}. Resets at ${usage.resetAt.toISOString()}`,
        resetAt: usage.resetAt,
        endpoint,
      }
    }

    if (usage.dailyLimit !== undefined && usage.dailyUsed !== undefined) {
      if (usage.dailyUsed >= usage.dailyLimit) {
        return {
          allowed: false,
          reason: `Daily limit exceeded for ${endpoint}. Resets at ${usage.dailyResetAt?.toISOString()}`,
          resetAt: usage.dailyResetAt,
          endpoint,
        }
      }
    }

    return { allowed: true }
  }

  async incrementQuota(endpoint: TwitterEndpoint, count: number = 1): Promise<void> {
    this.resetEndpointIfNeeded(endpoint)

    const usage = this.usage.get(endpoint)
    if (!usage) {
      return
    }

    usage.used += count

    if (usage.dailyUsed !== undefined) {
      usage.dailyUsed += count
    }

    await this.persistUsage()
  }

  async updateFromRateLimitHeaders(
    endpoint: TwitterEndpoint,
    headers: RateLimitHeaders,
  ): Promise<void> {
    const usage = this.usage.get(endpoint)
    if (!usage) {
      return
    }

    const actualUsed = headers.limit - headers.remaining

    console.log(`📊 updateFromRateLimitHeaders called:`, {
      credentialsId: this.credentialsId,
      endpoint,
      currentUsed: usage.used,
      twitterActualUsed: actualUsed,
      willSync: actualUsed > usage.used,
    })

    if (actualUsed > usage.used) {
      const previousUsed = usage.used
      const difference = actualUsed - previousUsed
      usage.used = actualUsed
      usage.resetAt = headers.reset

      console.log(`🔄 Synced ${endpoint} with Twitter rate limits:`, {
        credentialsId: this.credentialsId,
        endpoint,
        ourPreviousUsage: previousUsed,
        twitterActualUsage: actualUsed,
        difference,
        twitterRemaining: headers.remaining,
        twitterLimit: headers.limit,
        resetTime: headers.reset.toISOString(),
      })
      await this.persistUsage()
    }
  }

  getEndpointUsage(endpoint: TwitterEndpoint): EndpointUsage | undefined {
    this.resetEndpointIfNeeded(endpoint)
    return this.usage.get(endpoint)
  }

  getAllUsage(): Map<TwitterEndpoint, EndpointUsage> {
    Object.values(TwitterEndpoint).forEach((endpoint) => {
      this.resetEndpointIfNeeded(endpoint)
    })
    return new Map(this.usage)
  }

  private resetEndpointIfNeeded(endpoint: TwitterEndpoint): void {
    const usage = this.usage.get(endpoint)
    if (!usage) {
      return
    }

    if (shouldResetWindow(usage.resetAt)) {
      const config = TWITTER_RATE_LIMITS[endpoint]
      usage.used = 0
      usage.resetAt = getNextResetTime(config.windowMs)
    }

    if (usage.dailyResetAt && shouldResetWindow(usage.dailyResetAt)) {
      usage.dailyUsed = 0
      usage.dailyResetAt = getNextDayReset()
    }
  }

  async loadUsageFromDatabase(): Promise<void> {
    try {
      const record = await db
        .select()
        .from(quotaUsageTable)
        .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
        .limit(1)

      if (record.length > 0 && record[0].endpointUsage) {
        const endpointUsage = record[0].endpointUsage as Record<string, EndpointUsageData>

        Object.entries(endpointUsage).forEach(([endpoint, data]) => {
          const twitterEndpoint = endpoint as TwitterEndpoint
          if (Object.values(TwitterEndpoint).includes(twitterEndpoint)) {
            const usage: EndpointUsage = {
              used: data.used,
              limit: data.limit,
              resetAt: new Date(data.resetAt),
            }

            if (data.dailyUsed !== undefined && data.dailyLimit !== undefined) {
              usage.dailyUsed = data.dailyUsed
              usage.dailyLimit = data.dailyLimit
              usage.dailyResetAt = data.dailyResetAt ? new Date(data.dailyResetAt) : undefined
            }

            this.usage.set(twitterEndpoint, usage)
          }
        })
      }
    } catch (error) {
      console.error(`Failed to load endpoint usage for ${this.credentialsId}:`, error)
    }
  }

  private async persistUsage(): Promise<void> {
    try {
      const endpointUsage: Record<string, EndpointUsageData> = {}

      this.usage.forEach((usage, endpoint) => {
        const data: EndpointUsageData = {
          used: usage.used,
          limit: usage.limit,
          resetAt: usage.resetAt.toISOString(),
        }

        if (usage.dailyUsed !== undefined && usage.dailyLimit !== undefined) {
          data.dailyUsed = usage.dailyUsed
          data.dailyLimit = usage.dailyLimit
          data.dailyResetAt = usage.dailyResetAt?.toISOString()
        }

        endpointUsage[endpoint] = data
      })

      const existingRecord = await db
        .select()
        .from(quotaUsageTable)
        .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
        .limit(1)

      if (existingRecord.length > 0) {
        await db
          .update(quotaUsageTable)
          .set({
            endpointUsage,
            updatedAt: new Date(),
          })
          .where(eq(quotaUsageTable.credentialsId, this.credentialsId))
      } else {
        await db.insert(quotaUsageTable).values({
          credentialsId: this.credentialsId,
          monthlyReads: 0,
          monthlyWrites: 0,
          intervalTweets: 0,
          intervalStartTime: new Date(),
          monthStartTime: new Date(),
          endpointUsage,
        })
      }
    } catch (error) {
      console.error(`Failed to persist endpoint usage for ${this.credentialsId}:`, error)
    }
  }
}
