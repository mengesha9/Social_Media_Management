/**
 * Validation utilities for Reply actions
 */

import { actionsTable, InferSelectModel, TwitterReplyData } from "@squib/db"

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
 * Analyze tone mismatch between parent and reply
 * Simple keyword-based sentiment analysis
 */
function analyzeTone(text: string): "positive" | "negative" | "neutral" | "question" {
  const lowerText = text.toLowerCase()

  // Question indicators
  if (lowerText.includes("?") || lowerText.match(/\b(why|how|what|when|where|who)\b/)) {
    return "question"
  }

  // Positive indicators
  const positiveWords = [
    "great",
    "awesome",
    "love",
    "excellent",
    "amazing",
    "thank",
    "congrats",
    "wonderful",
    "brilliant",
    "fantastic",
  ]
  const positiveCount = positiveWords.filter((word) => lowerText.includes(word)).length

  // Negative indicators
  const negativeWords = [
    "bad",
    "terrible",
    "hate",
    "awful",
    "wrong",
    "worst",
    "stupid",
    "disappointing",
    "failure",
    "disagree",
  ]
  const negativeCount = negativeWords.filter((word) => lowerText.includes(word)).length

  if (positiveCount > negativeCount && positiveCount > 0) return "positive"
  if (negativeCount > positiveCount && negativeCount > 0) return "negative"
  return "neutral"
}

/**
 * Validate a reply action
 */
export function validateReply(
  action: InferSelectModel<typeof actionsTable> & { data: TwitterReplyData },
  content: string,
): ValidationResult {
  const errors: ValidationError[] = []
  const { data } = action

  // Get the parent tweet
  const parentTweet = (data as any).replyingTo

  // 1. Parent tweet availability
  if (!parentTweet) {
    errors.push({
      field: "replyingTo",
      message: "Parent tweet is missing or unavailable",
      severity: "error",
    })
    return { valid: false, errors }
  }

  // 2. Character limit (Twitter limit is 280, leave some buffer)
  if (content.length > 280) {
    errors.push({
      field: "content",
      message: `Reply exceeds Twitter's character limit (${content.length}/280)`,
      severity: "error",
    })
  }

  // 3. Mention validation - check if reply mentions the original author
  const parentAuthor = parentTweet.username
  if (parentAuthor && !content.includes(`@${parentAuthor}`)) {
    errors.push({
      field: "content",
      message: `Consider mentioning @${parentAuthor} for better visibility`,
      severity: "warning",
    })
  }

  // 4. Tone analysis
  const parentTone = analyzeTone(parentTweet.text || "")
  const replyTone = analyzeTone(content)

  // Warn about tone mismatch (especially if replying negatively to a positive tweet)
  if (parentTone === "positive" && replyTone === "negative") {
    errors.push({
      field: "tone",
      message:
        "Your reply has a negative tone while the parent tweet is positive. Consider adjusting for better engagement.",
      severity: "warning",
    })
  }

  if (parentTone === "question" && replyTone !== "neutral" && !content.includes("?")) {
    errors.push({
      field: "tone",
      message: "The parent tweet asks a question. Consider providing a helpful answer.",
      severity: "warning",
    })
  }

  // 5. Thread awareness - warn about busy threads
  if (parentTweet.replies && parentTweet.replies > 50) {
    errors.push({
      field: "engagement",
      message: `This tweet has ${parentTweet.replies} replies. Your response may get buried in a busy thread.`,
      severity: "warning",
    })
  }

  // 6. Empty content check
  if (!content || content.trim().length === 0) {
    errors.push({
      field: "content",
      message: "Reply content cannot be empty",
      severity: "error",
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
 * Get tone display label
 */
export function getToneLabel(text: string): { label: string; color: string } {
  const tone = analyzeTone(text)

  switch (tone) {
    case "positive":
      return { label: "Positive", color: "text-green-600 dark:text-green-400" }
    case "negative":
      return { label: "Critical", color: "text-red-600 dark:text-red-400" }
    case "question":
      return { label: "Asking Question", color: "text-blue-600 dark:text-blue-400" }
    default:
      return { label: "Neutral", color: "text-muted-foreground" }
  }
}
