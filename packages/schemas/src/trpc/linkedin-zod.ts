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

export const getScrapedPostsSchema = z.object({
  limit: z.number().min(1).max(100).optional().default(20),
})
