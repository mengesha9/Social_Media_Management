export interface EndpointUsage {
  used: number
  limit: number
  resetAt: Date
  dailyUsed?: number
  dailyLimit?: number
  dailyResetAt?: Date
}

export interface RateLimitHeaders {
  remaining: number
  limit: number
  reset: Date
}

export interface QuotaCheckResult {
  allowed: boolean
  reason?: string
  resetAt?: Date
  endpoint?: string
}
