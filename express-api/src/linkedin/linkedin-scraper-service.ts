import {
  and,
  db,
  desc,
  eq,
  isNull,
  linkedinAuthorDumpTable,
  linkedinKeywordSearchesTable,
  linkedinPostDumpTable,
  linkedinScrapeJobsTable,
  sql,
} from "@squib/db"
import logger from "@squib/logger"
import { TRPCError } from "@trpc/server"
import Together from "together-ai"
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
      await db
        .update(linkedinScrapeJobsTable)
        .set({
          status: "failed",
          errorMessage,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(linkedinScrapeJobsTable.id, scrapeJob.id))

      logger.error("LinkedIn scrape job failed", {
        jobId: scrapeJob.id,
        error: errorMessage,
      })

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
    let embedding: number[] | null = null
    try {
      const embeddingResponse = await this.togetherClient.embeddings.create({
        model: "BAAI/bge-large-en-v1.5",
        input: post.content,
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
   * Get recently scraped posts
   */
  async getScrapedPosts(limit: number = 20): Promise<
    Array<{
      id: string
      content: string
      postedAt: Date
      postId: string
      createdAt: Date
      authorName: string // COALESCE ensures this is never null
      authorTitle: string // COALESCE ensures this is never null
    }>
  > {
    const posts = await db
      .select({
        id: linkedinPostDumpTable.id,
        content: linkedinPostDumpTable.content,
        postedAt: linkedinPostDumpTable.postedAt,
        postId: linkedinPostDumpTable.postId,
        createdAt: linkedinPostDumpTable.createdAt,
        // Use COALESCE to provide fallback if author name is null
        authorName: sql<string>`COALESCE(${linkedinAuthorDumpTable.name}, 'Unknown Author')`.as("authorName"),
        authorTitle: sql<string>`COALESCE(${linkedinAuthorDumpTable.title}, 'Unknown Title')`.as("authorTitle"),
      })
      .from(linkedinPostDumpTable)
      .leftJoin(
        linkedinAuthorDumpTable,
        eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id),
      )
      .where(eq(linkedinPostDumpTable.sourceType, "scraped"))
      .orderBy(desc(linkedinPostDumpTable.createdAt))
      .limit(limit)

    // Log if any posts are missing author names for debugging
    const postsWithoutAuthors = posts.filter((p) => !p.authorName || p.authorName === "Unknown Author")
    if (postsWithoutAuthors.length > 0) {
      logger.warn("Some scraped posts are missing author names", {
        count: postsWithoutAuthors.length,
        postIds: postsWithoutAuthors.map((p) => p.postId),
      })
    }

    return posts
  }
}
