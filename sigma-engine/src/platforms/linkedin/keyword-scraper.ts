/**
 * LinkedIn Keyword Search Scraper
 *
 * Scrapes LinkedIn posts from keyword search URLs using Apify actor.
 */
import logger from "@squib/logger"
import { ApifyClient } from "apify-client"
import { getCookieManager } from "./cookie-manager"

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Raw LinkedIn post data as returned by Apify actor
 */
export interface RawLinkedInPost {
  urn: string // URN in format: urn:li:activity:...
  text?: string // Post content text
  url?: string // Full LinkedIn post URL
  postedAtTimestamp?: number // Unix timestamp
  postedAtISO?: string // ISO 8601 timestamp (preferred for date parsing)
  timeSincePosted?: string // Human-readable time (e.g., "2w")
  isRepost?: boolean
  authorType?: string // "Person" or "Company"
  authorProfileUrl?: string // Author's LinkedIn profile URL
  authorProfileId?: string // Author's profile ID
  authorHeadline?: string // Author's professional headline
  authorFullName?: string // Author's full name
  image?: string // Main post image URL
  images?: string[] // Array of image URLs
  numShares?: number
  numLikes?: number
  numComments?: number
  author?: {
    firstName?: string
    lastName?: string
    occupation?: string
    id?: string
    publicId?: string
    profileId?: string
    picture?: string
    backgroundImage?: string
  }
  [key: string]: unknown // Allow additional fields from Apify response
}

/**
 * Scraped author data (normalized for DB schema)
 */
export interface ScrapedLinkedInAuthor {
  name: string // 1-255 chars, required
  title: string // 1-500 chars, required (professional headline)
  authorURL?: string // LinkedIn profile URL
  experience?: {
    company: string
    isCurrent: boolean
    title?: string
    startDate?: Date
    endDate?: Date
    location?: string
    description?: string
  }[]
  education?: {
    name: string // Institution name, required
    title?: string // Degree
    startDate?: Date
    endDate?: Date
    description?: string
  }[]
}

/**
 * Scraped post data (normalized for DB schema)
 */
export interface ScrapedLinkedInPost {
  postId: string // The URN (CRITICAL - used for deduplication)
  content: string // 1-3000 chars, required
  postedAt: Date // Original publish timestamp
  author: ScrapedLinkedInAuthor // Nested author data
}

/**
 * Options for keyword search scraping
 */
export interface KeywordScrapeOptions {
  searchUrl: string // LinkedIn search URL
  maxResults?: number // Max posts per scrape (1-10, default: 5)
  sortByLatest?: boolean // Sort by latest date (adds sortBy="date_posted")
  accountLabel?: string // Label for which LinkedIn account was used (for tracking, NOT cookies)
  dryRun?: boolean // If true, skip DB operations (this scraper doesn't touch DB, but flag is for consistency/clarity)
}

/**
 * Metadata about the scrape operation
 */
export interface KeywordScrapeMetadata {
  postsScraped: number // Raw count from Apify
  postsReturned: number // After validation/filtering
  accountLabel?: string // Which account was used
  startedAt: Date
  completedAt: Date
  durationMs: number
}

/**
 * Result of keyword search scraping
 */
export interface KeywordScrapeResult {
  posts: ScrapedLinkedInPost[]
  metadata: KeywordScrapeMetadata
}

/**
 * Dry-run output format (for QA/testing - not used in production)
 * Includes authors as a separate deduplicated array
 */
export interface KeywordScrapeDryRunResult {
  metadata: {
    keywordSearchId?: string
    scrapedAt: string
    totalPosts: number
    searchUrl: string
    accountLabel?: string
  }
  authors: ScrapedLinkedInAuthor[]
  posts: ScrapedLinkedInPost[]
}

/**
 * Configuration for Apify actor input
 */
interface ApifyRunOptions {
  urls: string[]
  cookie: unknown[]
  userAgent: string
  proxy: {
    useApifyProxy: boolean
    apifyProxyCountry?: string
    proxyUrls?: string[] // Custom proxy URLs (used when useApifyProxy=false)
  }
  limitPerSource?: number
  minDelay?: number
  maxDelay?: number
  deepScrape?: boolean
  rawData?: boolean
}

// ============================================================================
// LinkedIn Keyword Scraper Class
// ============================================================================

export class LinkedInKeywordScraper {
  private client: ApifyClient
  private readonly actorId = "curious_coder/linkedin-post-search-scraper"
  private cookieManager: ReturnType<typeof getCookieManager>

  constructor() {
    const apiToken = process.env.APIFY_API_TOKEN
    if (!apiToken) {
      throw new Error("APIFY_API_TOKEN environment variable not found")
    }
    this.client = new ApifyClient({
      token: apiToken,
    })

    // Use singleton cookie manager (persists rotation state across requests)
    const cooldownMinutes = parseInt(
      process.env.LINKEDIN_COOKIE_FAILURE_COOLDOWN_MINUTES || "30",
      10,
    )
    this.cookieManager = getCookieManager(cooldownMinutes)
  }

  /**
   * Modify LinkedIn search URL to sort by latest date
   * LinkedIn requires sortBy="date_posted" (with quotes) to sort by latest
   */
  private modifyUrlForSortByLatest(url: string): string {
    try {
      const urlObj = new URL(url)
      // Check if this is a LinkedIn search URL
      if (urlObj.pathname.includes("/search/results/")) {
        // Remove existing sortBy parameter if present
        urlObj.searchParams.delete("sortBy")
        // Add sortBy="date_posted" to sort by latest (LinkedIn expects the value with quotes)
        urlObj.searchParams.set("sortBy", '"date_posted"')
        return urlObj.toString()
      }
      // Not a search URL, return as-is
      return url
    } catch (error) {
      // Invalid URL, return as-is
      logger.warn(`Invalid URL format, skipping sort modification: ${url}`, { error })
      return url
    }
  }

  /**
   * Extract URN from LinkedIn post data
   * URN is critical for deduplication
   */
  private extractURN(post: RawLinkedInPost): string | null {
    // URN is directly available in the 'urn' field from Apify
    if (post.urn && post.urn.startsWith("urn:li:")) {
      return post.urn
    }

    // Fallback: Try to extract from URL if available
    if (post.url) {
      // URL format: https://linkedin.com/feed/update/urn:li:activity:...
      const urnMatch = post.url.match(/urn:li:(?:activity|share|ugcPost):[0-9]+/)
      if (urnMatch) {
        return urnMatch[0]
      }

      // Alternative URL format: ...activity-1234567890...
      const activityMatch = post.url.match(/activity-(\d+)/)
      if (activityMatch) {
        return `urn:li:activity:${activityMatch[1]}`
      }
    }

    // Last resort: Search entire object for URN pattern
    const postString = JSON.stringify(post)
    const urnPattern = /urn:li:(?:activity|share|ugcPost):[0-9]+/
    const match = postString.match(urnPattern)
    if (match) {
      return match[0]
    }

    return null
  }

  /**
   * Extract author name from LinkedIn profile URL
   * LinkedIn URLs are in format: https://www.linkedin.com/in/{name-with-dashes}
   * We can convert dashes to spaces and capitalize
   * Example: /in/suraj-kumar-331a58349 -> "Suraj Kumar 331a58349"
   * We'll remove numeric suffixes if present
   */
  private extractNameFromUrl(url: string): string | null {
    try {
      const urlObj = new URL(url)
      const pathParts = urlObj.pathname.split("/").filter((p) => p)

      // Look for /in/{name} pattern
      const inIndex = pathParts.indexOf("in")
      if (inIndex >= 0 && inIndex < pathParts.length - 1) {
        const nameSlug = pathParts[inIndex + 1]
        // Remove query params if present in the slug
        const nameWithoutParams = nameSlug.split("?")[0]

        // Split by dashes
        const parts = nameWithoutParams.split("-")

        // Remove trailing numeric/alphanumeric ID if present (e.g., "331a58349")
        // Keep only parts that are mostly letters
        const nameParts = parts.filter((part) => {
          // If part is mostly letters (at least 50% letters), keep it
          const letterCount = (part.match(/[a-zA-Z]/g) || []).length
          return letterCount > part.length * 0.5 || part.length <= 2
        })

        if (nameParts.length === 0) {
          return null
        }

        // Convert to proper case: capitalize first letter of each word
        const name = nameParts
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
          .join(" ")

        return name || null
      }
    } catch (error) {
      logger.debug("Failed to extract name from URL", { url, error })
    }
    return null
  }

  /**
   * Transform raw Apify author data to normalized schema
   */
  private transformAuthor(post: RawLinkedInPost): ScrapedLinkedInAuthor {
    // Apify provides author data at top level AND in nested author object
    // Prefer top-level fields, fallback to nested author object

    // Log what we're receiving for debugging
    const hasAuthorFullName = !!post.authorFullName
    const hasAuthorObject = !!post.author
    const hasAuthorHeadline = !!post.authorHeadline

    if (!hasAuthorFullName && !hasAuthorObject) {
      logger.warn("Post missing author data - checking all fields", {
        availableFields: Object.keys(post).filter(
          (k) => k.toLowerCase().includes("author") || k.toLowerCase().includes("name"),
        ),
        postUrn: post.urn?.substring(0, 50),
        sampleData: JSON.stringify(post).substring(0, 500),
      })
    }

    // Build author URL first (we'll use it to extract name if needed)
    let authorURL: string | undefined
    if (post.authorProfileUrl) {
      authorURL = post.authorProfileUrl
    } else if ((post as any).authorProfileUrl) {
      authorURL = (post as any).authorProfileUrl
    } else if (post.author?.publicId) {
      authorURL = `https://www.linkedin.com/in/${post.author.publicId}`
    } else if (post.authorProfileId) {
      authorURL = `https://www.linkedin.com/in/${post.authorProfileId}`
    } else if ((post.author as any)?.profileUrl) {
      authorURL = (post.author as any).profileUrl
    }

    // Try multiple possible field names that Apify might use
    let authorName =
      post.authorFullName ||
      (post as any).authorName ||
      (post as any).author_name ||
      (post.author?.firstName && post.author?.lastName
        ? `${post.author.firstName} ${post.author.lastName}`
        : post.author?.firstName ||
          post.author?.lastName ||
          (post.author as any)?.name ||
          (post.author as any)?.fullName ||
          null)

    // If we still don't have a name but we have a URL, extract from URL
    if (!authorName && authorURL) {
      const extractedName = this.extractNameFromUrl(authorURL)
      if (extractedName) {
        authorName = extractedName
        logger.debug("Extracted author name from URL", {
          url: authorURL,
          extractedName,
        })
      }
    }

    // Final fallback to "Unknown"
    if (!authorName) {
      authorName = "Unknown"
      logger.warn("Author name is Unknown - could not extract from Apify data or URL", {
        postUrn: post.urn?.substring(0, 50),
        hasAuthorFullName,
        hasAuthorObject,
        authorObjectKeys: post.author ? Object.keys(post.author) : [],
        authorURL,
      })
    }

    const authorHeadline =
      post.authorHeadline ||
      (post as any).authorHeadline ||
      (post as any).author_headline ||
      post.author?.occupation ||
      (post.author as any)?.headline ||
      (post.author as any)?.title ||
      ""

    return {
      name: authorName,
      title: authorHeadline,
      authorURL,
      // Experience and education extraction would require deepScrape
      // For now, leave as undefined (can be enriched later)
      experience: undefined,
      education: undefined,
    }
  }

  /**
   * Transform raw Apify post data to normalized schema
   */
  private transformPost(post: RawLinkedInPost): ScrapedLinkedInPost {
    // Extract URN - this is CRITICAL for deduplication
    const urn = this.extractURN(post)
    if (!urn) {
      throw new Error("Post missing URN - cannot transform")
    }

    // Transform content - ensure it's within 1-3000 chars
    const content = (post.text || "").slice(0, 3000)
    if (content.length === 0) {
      throw new Error("Post content is required and cannot be empty")
    }

    // Parse postedAt date - Apify provides postedAtISO (preferred)
    let postedAt: Date
    if (post.postedAtISO) {
      postedAt = new Date(post.postedAtISO)
    } else if (post.postedAtTimestamp) {
      postedAt = new Date(post.postedAtTimestamp * 1000) // Convert Unix timestamp to Date
    } else {
      throw new Error("Post missing postedAt timestamp")
    }

    // Validate date
    if (isNaN(postedAt.getTime())) {
      throw new Error("Post has invalid postedAt date")
    }

    // Transform author
    const author = this.transformAuthor(post)

    return {
      postId: urn,
      content,
      postedAt,
      author,
    }
  }

  /**
   * Get authentication config with cookie rotation
   * Uses CookieManager to get next account in rotation
   * Throws descriptive error if no accounts available (circuit breaker open)
   */
  private getAuthConfig(): {
    cookie: unknown[]
    userAgent: string
    accountId: string
    proxyUrl: string
  } {
    // Get next account in rotation
    const account = this.cookieManager.getNextAccount()
    if (!account) {
      // Provide detailed error based on why no accounts are available
      const status = this.cookieManager.getStatus()
      const timeUntilAvailable = this.cookieManager.getTimeUntilNextAvailable()

      if (status.inGlobalCooldown) {
        throw new Error(
          `LinkedIn scraping temporarily disabled (global cooldown). ` +
            `Retry after: ${status.globalCooldownUntil}. ` +
            `Consecutive failures: ${status.consecutiveGlobalFailures}`,
        )
      }

      if (status.quarantinedAccounts === status.totalAccounts) {
        throw new Error(
          `All ${status.totalAccounts} LinkedIn accounts are quarantined due to auth errors. ` +
            `Accounts need cookie refresh: ${this.cookieManager.getQuarantinedAccounts().join(", ")}`,
        )
      }

      if (timeUntilAvailable !== null && timeUntilAvailable > 0) {
        const minutesUntil = Math.ceil(timeUntilAvailable / 60000)
        throw new Error(
          `All LinkedIn accounts temporarily unavailable. ` +
            `Next account available in ~${minutesUntil} minutes. ` +
            `Failed: ${status.failedAccounts}, Quarantined: ${status.quarantinedAccounts}`,
        )
      }

      throw new Error("No available LinkedIn cookie accounts")
    }

    if (account.cookies.length === 0) {
      throw new Error(
        "LinkedIn cookies array is empty. Check cookie files or LINKEDIN_COOKIES_JSON environment variable",
      )
    }

    logger.debug("Using account for scrape", {
      accountId: account.id,
      cookieCount: account.cookies.length,
      hasProxy: !!account.proxyUrl,
      totalAccounts: this.cookieManager.getTotalAccountCount(),
      availableAccounts: this.cookieManager.getAvailableAccountCount(),
      quarantinedAccounts: this.cookieManager.getQuarantinedAccountCount(),
    })

    return {
      cookie: account.cookies,
      userAgent: account.userAgent,
      accountId: account.id,
      proxyUrl: account.proxyUrl,
    }
  }

  /**
   * Scrape LinkedIn posts from a keyword search URL
   *
   * This scraper does NOT touch the database - it only performs scraping and transformation.
   * The dryRun flag exists for clarity/consistency and to return a different output format
   * suitable for JSON export (includes deduplicated authors array).
   *
   * This dry-run path exists for QA/testing and is not used in production.
   */
  async scrapeKeywordSearch(options: KeywordScrapeOptions): Promise<KeywordScrapeResult> {
    const startedAt = new Date()
    const maxRetries = this.cookieManager.getTotalAccountCount() || 1
    let lastError: Error | null = null
    let lastAccountId: string | null = null

    // Retry loop: try each account until one succeeds or all fail
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        logger.info(
          `Starting LinkedIn keyword search scrape (attempt ${attempt + 1}/${maxRetries})`,
          {
            searchUrl: options.searchUrl,
            maxResults: options.maxResults || 5,
            sortByLatest: options.sortByLatest || false,
          },
        )

        // Get authentication config (with rotation)
        const authConfig = this.getAuthConfig()
        lastAccountId = authConfig.accountId

        logger.info(`Using account for scrape`, {
          accountId: authConfig.accountId,
          attempt: attempt + 1,
          maxRetries,
        })

        // Modify URL for sorting if requested
        let processedUrl = options.searchUrl
        if (options.sortByLatest) {
          processedUrl = this.modifyUrlForSortByLatest(options.searchUrl)
          logger.info("Sort by latest enabled - URL modified", {
            originalUrl: options.searchUrl,
            modifiedUrl: processedUrl,
          })
        }

        // Apply conservative defaults (safety first)
        const maxResults = Math.min(options.maxResults || 5, 10) // Max 10 posts per scrape
        const minDelay = 20 // Conservative delay (seconds)
        const maxDelay = 40 // Conservative delay (seconds)

        // Use account's dedicated proxy (each account has its own sticky IP)
        // This prevents LinkedIn from seeing multiple accounts from the same IP
        const apifyInput: ApifyRunOptions = {
          urls: [processedUrl],
          cookie: authConfig.cookie,
          userAgent: authConfig.userAgent,
          proxy: {
            useApifyProxy: false,
            proxyUrls: [authConfig.proxyUrl],
          },
          limitPerSource: maxResults,
          minDelay,
          maxDelay,
          deepScrape: false, // Start with false for safety
          // Enable rawData to get more complete author information
          // This may help if author names are missing
          rawData: process.env.LINKEDIN_ENABLE_RAW_DATA === "true" || false,
        }

        // Log input (sanitized - no secrets)
        logger.info("Apify actor input prepared", {
          urls: apifyInput.urls,
          cookieCount: apifyInput.cookie.length,
          hasUserAgent: !!apifyInput.userAgent,
          usingDedicatedProxy: true,
          proxyUrl: authConfig.proxyUrl.replace(/:.*@/, ":***@"), // Hide credentials
          limitPerSource: apifyInput.limitPerSource,
          accountId: authConfig.accountId,
        })

        // Run the Apify actor
        logger.info(`Starting Apify actor: ${this.actorId}`, { accountId: authConfig.accountId })
        const run = await this.client.actor(this.actorId).start(apifyInput)

        logger.info(`Apify run started`, { runId: run.id, accountId: authConfig.accountId })

        // Wait for the run to finish
        const finishedRun = await this.client.run(run.id).waitForFinish()

        if (finishedRun.status !== "SUCCEEDED") {
          const errorMessage = finishedRun.statusMessage || "Unknown error"
          const error = new Error(
            `Apify run failed with status: ${finishedRun.status}. Message: ${errorMessage}`,
          )

          // Check if it's a rate limit or auth error
          const isRateLimit =
            errorMessage.toLowerCase().includes("rate limit") ||
            errorMessage.toLowerCase().includes("429") ||
            errorMessage.toLowerCase().includes("too many requests")
          const isAuthError =
            errorMessage.toLowerCase().includes("401") ||
            errorMessage.toLowerCase().includes("403") ||
            errorMessage.toLowerCase().includes("unauthorized") ||
            errorMessage.toLowerCase().includes("forbidden")

          if (isRateLimit || isAuthError) {
            // Mark account as failed with reason (auth errors get quarantined)
            const reason = isAuthError ? "auth_error" : "rate_limit"
            this.cookieManager.markAccountFailed(
              authConfig.accountId,
              reason,
              isRateLimit ? 30 : undefined,
            )
            logger.warn(`Account ${authConfig.accountId} failed, trying next account`, {
              accountId: authConfig.accountId,
              errorType: reason,
              willQuarantine: isAuthError,
            })
            lastError = error
            continue // Try next account
          }

          // For other errors, throw immediately (might be temporary network issue)
          throw error
        }

        logger.info("Apify run completed successfully, fetching dataset")

        // Fetch the dataset
        const dataset = await this.client.dataset(finishedRun.defaultDatasetId).listItems()

        logger.info(`Retrieved ${dataset.items.length} items from Apify dataset`)

        // Log sample of first item to see structure (for debugging)
        if (dataset.items.length > 0) {
          const firstItem = dataset.items[0] as any

          // Log full structure for debugging - ALWAYS print to console for visibility
          console.log("\n" + "=".repeat(80))
          console.log("RAW APIFY RESPONSE (First Item) - FULL JSON")
          console.log("=".repeat(80))
          console.log(JSON.stringify(firstItem, null, 2))
          console.log("=".repeat(80) + "\n")

          // Also log to logger
          logger.info("Sample Apify item structure", {
            topLevelKeys: Object.keys(firstItem),
            hasAuthorFullName: !!firstItem.authorFullName,
            hasAuthor: !!firstItem.author,
            authorKeys: firstItem.author ? Object.keys(firstItem.author) : [],
            sampleAuthorData: firstItem.author
              ? JSON.stringify(firstItem.author).substring(0, 500)
              : "none",
            // Log ALL fields that might contain author info
            allAuthorRelatedFields: Object.keys(firstItem).filter(
              (k) =>
                k.toLowerCase().includes("author") ||
                k.toLowerCase().includes("name") ||
                k.toLowerCase().includes("profile"),
            ),
          })
        }

        // Transform raw posts to normalized schema
        const postsScraped = dataset.items.length
        const transformedPosts: ScrapedLinkedInPost[] = []
        const invalidPosts: string[] = []

        for (const item of dataset.items) {
          try {
            const transformed = this.transformPost(item as RawLinkedInPost)

            // Validate transformed post
            if (
              !transformed.postId ||
              !transformed.content ||
              !transformed.postedAt ||
              !transformed.author
            ) {
              invalidPosts.push(`Missing required fields: ${transformed.postId || "unknown"}`)
              continue
            }

            // Validate content length (1-3000 chars)
            if (transformed.content.length === 0 || transformed.content.length > 3000) {
              invalidPosts.push(`Invalid content length: ${transformed.postId}`)
              continue
            }

            // Validate URN format
            if (!transformed.postId.startsWith("urn:li:")) {
              invalidPosts.push(`Invalid URN format: ${transformed.postId}`)
              continue
            }

            transformedPosts.push(transformed)
          } catch (error) {
            invalidPosts.push(
              `Transform error: ${error instanceof Error ? error.message : String(error)}`,
            )
            logger.warn("Failed to transform post", { error, item })
          }
        }

        if (invalidPosts.length > 0) {
          logger.warn(`Filtered out ${invalidPosts.length} invalid posts`, {
            invalidReasons: invalidPosts.slice(0, 5),
          })
        }

        const completedAt = new Date()
        const durationMs = completedAt.getTime() - startedAt.getTime()

        // Success! Reset global cooldown counter
        this.cookieManager.resetGlobalCooldown()

        logger.info(`Keyword search scrape completed`, {
          postsScraped,
          postsReturned: transformedPosts.length,
          invalidCount: invalidPosts.length,
          durationMs,
        })

        // If dryRun is enabled, return dry-run format with deduplicated authors
        if (options.dryRun) {
          // Extract unique authors (deduplicate by authorURL if available, otherwise by name+title)
          const authorsMap = new Map<string, ScrapedLinkedInAuthor>()
          for (const post of transformedPosts) {
            const authorKey = post.author.authorURL || `${post.author.name}|${post.author.title}`
            if (!authorsMap.has(authorKey)) {
              authorsMap.set(authorKey, post.author)
            }
          }

          const dryRunResult: KeywordScrapeDryRunResult = {
            metadata: {
              scrapedAt: completedAt.toISOString(),
              totalPosts: transformedPosts.length,
              searchUrl: options.searchUrl,
              accountLabel: options.accountLabel,
            },
            authors: Array.from(authorsMap.values()),
            posts: transformedPosts,
          }

          // Return as KeywordScrapeResult for type compatibility (dry-run is a testing path)
          return dryRunResult as unknown as KeywordScrapeResult
        }

        // Normal production return format
        return {
          posts: transformedPosts,
          metadata: {
            postsScraped,
            postsReturned: transformedPosts.length,
            accountLabel: options.accountLabel || authConfig.accountId,
            startedAt,
            completedAt,
            durationMs,
          },
        }
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        const errorMessage = lastError.message

        // Check if it's a rate limit or auth error
        const isRateLimit =
          errorMessage.toLowerCase().includes("rate limit") ||
          errorMessage.toLowerCase().includes("429") ||
          errorMessage.toLowerCase().includes("too many requests")
        const isAuthError =
          errorMessage.toLowerCase().includes("401") ||
          errorMessage.toLowerCase().includes("403") ||
          errorMessage.toLowerCase().includes("unauthorized") ||
          errorMessage.toLowerCase().includes("forbidden")

        if ((isRateLimit || isAuthError) && lastAccountId && attempt < maxRetries - 1) {
          // Mark account as failed with reason (auth errors get quarantined)
          const reason = isAuthError ? "auth_error" : "rate_limit"
          this.cookieManager.markAccountFailed(lastAccountId, reason, isRateLimit ? 30 : undefined)
          logger.warn(`Account ${lastAccountId} failed, trying next account`, {
            accountId: lastAccountId,
            errorType: reason,
            willQuarantine: isAuthError,
            attempt: attempt + 1,
            maxRetries,
          })
          continue // Try next account
        }

        // If not a retryable error or all accounts exhausted, throw
        logger.error("Keyword search scrape failed", {
          error: lastError.message,
          searchUrl: options.searchUrl,
          accountId: lastAccountId,
          attempt: attempt + 1,
          maxRetries,
        })
        throw lastError
      }
    }

    // If we get here, all accounts were exhausted
    throw new Error(
      `All ${maxRetries} cookie accounts failed. Last error: ${lastError?.message || "Unknown"}`,
    )
  }
}
