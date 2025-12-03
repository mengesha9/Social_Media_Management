import logger from "@squib/logger"

type DailyTopicsOldFormat = {
  topics: string[]
  setAt: string
  expiresAt: string
}

type DailyTopicsNewFormat = {
  topics: Array<{ topic: string; expiresAt: string }>
  setAt: string
}

type DailyTopicsData = DailyTopicsOldFormat | DailyTopicsNewFormat

/**
 * Get active daily topics from character data, handling both old and new formats.
 * Filters out expired topics and returns only active ones.
 *
 * @param dailyTopicsData - The dailyTopics data from character
 * @returns Array of active topic strings, or null if none are active
 */
export function getActiveDailyTopics(
  dailyTopicsData: DailyTopicsData | null | undefined,
): string[] | null {
  if (!dailyTopicsData) {
    return null
  }

  const now = new Date()

  // Check if it's old format (topics: string[], expiresAt: string)
  if (Array.isArray(dailyTopicsData.topics) && dailyTopicsData.topics.length > 0) {
    if (typeof dailyTopicsData.topics[0] === "string") {
      // Old format: single expiration for all topics
      const oldFormat = dailyTopicsData as DailyTopicsOldFormat
      const expiryDate = new Date(oldFormat.expiresAt)

      if (now <= expiryDate) {
        logger.info(`Using ${oldFormat.topics.length} daily topics (old format)`)
        return oldFormat.topics as string[]
      } else {
        logger.info("Daily topics have expired (old format), using normal topic selection")
        return null
      }
    } else {
      // New format: per-topic expiration
      const newFormat = dailyTopicsData as DailyTopicsNewFormat
      const activeTopics = newFormat.topics
        .filter((item) => {
          const expiryDate = new Date(item.expiresAt)
          return now <= expiryDate
        })
        .map((item) => item.topic)

      if (activeTopics.length > 0) {
        logger.info(
          `Using ${activeTopics.length} active daily topics (new format, ${newFormat.topics.length - activeTopics.length} expired)`,
        )
        return activeTopics
      } else {
        logger.info("All daily topics have expired (new format), using normal topic selection")
        return null
      }
    }
  }

  return null
}
