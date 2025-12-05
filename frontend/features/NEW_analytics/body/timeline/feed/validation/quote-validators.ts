/**
 * Validation utilities for Quote actions
 */

import { actionsTable, InferSelectModel, TwitterQuoteData } from "@squib/db"

export interface ValidationError {
  field?: string
  message: string
  severity: "error" | "warning"
}

export interface ValidationResult {
  valid: boolean
  errors: ValidationError[]
}

/**
 * Calculate how many days old a tweet is
 */
function getDaysOld(timestamp: string | Date): number {
  const tweetDate = new Date(timestamp)
  const now = new Date()
  const diffMs = now.getTime() - tweetDate.getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Check if content is meaningful commentary (not just quote)
 */
function hasUniqueCommentary(content: string): boolean {
  // Check if it's too short to be meaningful
  if (content.trim().length < 20) return false

  // Check if it's just generic phrases
  const genericPhrases = ["this", "interesting", "wow", "check this out", "look at this"]
  const lowerContent = content.toLowerCase()
  const isGeneric = genericPhrases.some(
    (phrase) => lowerContent === phrase || lowerContent === phrase + "!",
  )

  return !isGeneric
}

/**
 * Validate a quote action
 */
export function validateQuote(
  action: InferSelectModel<typeof actionsTable> & { data: TwitterQuoteData },
  content: string,
): ValidationResult {
  const errors: ValidationError[] = []
  const { data } = action

  // Get the quoted tweet
  const quotedTweet = (data as any).quotedTweet

  // 1. Quoted tweet availability
  if (!quotedTweet) {
    errors.push({
      field: "quotedTweet",
      message: "Quoted tweet is missing or unavailable",
      severity: "error",
    })
    return { valid: false, errors }
  }

  // 2. Character limit (Twitter limit is 280, leave some buffer)
  if (content.length > 280) {
    errors.push({
      field: "content",
      message: `Quote exceeds Twitter's character limit (${content.length}/280)`,
      severity: "error",
    })
  }

  // 3. Commentary quality check
  if (!hasUniqueCommentary(content)) {
    errors.push({
      field: "content",
      message:
        "Add meaningful commentary to provide value beyond the original tweet (minimum 20 characters)",
      severity: "error",
    })
  }

  // 4. Relevance check - warn about old tweets
  if (quotedTweet.timestamp) {
    const daysOld = getDaysOld(quotedTweet.timestamp)

    if (daysOld > 7) {
      errors.push({
        field: "relevance",
        message: `This tweet is ${daysOld} days old. Consider if it's still relevant to your audience.`,
        severity: "warning",
      })
    }

    if (daysOld > 30) {
      errors.push({
        field: "relevance",
        message: `This tweet is over a month old (${daysOld} days). Older content typically gets less engagement.`,
        severity: "warning",
      })
    }
  }

  // 5. Empty content check
  if (!content || content.trim().length === 0) {
    errors.push({
      field: "content",
      message: "Quote commentary cannot be empty",
      severity: "error",
    })
  }

  // 6. Engagement indicators - warn about low engagement quotes
  if (quotedTweet.likes !== undefined && quotedTweet.likes < 10) {
    errors.push({
      field: "engagement",
      message:
        "The quoted tweet has low engagement. Consider if it's valuable to share with your audience.",
      severity: "warning",
    })
  }

  // Determine if valid (only block on errors, not warnings)
  const hasErrors = errors.some((e) => e.severity === "error")

  return {
    valid: !hasErrors,
    errors,
  }
}

/**
 * Get engagement level indicator
 */
export function getEngagementLevel(
  likes: number,
  retweets: number,
): {
  level: string
  color: string
  description: string
} {
  const totalEngagement = likes + retweets * 2 // Weight retweets more

  if (totalEngagement > 10000) {
    return {
      level: "Viral",
      color: "text-purple-600 dark:text-purple-400",
      description: "High engagement - great opportunity",
    }
  }

  if (totalEngagement > 1000) {
    return {
      level: "High",
      color: "text-green-600 dark:text-green-400",
      description: "Good engagement",
    }
  }

  if (totalEngagement > 100) {
    return {
      level: "Moderate",
      color: "text-blue-600 dark:text-blue-400",
      description: "Decent engagement",
    }
  }

  return {
    level: "Low",
    color: "text-orange-600 dark:text-orange-400",
    description: "Limited engagement",
  }
}
