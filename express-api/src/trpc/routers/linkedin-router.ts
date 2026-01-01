import {
  createKeywordSearchSchema,
  getScrapedPostsSchema,
  triggerLinkedInScrapeSchema,
} from "@squib/schemas"
import { protectedProcedure, router } from "@squib/trpc"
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

  getScrapedPosts: protectedProcedure
    .input(getScrapedPostsSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.userId) {
        throw new Error("User ID not found in context")
      }
      return await scraperService.getScrapedPosts({
        userId: ctx.userId,
        ...input,
      })
    }),
})
