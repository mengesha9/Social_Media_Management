import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { listReviewLinksForAgent, revokeReviewLink } from "../../review/review-service"
import validateAgentAccess from "../../utils/validateAgentAccess"

export const reviewRouter = router({
  // Get review links for an agent (read-only - requires viewer role)
  getAgentReviewLinks: protectedProcedure
    .input(
      z.object({
        agentId: z.string().uuid(),
        limit: z.number().optional(),
        page: z.number().optional(),
        status: z.string().optional(),
        search: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      // Validate user has at least viewer access to this agent
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "viewer")
      if (!hasAccess) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" })
      }

      // Calculate offset from page number
      const offset = input.page && input.limit ? input.page * input.limit : undefined

      const result = await listReviewLinksForAgent(input.agentId, {
        limit: input.limit,
        offset,
        status: input.status,
        search: input.search,
      })

      return result
    }),

  // Revoke a review link (requires admin role)
  revokeReviewLink: protectedProcedure
    .input(
      z.object({
        reviewLinkId: z.string().uuid(),
        agentId: z.string().uuid(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Validate user has admin access to this agent
      const hasAccess = await validateAgentAccess(input.agentId, ctx.userId, "admin")
      if (!hasAccess) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Access denied" })
      }

      await revokeReviewLink(input.reviewLinkId)

      return { success: true }
    }),
})
