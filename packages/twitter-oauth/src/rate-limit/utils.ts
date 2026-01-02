import { RateLimitHeaders } from "./types"

export function parseRateLimitHeaders(headers: Headers): RateLimitHeaders | null {
  try {
    // Twitter returns multiple rate limit headers:
    // - x-rate-limit-* (app-level monthly limits)
    // - x-user-limit-24hour-* (per-user daily limits)
    // - x-app-limit-24hour-* (app-wide daily limits)

    let remaining = headers.get("x-user-limit-24hour-remaining")
    let limit = headers.get("x-user-limit-24hour-limit")
    let reset = headers.get("x-user-limit-24hour-reset")

    if (!remaining || !limit || !reset) {
      remaining = headers.get("x-rate-limit-remaining")
      limit = headers.get("x-rate-limit-limit")
      reset = headers.get("x-rate-limit-reset")
    }

    if (!remaining || !limit || !reset) {
      return null
    }

    return {
      remaining: parseInt(remaining, 10),
      limit: parseInt(limit, 10),
      reset: new Date(parseInt(reset, 10) * 1000),
    }
  } catch (error) {
    return null
  }
}

export function shouldResetWindow(resetAt: Date): boolean {
  return new Date() >= resetAt
}

export function getNextResetTime(windowMs: number): Date {
  return new Date(Date.now() + windowMs)
}

export function getNextDayReset(): Date {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return tomorrow
}
