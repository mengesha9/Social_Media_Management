import logger from "@squib/logger"
import { RedditOAuthClient } from "@squib/reddit-oauth"

/**
 * Structured subreddit posting requirements
 */
export interface SubredditRequirements {
  subreddit: string
  
  // Post type restrictions
  allowsSelfPosts: boolean
  allowsLinkPosts: boolean
  allowsImagePosts: boolean
  allowsVideoPosts: boolean
  allowsPollPosts: boolean
  
  // Flair requirements
  flairRequired: boolean
  flairPosition?: "left" | "right"
  
  // Content restrictions
  bodyTextRestricted: boolean
  titleRestricted: boolean
  
  // Posting rules
  minTitleLength?: number
  maxTitleLength?: number
  minBodyLength?: number
  maxBodyLength?: number
  
  // Community guidelines
  guidelines?: string[]
  rules?: Array<{
    shortName: string
    description?: string
    kind: string
  }>
  
  // Submission type
  submissionType?: "link" | "self" | "any"
  
  // NSFW/Spoiler
  isNSFW?: boolean
  allowNSFW?: boolean
  
  // Metadata
  checkedAt: Date
  source: "subreddit_about" | "rules" | "fallback"
}

/**
 * Service for checking and caching subreddit requirements
 */
export class SubredditRequirementsService {
  private oauthClient: RedditOAuthClient
  private cache: Map<string, { requirements: SubredditRequirements; expiresAt: Date }> = new Map()
  private readonly CACHE_DURATION_MS = 1000 * 60 * 30 // 30 minutes

  constructor(oauthClient: RedditOAuthClient) {
    this.oauthClient = oauthClient
  }

  /**
   * Get comprehensive subreddit requirements
   * Uses multiple API endpoints with fallback strategy
   */
  async getRequirements(subreddit: string): Promise<SubredditRequirements> {
    // Check cache first
    const cached = this.cache.get(subreddit)
    if (cached && cached.expiresAt > new Date()) {
      logger.debug("Using cached subreddit requirements", {
        subreddit,
        source: cached.requirements.source,
      })
      return cached.requirements
    }

    logger.info("Fetching subreddit requirements", { subreddit })

    // Try subreddit about endpoint (most reliable), fallback to permissive defaults
    let requirements = await this.trySubredditAbout(subreddit)
    if (!requirements) {
      requirements = this.getFallbackRequirements(subreddit)
    }

    // Enhance with rules if available
    await this.enrichWithRules(requirements)

    // Cache the result
    this.cache.set(subreddit, {
      requirements,
      expiresAt: new Date(Date.now() + this.CACHE_DURATION_MS),
    })

    logger.info("Subreddit requirements fetched", {
      subreddit,
      source: requirements.source,
      allowsSelfPosts: requirements.allowsSelfPosts,
      allowsLinkPosts: requirements.allowsLinkPosts,
      flairRequired: requirements.flairRequired,
    })

    return requirements
  }

  /**
   * Try the /about endpoint (reliable and works for most subreddits)
   */
  private async trySubredditAbout(subreddit: string): Promise<SubredditRequirements | null> {
    try {
      const response = await this.oauthClient.getSubreddit(subreddit)
      const data = response?.data || response

      if (!data) {
        logger.warn("Subreddit about API returned no data", { subreddit })
        return null
      }

      logger.debug("Subreddit about API response", {
        subreddit,
        submissionType: data.submission_type,
        linkFlairEnabled: data.link_flair_enabled,
      })

      // Parse submission_type: "any", "link", or "self"
      const submissionType = data.submission_type || "any"
      
      return {
        subreddit,
        allowsSelfPosts: submissionType === "any" || submissionType === "self",
        allowsLinkPosts: submissionType === "any" || submissionType === "link",
        allowsImagePosts: submissionType !== "self", // Assume true for link/any
        allowsVideoPosts: submissionType !== "self",
        allowsPollPosts: submissionType === "any" || submissionType === "self",
        flairRequired: Boolean(data.link_flair_enabled && data.require_link_flair),
        bodyTextRestricted: false,
        titleRestricted: false,
        isNSFW: data.over18,
        allowNSFW: data.over18,
        submissionType: submissionType,
        checkedAt: new Date(),
        source: "subreddit_about",
      }
    } catch (error) {
      logger.debug("Subreddit about API not available", {
        subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
      return null
    }
  }

  /**
   * Fallback requirements (permissive defaults)
   */
  private getFallbackRequirements(subreddit: string): SubredditRequirements {
    logger.warn("Using fallback requirements", { subreddit })
    
    return {
      subreddit,
      allowsSelfPosts: true,
      allowsLinkPosts: true,
      allowsImagePosts: true,
      allowsVideoPosts: true,
      allowsPollPosts: true,
      flairRequired: false,
      bodyTextRestricted: false,
      titleRestricted: false,
      checkedAt: new Date(),
      source: "fallback",
    }
  }

  /**
   * Enrich requirements with subreddit rules
   */
  private async enrichWithRules(requirements: SubredditRequirements): Promise<void> {
    try {
      const rulesResponse = await this.oauthClient.getSubredditRules(requirements.subreddit)
      const rules = rulesResponse?.rules || rulesResponse || []

      if (Array.isArray(rules) && rules.length > 0) {
        requirements.rules = rules.map((rule: any) => ({
          shortName: rule.short_name || rule.violation_reason,
          description: rule.description,
          kind: rule.kind || "all",
        }))
        
        logger.debug("Enriched with subreddit rules", {
          subreddit: requirements.subreddit,
          ruleCount: requirements.rules.length,
        })
      }
    } catch (error) {
      logger.debug("Could not fetch subreddit rules", {
        subreddit: requirements.subreddit,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  /**
   * Format requirements as text for AI prompt
   */
  formatForAI(requirements: SubredditRequirements): string {
    const parts: string[] = []

    parts.push(`## r/${requirements.subreddit} Posting Guidelines`)
    parts.push("")

    // Post type restrictions
    const allowedTypes: string[] = []
    if (requirements.allowsSelfPosts) allowedTypes.push("text posts")
    if (requirements.allowsLinkPosts) allowedTypes.push("link posts")
    if (requirements.allowsImagePosts) allowedTypes.push("image posts")
    if (requirements.allowsVideoPosts) allowedTypes.push("video posts")
    if (requirements.allowsPollPosts) allowedTypes.push("polls")
    
    if (allowedTypes.length > 0) {
      parts.push(`**Allowed post types:** ${allowedTypes.join(", ")}`)
    }

    if (requirements.submissionType) {
      parts.push(`**Submission type:** ${requirements.submissionType}`)
    }

    // Flair requirement
    if (requirements.flairRequired) {
      parts.push(`**⚠️ POST FLAIR REQUIRED** - All posts must have a flair tag`)
    }

    // Length restrictions
    if (requirements.minTitleLength || requirements.maxTitleLength) {
      const titleRange = []
      if (requirements.minTitleLength) titleRange.push(`minimum ${requirements.minTitleLength} characters`)
      if (requirements.maxTitleLength) titleRange.push(`maximum ${requirements.maxTitleLength} characters`)
      parts.push(`**Title length:** ${titleRange.join(", ")}`)
    }

    // Content restrictions
    if (requirements.bodyTextRestricted) {
      parts.push(`**⚠️ Body text restrictions apply** - Follow community guidelines`)
    }

    if (requirements.titleRestricted) {
      parts.push(`**⚠️ Title format restrictions apply** - Check required patterns`)
    }

    // NSFW
    if (requirements.isNSFW) {
      parts.push(`**NSFW subreddit** - Adult content allowed`)
    }

    // Rules
    if (requirements.rules && requirements.rules.length > 0) {
      parts.push("")
      parts.push("**Community Rules:**")
      requirements.rules.slice(0, 5).forEach((rule, i) => {
        parts.push(`${i + 1}. ${rule.shortName}${rule.description ? `: ${rule.description.slice(0, 100)}` : ""}`)
      })
      if (requirements.rules.length > 5) {
        parts.push(`... and ${requirements.rules.length - 5} more rules`)
      }
    }

    // Guidelines
    if (requirements.guidelines && requirements.guidelines.length > 0) {
      parts.push("")
      parts.push("**Additional Guidelines:**")
      requirements.guidelines.slice(0, 3).forEach((guideline) => {
        parts.push(`- ${guideline}`)
      })
    }

    parts.push("")
    parts.push(`*Requirements checked at ${requirements.checkedAt.toISOString()}*`)

    return parts.join("\n")
  }

  /**
   * Clear cached requirements for a subreddit
   */
  clearCache(subreddit?: string): void {
    if (subreddit) {
      this.cache.delete(subreddit)
      logger.debug("Cleared subreddit requirements cache", { subreddit })
    } else {
      this.cache.clear()
      logger.debug("Cleared all subreddit requirements cache")
    }
  }
}
