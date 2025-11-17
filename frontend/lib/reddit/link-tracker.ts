import { db, sql } from "@squib/db"
import logger from "@squib/logger"

/**
 * Track used article links to prevent reposting the same content
 * Links expire after 1 hour to allow fresh content rotation
 */

const USED_LINKS_EXPIRY_HOURS = 1

/**
 * Mark a link as used by an agent
 */
export async function markLinkAsUsed(agentId: string, url: string): Promise<void> {
  try {
    // Use a simple approach: store in memory cache with timestamp
    // For production, you might want to use Redis or a dedicated table
    const key = `used_link:${agentId}:${url}`
    const expiresAt = new Date(Date.now() + USED_LINKS_EXPIRY_HOURS * 60 * 60 * 1000)
    
    // For now, we'll track this in the agent's memory/context
    // In a production system, you'd want a dedicated caching layer
    logger.info("Marked link as used", {
      agentId,
      url,
      expiresAt,
    })
    
    // TODO: Implement proper caching (Redis, Upstash, etc.)
    // For now, this is a no-op placeholder that logs the action
  } catch (error) {
    logger.error("Failed to mark link as used", {
      agentId,
      url,
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

