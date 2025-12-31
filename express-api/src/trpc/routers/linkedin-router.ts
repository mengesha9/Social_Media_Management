import { createKeywordSearchSchema, triggerLinkedInScrapeSchema } from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
import { z } from "zod"
import { LinkedInScraperService } from "../../linkedin/linkedin-scraper-service"

const scraperService = new LinkedInScraperService()

export const linkedinRouter = router({
  triggerScrape: protectedProcedure
    .input(triggerLinkedInScrapeSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.triggerScrape(input.keywordSearchId)
    }),

  createKeywordSearch: protectedProcedure
    .input(createKeywordSearchSchema)
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.createKeywordSearch(ctx.userId, input)
    }),

  getKeywords: protectedProcedure.query(async ({ ctx }) => {
    if (!ctx.userId) {
      throw new Error("User ID not found in context")
    }
    return await scraperService.getKeywordsForUser(ctx.userId)
  }),

  addKeyword: protectedProcedure
    .input(
      z.object({
        keyword: z.string().min(1),
        sortBy: z.enum(["recent", "relevant"]).default("recent"),
        pollingIntervalMinutes: z.number().min(10).default(60),
        maxResultsPerScrape: z.number().min(1).max(10).default(5),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      const baseUrl = `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(input.keyword)}`
      const searchUrl = input.sortBy === "recent" ? `${baseUrl}&sortBy=%22date_posted%22` : baseUrl
      return await scraperService.createKeywordSearch(ctx.userId, {
        keywords: input.keyword,
        searchUrl,
        sortBy: input.sortBy,
        pollingIntervalMinutes: input.pollingIntervalMinutes,
        maxResultsPerScrape: input.maxResultsPerScrape,
        sortByLatest: input.sortBy === "recent",
      })
    }),

  deleteKeyword: protectedProcedure
    .input(z.object({ keywordSearchId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.deleteKeywordSearch(input.keywordSearchId, ctx.userId)
    }),

  updateKeyword: protectedProcedure
    .input(
      z.object({
        keywordSearchId: z.string().uuid(),
        isActive: z.boolean().optional(),
        sortBy: z.enum(["recent", "relevant"]).optional(),
        pollingIntervalMinutes: z.number().min(10).optional(),
        maxResultsPerScrape: z.number().min(1).max(10).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      const { keywordSearchId, ...updates } = input
      return await scraperService.updateKeywordSearch(keywordSearchId, ctx.userId, updates)
    }),

  getScrapedPosts: protectedProcedure
    .input(
      z.object({
        filter: z.enum(["recent", "relevant"]).default("recent"),
        limit: z.number().min(1).max(50).default(20),
        offset: z.number().min(0).default(0),
        agentId: z.string().uuid().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.getScrapedPosts({
        userId: ctx.userId,
        ...input,
      })
    }),

  generateKeywordsForAgent: protectedProcedure
    .input(
      z.object({
        agentId: z.string().uuid(),
        description: z.string().min(10),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.generateAndSaveKeywordsForAgent(
        input.agentId,
        ctx.userId,
        input.description,
      )
    }),
})
