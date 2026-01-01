import { z } from "zod"

export const triggerLinkedInScrapeSchema = z.object({
  keywordSearchId: z.string().uuid("keywordSearchId must be a valid UUID"),
})

export const createKeywordSearchSchema = z.object({
  keywords: z.string().min(1, "Keywords are required"),
  searchUrl: z.string().url("Search URL must be a valid URL").optional(), // Auto-generated from keywords if not provided
  pollingIntervalMinutes: z.number().min(10, "Polling interval must be at least 10 minutes"),
  maxResultsPerScrape: z.number().min(1).max(10, "Max results must be between 1 and 10"),
  sortByLatest: z.boolean().optional().default(false),
})

// ============================================================================
// LinkedIn Scraper Types (shared between express-api and sigma-engine)
// ============================================================================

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
  dryRun?: boolean // If true, skip DB operations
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

export const getScrapedPostsSchema = z.object({
  filter: z.enum(["recent", "relevant"]).default("recent"),
  limit: z.number().min(1).max(50).default(20),
  offset: z.number().min(0).default(0),
  agentId: z.string().uuid().optional(),
})
