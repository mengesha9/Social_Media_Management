import {
  agentsTable,
  and,
  db,
  desc,
  eq,
  isNull,
  linkedinAuthorDumpTable,
  linkedinKeywordSearchesTable,
  linkedinPostDumpTable,
  linkedinScrapeJobsTable,
  lte,
} from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { TRPCError } from "@trpc/server"
import Together from "together-ai"
import { z } from "zod"
import {
  LinkedInKeywordScraper,
  ScrapedLinkedInPost,
} from "../../../sigma-engine/src/platforms/linkedin/keyword-scraper"

/**
 * Service for LinkedIn keyword scraping integration
 */
export class LinkedInScraperService {
  private scraper: LinkedInKeywordScraper
  private togetherClient: Together

  constructor() {
    this.scraper = new LinkedInKeywordScraper()

    const togetherKey = process.env.TOGETHER_API_KEY
    if (!togetherKey) {
      throw new Error("TOGETHER_API_KEY environment variable is required")
    }
    this.togetherClient = new Together({ apiKey: togetherKey })
  }

  /**
   * Trigger a scrape for a keyword search configuration
   * Only works if the user has a running LinkedIn agent
   */
  async triggerScrape(keywordSearchId: string): Promise<{
    jobId: string
    postsScraped: number
    postsInserted: number
  }> {
    // Fetch keyword search configuration
    const keywordSearch = await db.query.linkedinKeywordSearchesTable.findFirst({
      where: eq(linkedinKeywordSearchesTable.id, keywordSearchId),
    })

    if (!keywordSearch) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: `Keyword search with id ${keywordSearchId} not found`,
      })
    }

    if (!keywordSearch.isActive) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Keyword search ${keywordSearchId} is not active`,
      })
    }

    // Check if user has a running LinkedIn agent
    const runningAgent = await db.query.agentsTable.findFirst({
      where: and(
        eq(agentsTable.userId, keywordSearch.userId),
        eq(agentsTable.client, "linkedin"),
        eq(agentsTable.status, "running"),
      ),
    })

    if (!runningAgent) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Cannot scrape while LinkedIn agent is stopped. Start your agent first.",
      })
    }

    // Create scrape job record
    const [scrapeJob] = await db
      .insert(linkedinScrapeJobsTable)
      .values({
        keywordSearchId: keywordSearch.id,
        status: "running",
        postsScraped: 0,
        postsInserted: 0,
        startedAt: new Date(),
      })
      .returning()

    if (!scrapeJob) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to create scrape job record",
      })
    }

    logger.info("Starting LinkedIn scrape job", {
      jobId: scrapeJob.id,
      keywordSearchId: keywordSearch.id,
      searchUrl: keywordSearch.searchUrl,
      maxResults: keywordSearch.maxResultsPerScrape,
    })

    try {
      // Run the scraper
      const scrapeResult = await this.scraper.scrapeKeywordSearch({
        searchUrl: keywordSearch.searchUrl,
        maxResults: keywordSearch.maxResultsPerScrape,
        sortByLatest: false, // Could make this configurable later
        accountLabel: "default", // TODO: Implement account rotation
      })

      logger.info("Scrape completed, processing posts", {
        jobId: scrapeJob.id,
        postsScraped: scrapeResult.posts.length,
      })

      // Insert authors and posts into database
      let postsInserted = 0
      for (const post of scrapeResult.posts) {
        try {
          const inserted = await this.insertPost(post, scrapeJob.id)
          if (inserted) {
            postsInserted++
          }
        } catch (error) {
          logger.error("Failed to insert post", {
            jobId: scrapeJob.id,
            postId: post.postId,
            error: error instanceof Error ? error.message : String(error),
          })
          // Continue with next post - don't fail entire job for one post
        }
      }

      // Update scrape job status to completed
      await db
        .update(linkedinScrapeJobsTable)
        .set({
          status: "completed",
          postsScraped: scrapeResult.posts.length,
          postsInserted,
          completedAt: new Date(),
          accountLabel: scrapeResult.metadata.accountLabel,
          updatedAt: new Date(),
        })
        .where(eq(linkedinScrapeJobsTable.id, scrapeJob.id))

      // Update keyword search lastScrapedAt and nextScheduledAt
      const nextScheduledAt = new Date(
        Date.now() + keywordSearch.pollingIntervalMinutes * 60 * 1000,
      )

      await db
        .update(linkedinKeywordSearchesTable)
        .set({
          lastScrapedAt: new Date(),
          nextScheduledAt: nextScheduledAt,
          totalPostsScraped: keywordSearch.totalPostsScraped + postsInserted,
          updatedAt: new Date(),
        })
        .where(eq(linkedinKeywordSearchesTable.id, keywordSearch.id))

      logger.info("LinkedIn scrape job completed successfully", {
        jobId: scrapeJob.id,
        postsScraped: scrapeResult.posts.length,
        postsInserted,
      })

      return {
        jobId: scrapeJob.id,
        postsScraped: scrapeResult.posts.length,
        postsInserted,
      }
    } catch (error) {
      // Update scrape job status to failed
      const errorMessage = error instanceof Error ? error.message : String(error)
      const isRateLimited =
        errorMessage.toLowerCase().includes("rate limit") ||
        errorMessage.toLowerCase().includes("429") ||
        errorMessage.toLowerCase().includes("too many requests")

      await db
        .update(linkedinScrapeJobsTable)
        .set({
          status: isRateLimited ? "rate_limited" : "failed",
          errorMessage,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(linkedinScrapeJobsTable.id, scrapeJob.id))

      logger.warn("LinkedIn scrape job failed - agents will use existing pool posts", {
        jobId: scrapeJob.id,
        isRateLimited,
        error: errorMessage,
      })

      // Don't throw for rate limits - just return empty results
      // Agents will fall back to using existing posts from the pool
      if (isRateLimited) {
        return {
          jobId: scrapeJob.id,
          postsScraped: 0,
          postsInserted: 0,
        }
      }

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: `Scrape failed: ${errorMessage}`,
      })
    }
  }

  /**
   * Insert a post into the database, handling author deduplication
   * Returns true if post was inserted, false if it already existed
   */
  private async insertPost(post: ScrapedLinkedInPost, jobId: string): Promise<boolean> {
    // Check if post already exists (deduplication by URN/postId)
    const existingPost = await db.query.linkedinPostDumpTable.findFirst({
      where: eq(linkedinPostDumpTable.postId, post.postId),
    })

    if (existingPost) {
      logger.debug("Post already exists, skipping", { postId: post.postId })
      return false
    }

    // Find or create author
    let authorId: string

    // Try to find author by authorURL first (most reliable)
    if (post.author.authorURL) {
      const existingAuthor = await db.query.linkedinAuthorDumpTable.findFirst({
        where: eq(linkedinAuthorDumpTable.authorURL, post.author.authorURL),
      })

      if (existingAuthor) {
        authorId = existingAuthor.id
      } else {
        // Create new author
        // Ensure name and title are not empty (required fields)
        const authorName = post.author.name?.trim() || "Unknown Author"
        const authorTitle = post.author.title?.trim() || "Unknown Title"

        logger.debug("Creating new author", {
          name: authorName,
          title: authorTitle,
          authorURL: post.author.authorURL,
        })

        const [newAuthor] = await db
          .insert(linkedinAuthorDumpTable)
          .values({
            name: authorName,
            title: authorTitle,
            authorURL: post.author.authorURL,
            experience: post.author.experience || [],
            education: post.author.education || [],
          })
          .returning()

        if (!newAuthor) {
          throw new Error("Failed to create author record")
        }
        authorId = newAuthor.id
      }
    } else {
      // No authorURL - try to find by name + title where authorURL is also null
      // This reduces false matches with authors that have URLs
      const existingAuthor = await db.query.linkedinAuthorDumpTable.findFirst({
        where: and(
          eq(linkedinAuthorDumpTable.name, post.author.name),
          eq(linkedinAuthorDumpTable.title, post.author.title),
          isNull(linkedinAuthorDumpTable.authorURL),
        ),
      })

      if (existingAuthor) {
        authorId = existingAuthor.id
      } else {
        // Create new author (no URL, so we can't be sure it's the same person)
        // Ensure name and title are not empty (required fields)
        const authorName = post.author.name?.trim() || "Unknown Author"
        const authorTitle = post.author.title?.trim() || "Unknown Title"

        logger.debug("Creating new author without URL", {
          name: authorName,
          title: authorTitle,
        })

        const [newAuthor] = await db
          .insert(linkedinAuthorDumpTable)
          .values({
            name: authorName,
            title: authorTitle,
            authorURL: null,
            experience: post.author.experience || [],
            education: post.author.education || [],
          })
          .returning()

        if (!newAuthor) {
          throw new Error("Failed to create author record")
        }
        authorId = newAuthor.id
      }
    }

    // Generate embedding for post content
    // Truncate to ~1800 chars to stay under 512 token limit for bge-large-en-v1.5
    let embedding: number[] | null = null
    const truncatedContent = post.content.slice(0, 1800)
    try {
      const embeddingResponse = await this.togetherClient.embeddings.create({
        model: "BAAI/bge-large-en-v1.5",
        input: truncatedContent,
      })

      embedding = embeddingResponse.data[0]?.embedding || null
      if (!embedding) {
        logger.warn("Failed to generate embedding for post", { postId: post.postId })
      }
    } catch (error) {
      logger.error("Error generating embedding for post", {
        postId: post.postId,
        error: error instanceof Error ? error.message : String(error),
      })
      // Continue without embedding - post will still be inserted but won't be discoverable via semantic search
    }

    // Insert post
    await db.insert(linkedinPostDumpTable).values({
      postId: post.postId,
      content: post.content,
      postedAt: post.postedAt,
      authorId,
      sourceType: "scraped",
      sourceJobId: jobId,
      embedding: embedding,
    })

    return true
  }

  /**
   * Create a new keyword search configuration
   */
  async createKeywordSearch(
    userId: string,
    input: {
      keywords: string
      searchUrl?: string // Optional - auto-generated from keywords if not provided
      sortBy?: "recent" | "relevant"
      pollingIntervalMinutes: number
      maxResultsPerScrape: number
      sortByLatest?: boolean
    },
  ): Promise<{ id: string }> {
    // Auto-generate search URL from keywords if not provided
    const searchUrl =
      input.searchUrl ||
      `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(input.keywords)}`

    // Calculate next scheduled time (immediately for first run)
    const nextScheduledAt = new Date()

    const [keywordSearch] = await db
      .insert(linkedinKeywordSearchesTable)
      .values({
        userId,
        keywords: input.keywords,
        searchUrl, // Use auto-generated or provided URL
        sortBy: input.sortBy || "recent",
        pollingIntervalMinutes: input.pollingIntervalMinutes,
        maxResultsPerScrape: input.maxResultsPerScrape,
        nextScheduledAt,
        isActive: true,
        totalPostsScraped: 0,
      })
      .returning()

    if (!keywordSearch) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to create keyword search",
      })
    }

    logger.info("Created keyword search", {
      id: keywordSearch.id,
      userId,
      keywords: input.keywords,
    })

    return { id: keywordSearch.id }
  }

  /**
   * Get all keyword searches for a user
   */
  async getKeywordsForUser(userId: string) {
    return await db.query.linkedinKeywordSearchesTable.findMany({
      where: eq(linkedinKeywordSearchesTable.userId, userId),
      orderBy: desc(linkedinKeywordSearchesTable.createdAt),
    })
  }

  /**
   * Delete a keyword search
   */
  async deleteKeywordSearch(keywordSearchId: string, userId: string) {
    const keywordSearch = await db.query.linkedinKeywordSearchesTable.findFirst({
      where: and(
        eq(linkedinKeywordSearchesTable.id, keywordSearchId),
        eq(linkedinKeywordSearchesTable.userId, userId),
      ),
    })

    if (!keywordSearch) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Keyword search not found or access denied",
      })
    }

    await db
      .delete(linkedinKeywordSearchesTable)
      .where(eq(linkedinKeywordSearchesTable.id, keywordSearchId))

    return { success: true }
  }

  /**
   * Update a keyword search configuration
   */
  async updateKeywordSearch(
    keywordSearchId: string,
    userId: string,
    updates: {
      isActive?: boolean
      sortBy?: "recent" | "relevant"
      pollingIntervalMinutes?: number
      maxResultsPerScrape?: number
    },
  ) {
    const keywordSearch = await db.query.linkedinKeywordSearchesTable.findFirst({
      where: and(
        eq(linkedinKeywordSearchesTable.id, keywordSearchId),
        eq(linkedinKeywordSearchesTable.userId, userId),
      ),
    })

    if (!keywordSearch) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Keyword search not found or access denied",
      })
    }

    // If sortBy is being updated, rebuild the searchUrl
    let searchUrl = keywordSearch.searchUrl
    if (updates.sortBy && updates.sortBy !== keywordSearch.sortBy) {
      const baseUrl = `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(keywordSearch.keywords)}`
      searchUrl = updates.sortBy === "recent" ? `${baseUrl}&sortBy=%22date_posted%22` : baseUrl
    }

    const [updated] = await db
      .update(linkedinKeywordSearchesTable)
      .set({
        ...updates,
        searchUrl,
        updatedAt: new Date(),
      })
      .where(eq(linkedinKeywordSearchesTable.id, keywordSearchId))
      .returning()

    return updated
  }

  /**
   * Get scraped posts for a user
   */
  async getScrapedPosts(input: {
    userId: string
    filter: "recent" | "relevant"
    limit: number
    offset: number
    agentId?: string
  }) {
    // For now, just return recent posts ordered by date
    // TODO: Implement relevance-based filtering using embeddings
    const posts = await db.query.linkedinPostDumpTable.findMany({
      limit: input.limit,
      offset: input.offset,
      orderBy: desc(linkedinPostDumpTable.postedAt),
      with: {
        author: true,
      },
    })

    return posts
  }

  /**
   * Process all scheduled scrapes that are due
   * Called by the Go scheduler every hour
   * Only scrapes for users who have a running LinkedIn agent
   */
  async processScheduledScrapes(): Promise<{
    processed: number
    successful: number
    failed: number
    skipped: number
  }> {
    const now = new Date()

    // Find all active keyword searches where nextScheduledAt <= now
    const dueSearches = await db.query.linkedinKeywordSearchesTable.findMany({
      where: and(
        eq(linkedinKeywordSearchesTable.isActive, true),
        lte(linkedinKeywordSearchesTable.nextScheduledAt, now),
      ),
    })

    logger.info("[processScheduledScrapes] Found due scrapes", {
      count: dueSearches.length,
    })

    let successful = 0
    let failed = 0
    let skipped = 0

    for (const search of dueSearches) {
      // Check if user has a running LinkedIn agent before scraping
      const runningAgent = await db.query.agentsTable.findFirst({
        where: and(
          eq(agentsTable.userId, search.userId),
          eq(agentsTable.client, "linkedin"),
          eq(agentsTable.status, "running"),
        ),
      })

      if (!runningAgent) {
        skipped++
        logger.debug("[processScheduledScrapes] Skipping scrape - no running LinkedIn agent", {
          keywordSearchId: search.id,
          userId: search.userId,
        })
        // Still update nextScheduledAt so we don't keep re-checking
        const nextRun = new Date(now.getTime() + search.pollingIntervalMinutes * 60 * 1000)
        await db
          .update(linkedinKeywordSearchesTable)
          .set({ nextScheduledAt: nextRun, updatedAt: now })
          .where(eq(linkedinKeywordSearchesTable.id, search.id))
        continue
      }

      try {
        await this.triggerScrape(search.id)
        successful++

        // Update nextScheduledAt for next run
        const nextRun = new Date(now.getTime() + search.pollingIntervalMinutes * 60 * 1000)
        await db
          .update(linkedinKeywordSearchesTable)
          .set({ nextScheduledAt: nextRun, updatedAt: now })
          .where(eq(linkedinKeywordSearchesTable.id, search.id))

        logger.info("[processScheduledScrapes] Completed scrape", {
          keywordSearchId: search.id,
          keywords: search.keywords,
          nextScheduledAt: nextRun.toISOString(),
        })
      } catch (error) {
        failed++
        logger.error("[processScheduledScrapes] Scrape failed", {
          keywordSearchId: search.id,
          keywords: search.keywords,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    return {
      processed: dueSearches.length,
      successful,
      failed,
      skipped,
    }
  }

  /**
   * Generate and save keywords for an agent based on their description
   * Clears existing keywords first to ensure fresh keywords for each new agent
   */
  async generateAndSaveKeywordsForAgent(
    agentId: string,
    userId: string,
    description: string,
  ): Promise<{ keywords: string[] }> {
    // Clear existing keywords for this user before generating new ones
    await db
      .delete(linkedinKeywordSearchesTable)
      .where(eq(linkedinKeywordSearchesTable.userId, userId))

    logger.info("Cleared existing keywords for user before generating new ones", {
      userId,
      agentId,
    })

    const keywordsSchema = z.object({
      keywords: z.array(z.string()).min(3).max(5),
    })

    const result = await callLLM<z.infer<typeof keywordsSchema>>(
      `You are a LinkedIn content strategist. Based on the following description of a professional or business, generate 3-5 highly relevant search keywords that would help find valuable LinkedIn content to engage with.

The keywords should be:
- Specific enough to find relevant professional content
- Broad enough to return good results
- Mix of industry terms, topics, and themes
- Single words or short phrases (2-3 words max)

Description:
${description}

Return a JSON object with a "keywords" array containing 3-5 search keywords.`,
      {
        apiKey: process.env.ANTHROPIC_API_KEY || "",
        provider: "anthropic",
        modelSize: "small",
        zodSchema: keywordsSchema,
        temperature: 0.7,
      },
    )

    if (!result) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to generate keywords from LLM",
      })
    }

    const keywords = result.keywords

    // Create keyword searches for each generated keyword and trigger immediate scrapes
    const createdSearchIds: string[] = []
    for (const keyword of keywords) {
      const searchUrl = `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(keyword)}&sortBy=%22date_posted%22`
      const { id } = await this.createKeywordSearch(userId, {
        keywords: keyword,
        searchUrl,
        pollingIntervalMinutes: 60,
        maxResultsPerScrape: 5,
        sortByLatest: true,
      })
      createdSearchIds.push(id)
    }

    logger.info("Generated and saved keywords for agent", {
      agentId,
      userId,
      keywords,
    })

    // Trigger immediate scrapes in the background (don't await to avoid blocking)
    this.triggerImmediateScrapes(createdSearchIds).catch((error) => {
      logger.error("Background scrape failed", {
        agentId,
        error: error instanceof Error ? error.message : String(error),
      })
    })

    return { keywords }
  }

  /**
   * Trigger scrapes for newly created keywords (runs in background)
   */
  private async triggerImmediateScrapes(searchIds: string[]) {
    logger.info("[triggerImmediateScrapes] Starting immediate scrapes for new keywords", {
      count: searchIds.length,
    })

    for (const searchId of searchIds) {
      try {
        await this.triggerScrape(searchId)

        // Update nextScheduledAt to 1 hour from now
        const nextRun = new Date(Date.now() + 60 * 60 * 1000)
        await db
          .update(linkedinKeywordSearchesTable)
          .set({ nextScheduledAt: nextRun, updatedAt: new Date() })
          .where(eq(linkedinKeywordSearchesTable.id, searchId))

        logger.info("[triggerImmediateScrapes] Completed immediate scrape", { searchId })
      } catch (error) {
        logger.error("[triggerImmediateScrapes] Scrape failed", {
          searchId,
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }
  }
}
