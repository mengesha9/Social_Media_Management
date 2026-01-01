import { protectedProcedure, router } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { listReviewLinksForAgent, revokeReviewLink } from "../../review/review-service"
import validateAgentAccess from "../../utils/validateAgentAccess"

type ReviewLinkForAgent = Awaited<ReturnType<typeof listReviewLinksForAgent>>["reviewLinks"][number]

function serializeReviewActionSummary(linkAction: ReviewLinkForAgent["actions"][number]) {
  const la = linkAction as any
  const action = la.action
  if (!action) {
    return {
      reviewLinkActionId: la.id,
      actionId: la.actionId,
      sortOrder: la.sortOrder,
      status: null,
      type: null,
      client: null,
      createdAt: null,
      updatedAt: null,
      postAt: null,
      data: null,
    }
  }

  return {
    reviewLinkActionId: la.id,
    actionId: la.actionId,
    sortOrder: la.sortOrder,
    status: action.status,
    type: action.type,
    client: action.client,
    createdAt: action.createdAt,
    updatedAt: action.updatedAt,
    postAt: action.postAt,
    data: action.data,
  }
}

function serializeAdminFeedback(feedback: ReviewLinkForAgent["feedback"][number]) {
  const fb = feedback as any
  return {
    id: fb.id,
    actionId: fb.actionId,
    feedbackType: fb.feedbackType,
    comment: fb.comment,
    authorName: fb.authorName,
    authorEmail: fb.authorEmail,
    authorPhone: fb.authorPhone,
    metadata: fb.metadata,
    isResolved: fb.isResolved,
    submittedAt: fb.submittedAt,
    updatedAt: fb.updatedAt,
  }
}

function serializeReviewLinkForAgentView(reviewLink: ReviewLinkForAgent) {
  const rl = reviewLink as any
  const actions = (rl.actions || []).map(serializeReviewActionSummary)
  const feedback = (rl.feedback || []).map(serializeAdminFeedback)

  return {
    id: reviewLink.id,
    agentId: reviewLink.agentId,
    token: reviewLink.token,
    status: reviewLink.status,
    expiresAt: reviewLink.expiresAt,
    recipientEmail: reviewLink.recipientEmail,
    recipientPhone: reviewLink.recipientPhone,
    metadata: reviewLink.metadata,
    notes: reviewLink.notes,
    viewCount: reviewLink.viewCount,
    firstViewedAt: reviewLink.firstViewedAt,
    lastViewedAt: reviewLink.lastViewedAt,
    createdAt: reviewLink.createdAt,
    updatedAt: reviewLink.updatedAt,
    actions,
    feedback,
    actionCount: actions.length,
    feedbackCount: feedback.length,
    unresolvedFeedbackCount: feedback.filter((item: any) => !item.isResolved).length,
  }
}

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

      const limit = input.limit ?? 10
      const page = input.page ?? 0
      const offset = page * limit

      const { reviewLinks, totalCount } = await listReviewLinksForAgent(input.agentId, {
        limit,
        offset,
        status: input.status,
        search: input.search,
      })

      return {
        reviewLinks: reviewLinks.map(serializeReviewLinkForAgentView),
        totalCount,
        page,
        limit,
        hasNextPage: offset + reviewLinks.length < totalCount,
      }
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
