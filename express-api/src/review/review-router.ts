import logger from "@squib/logger"
import { Router } from "express"
import fetch from "node-fetch"
import { z } from "zod"
import {
  createReviewFeedback,
  createReviewLink,
  ensureActionInReviewLink,
  getReviewLinkDetails,
  getReviewLinkWithContextByToken,
  isReviewLinkActive,
  listReviewLinksForAgent,
  markReviewLinkCompletedIfReady,
  markReviewLinkExpired,
  recordReviewLinkView,
  revokeReviewLink,
  sendReviewInviteEmail,
} from "./review-service"

type ReviewLinkWithContext = NonNullable<
  Awaited<ReturnType<typeof getReviewLinkWithContextByToken>>
>

type ReviewLinkForAgent = Awaited<ReturnType<typeof listReviewLinksForAgent>>["reviewLinks"][number]

const router = Router()

const createReviewLinkSchema = z.object({
  agentId: z.string().uuid(),
  createdByUserId: z.string().uuid().nullable().optional(),
  actionIds: z.array(z.string().uuid()).min(1),
  recipientEmail: z.string().email().optional(),
  recipientPhone: z.string().min(4).max(32).optional(),
  reviewerName: z.string().trim().min(1).max(120).optional(),
  reviewerEmail: z.string().email().optional(),
  reviewerPhone: z.string().min(4).max(32).optional(),
  expiresAt: z.union([z.string(), z.date()]).optional(),
  metadata: z.record(z.any()).optional(),
  notes: z.string().max(5000).optional(),
})

const feedbackSchema = z.object({
  actionId: z.string().uuid().optional(),
  comment: z.string().trim().min(1, "Comment is required").max(5000, "Comment is too long"),
  authorName: z.string().trim().min(1).max(120).optional(),
  authorEmail: z.string().email().optional(),
  authorPhone: z.string().min(4).max(32).optional(),
  metadata: z.record(z.any()).optional(),
})

const approveActionSchema = z.object({
  actionId: z.string().uuid(),
  authorName: z.string().trim().min(1).max(120).optional(),
  authorEmail: z.string().email().optional(),
  authorPhone: z.string().min(4).max(32).optional(),
  comment: z.string().max(5000).optional(),
})

const rejectActionSchema = approveActionSchema.extend({
  comment: z.string().trim().min(1, "Please share what needs to change before rejecting").max(5000),
})

function serializeFeedback(feedback: {
  id: string
  actionId: string | null
  feedbackType: "comment" | "approved" | "rejected"
  comment: string | null
  authorName: string | null
  authorEmail: string | null
  authorPhone: string | null
  metadata: Record<string, unknown> | null
  isResolved: boolean
  submittedAt: Date
  updatedAt: Date
}) {
  return {
    id: feedback.id,
    actionId: feedback.actionId,
    feedbackType: feedback.feedbackType,
    comment: feedback.comment,
    authorName: feedback.authorName,
    authorEmail: feedback.authorEmail,
    authorPhone: feedback.authorPhone,
    metadata: feedback.metadata,
    isResolved: feedback.isResolved,
    submittedAt: feedback.submittedAt,
    updatedAt: feedback.updatedAt,
  }
}

function serializeReviewLink(reviewLink: ReviewLinkWithContext) {
  const actionsArray = (reviewLink.actions as any[]) || []
  const actions = actionsArray
    .map((linkAction: any) => {
      const action = linkAction.action
      if (!action) {
        return null
      }

      return {
        id: action.id,
        status: action.status,
        type: action.type,
        postAt: action.postAt,
        createdAt: action.createdAt,
        updatedAt: action.updatedAt,
        data: action.data,
        sortOrder: linkAction.sortOrder,
      }
    })
    .filter((value): value is NonNullable<typeof value> => value !== null)

  return {
    id: reviewLink.id,
    agent: (reviewLink.agent as { id: string; name: string } | null)
      ? {
          id: (reviewLink.agent as { id: string; name: string }).id,
          name: (reviewLink.agent as { id: string; name: string }).name,
        }
      : null,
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
    feedback: ((reviewLink.feedback as any[]) || []).map(serializeFeedback),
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

async function resolveReviewLink(token: string): Promise<
  | {
      reviewLink: ReviewLinkWithContext
    }
  | {
      error: { status: number; message: string }
    }
> {
  const reviewLink = await getReviewLinkWithContextByToken(token)

  if (!reviewLink) {
    return { error: { status: 404, message: "Review link not found" } }
  }

  const now = new Date()
  if (reviewLink.expiresAt && reviewLink.expiresAt < now && reviewLink.status === "active") {
    await markReviewLinkExpired(reviewLink.id)
    reviewLink.status = "expired"
  }

  return { reviewLink }
}

const createReviewerSchema = z.object({
  agentId: z.string().uuid(),
  createdByUserId: z.string().uuid().nullable().optional(),
  actionIds: z.array(z.string().uuid()).min(1),
  reviewerName: z.string().trim().min(1),
  reviewerEmail: z.string().email(),
  reviewerPhone: z.string().min(4).max(32).optional(),
})

async function sendReviewInviteEmailWithLogging({
  agentId,
  reviewLinkId,
  token,
  actionIds,
  reviewerName,
  reviewerEmail,
  reviewerPhone,
}: {
  agentId: string
  reviewLinkId: string
  token: string
  actionIds: string[]
  reviewerName: string | null
  reviewerEmail: string | null
  reviewerPhone?: string | null
}) {
  if (!reviewerEmail) {
    return null
  }

  logger.info("Attempting to send invite", {
    agentId,
    reviewLinkId,
    reviewerEmail,
    actionCount: actionIds.length,
  })

  try {
    const emailResult = await sendReviewInviteEmail({
      agentId,
      actionIds,
      reviewerName: reviewerName ?? reviewerEmail ?? "Client reviewer",
      reviewerEmail,
      reviewerPhone: reviewerPhone ?? undefined,
      token,
    })

    if (!emailResult.success) {
      logger.warn("Review invite email was not sent", {
        agentId,
        reviewLinkId,
        reviewerEmail,
        error: emailResult.error,
      })
    } else {
      logger.info("Invite sent", {
        agentId,
        reviewLinkId,
        reviewerEmail,
      })
    }

    return emailResult
  } catch (error) {
    logger.warn("Failed to send review invite email", {
      error: error instanceof Error ? error.message : String(error),
      agentId,
      reviewLinkId,
    })
    return { success: false, error: error instanceof Error ? error.message : String(error) }
  }
}

router.post("/links/reviewer", async (req, res) => {
  const validation = createReviewerSchema.safeParse(req.body)

  if (!validation.success) {
    logger.warn("Invalid reviewer creation request", {
      errors: validation.error.flatten(),
    })
    return res.status(400).json({
      success: false,
      error: "Invalid request body",
      details: validation.error.flatten(),
    })
  }

  const { agentId, createdByUserId, actionIds, reviewerName, reviewerEmail, reviewerPhone } =
    validation.data

  try {
    const result = await createReviewLink({
      agentId,
      createdByUserId: createdByUserId ?? null,
      actionIds,
      recipientEmail: reviewerEmail,
      recipientPhone: reviewerPhone,
      metadata: {
        reviewerName,
        reviewerEmail,
        reviewerPhone,
      },
    })

    const emailResult = await sendReviewInviteEmailWithLogging({
      agentId,
      reviewLinkId: result.link.id,
      token: result.token,
      actionIds,
      reviewerName: reviewerName ?? null,
      reviewerEmail: reviewerEmail ?? null,
      reviewerPhone: reviewerPhone ?? null,
    })

    return res.status(201).json({
      success: true,
      reviewLink: result.link,
      token: result.token,
      email: emailResult,
    })
  } catch (error) {
    logger.error("Failed to create reviewer link", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      agentId,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to create reviewer link",
    })
  }
})

router.post("/links/:id/revoke", async (req, res) => {
  const { id } = req.params

  if (!id) {
    return res.status(400).json({ success: false, error: "Review link ID is required" })
  }

  try {
    await revokeReviewLink(id)
    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to revoke review link", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      reviewLinkId: id,
    })
    return res.status(500).json({ success: false, error: "Failed to revoke review link" })
  }
})

router.post("/links", async (req, res) => {
  const validation = createReviewLinkSchema.safeParse(req.body)

  if (!validation.success) {
    logger.warn("Invalid review link request", {
      errors: validation.error.flatten(),
    })
    return res.status(400).json({
      success: false,
      error: "Invalid request body",
      details: validation.error.flatten(),
    })
  }

  const { agentId, createdByUserId, actionIds, reviewerName, reviewerEmail, reviewerPhone } =
    validation.data

  try {
    const result = await createReviewLink({
      agentId,
      createdByUserId: createdByUserId ?? null,
      actionIds,
      recipientEmail: reviewerEmail,
      recipientPhone: reviewerPhone,
      metadata: {
        reviewerName,
        reviewerEmail,
        reviewerPhone,
      },
    })

    const emailResult = await sendReviewInviteEmailWithLogging({
      agentId,
      reviewLinkId: result.link.id,
      token: result.token,
      actionIds,
      reviewerName: reviewerName ?? null,
      reviewerEmail: reviewerEmail ?? null,
      reviewerPhone: reviewerPhone ?? null,
    })

    return res.status(201).json({
      success: true,
      reviewLink: result.link,
      token: result.token,
      email: emailResult,
    })
  } catch (error) {
    logger.error("Failed to create review link", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      agentId,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to create review link",
    })
  }
})

router.get("/token/:token", async (req, res) => {
  const { token } = req.params

  if (!token) {
    return res.status(400).json({ success: false, error: "Review token is required" })
  }

  try {
    const result = await resolveReviewLink(token)
    if ("error" in result) {
      const { status, message } = result.error
      return res.status(status).json({
        success: false,
        error: message,
      })
    }

    const { reviewLink } = result

    if (!isReviewLinkActive(reviewLink)) {
      return res.status(410).json({
        success: false,
        error: "This review link has expired or been revoked",
        status: reviewLink.status,
      })
    }

    await recordReviewLinkView(reviewLink.id)

    return res.json({
      success: true,
      reviewLink: serializeReviewLink(reviewLink),
    })
  } catch (error) {
    logger.error("Failed to load review link by token", {
      token,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to load review link",
    })
  }
})

router.get("/links/:id", async (req, res) => {
  const { id } = req.params

  if (!id) {
    return res.status(400).json({ success: false, error: "Review link ID is required" })
  }

  try {
    const reviewLink = await getReviewLinkDetails(id)

    if (!reviewLink) {
      return res.status(404).json({ success: false, error: "Review link not found" })
    }

    return res.json({
      success: true,
      reviewLink,
    })
  } catch (error) {
    logger.error("Failed to fetch review link details", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      reviewLinkId: id,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to fetch review link details",
    })
  }
})

router.post("/token/:token/feedback", async (req, res) => {
  const { token } = req.params
  const validation = feedbackSchema.safeParse(req.body)

  if (!token) {
    return res.status(400).json({ success: false, error: "Review token is required" })
  }

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: "Invalid request body",
      details: validation.error.flatten(),
    })
  }

  try {
    const result = await resolveReviewLink(token)
    if ("error" in result) {
      const { status, message } = result.error
      return res.status(status).json({
        success: false,
        error: message,
      })
    }

    const { reviewLink } = result

    if (!isReviewLinkActive(reviewLink)) {
      return res.status(410).json({
        success: false,
        error: "This review link has expired or been revoked",
        status: reviewLink.status,
      })
    }

    const { actionId, comment, authorName, authorEmail, authorPhone, metadata } = validation.data

    if (actionId) {
      try {
        await ensureActionInReviewLink(reviewLink.id, actionId)
      } catch {
        return res.status(400).json({
          success: false,
          error: "Action is not part of this review link",
        })
      }
    }

    const feedback = await createReviewFeedback({
      reviewLinkId: reviewLink.id,
      actionId: actionId ?? null,
      feedbackType: "comment",
      comment,
      authorName: authorName ?? null,
      authorEmail: authorEmail ?? null,
      authorPhone: authorPhone ?? null,
      metadata: metadata ?? null,
    })

    return res.status(201).json({
      success: true,
      feedback: serializeFeedback(feedback),
    })
  } catch (error) {
    logger.error("Failed to record review feedback", {
      token,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to record feedback",
    })
  }
})

router.post("/token/:token/approve", async (req, res) => {
  const { token } = req.params
  const validation = approveActionSchema.safeParse(req.body)

  if (!token) {
    return res.status(400).json({ success: false, error: "Review token is required" })
  }

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: "Invalid request body",
      details: validation.error.flatten(),
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    return res.status(500).json({
      success: false,
      error: "Service misconfigured",
    })
  }

  try {
    const result = await resolveReviewLink(token)
    if ("error" in result) {
      const { status, message } = result.error
      return res.status(status).json({
        success: false,
        error: message,
      })
    }

    const { reviewLink } = result

    if (!isReviewLinkActive(reviewLink)) {
      return res.status(410).json({
        success: false,
        error: "This review link has expired or been revoked",
        status: reviewLink.status,
      })
    }

    const { actionId, authorName, authorEmail, authorPhone, comment } = validation.data

    const linkAction = ((reviewLink.actions as any[]) || []).find(
      (actionEntry: any) => actionEntry.action && actionEntry.action.id === actionId,
    )

    if (!linkAction || !linkAction.action) {
      return res.status(404).json({
        success: false,
        error: "Action not found for this review link",
      })
    }

    if (linkAction.action.status !== "pending") {
      return res.status(409).json({
        success: false,
        error: "This action has already been processed",
        status: linkAction.action.status,
      })
    }

    const response = await fetch(`${sigmaUrl}/actions/approve/${actionId}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        time: "instant",
      }),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma approval failed for client review", {
        actionId,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })
      return res.status(502).json({
        success: false,
        error: "Failed to approve action. Please try again or contact support.",
      })
    }

    const feedback = await createReviewFeedback({
      reviewLinkId: reviewLink.id,
      actionId,
      feedbackType: "approved",
      comment: comment ?? null,
      authorName: authorName ?? null,
      authorEmail: authorEmail ?? null,
      authorPhone: authorPhone ?? null,
    })

    await markReviewLinkCompletedIfReady(reviewLink.id)

    return res.json({
      success: true,
      feedback: serializeFeedback(feedback),
    })
  } catch (error) {
    logger.error("Failed to approve action via client review", {
      token,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to approve action",
    })
  }
})

router.post("/token/:token/reject", async (req, res) => {
  const { token } = req.params
  const validation = rejectActionSchema.safeParse(req.body)

  if (!token) {
    return res.status(400).json({ success: false, error: "Review token is required" })
  }

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      error: "Invalid request body",
      details: validation.error.flatten(),
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    return res.status(500).json({
      success: false,
      error: "Service misconfigured",
    })
  }

  try {
    const result = await resolveReviewLink(token)
    if ("error" in result) {
      const { status, message } = result.error
      return res.status(status).json({
        success: false,
        error: message,
      })
    }

    const { reviewLink } = result

    if (!isReviewLinkActive(reviewLink)) {
      return res.status(410).json({
        success: false,
        error: "This review link has expired or been revoked",
        status: reviewLink.status,
      })
    }

    const { actionId, comment, authorName, authorEmail, authorPhone } = validation.data

    const linkAction = ((reviewLink.actions as any[]) || []).find(
      (actionEntry: any) => actionEntry.action && actionEntry.action.id === actionId,
    )

    if (!linkAction || !linkAction.action) {
      return res.status(404).json({
        success: false,
        error: "Action not found for this review link",
      })
    }

    if (linkAction.action.status !== "pending") {
      return res.status(409).json({
        success: false,
        error: "This action has already been processed",
        status: linkAction.action.status,
      })
    }

    const response = await fetch(`${sigmaUrl}/actions/reject/${actionId}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        rejectionReason: comment ?? "Rejected via client review link",
      }),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error")
      logger.error("Sigma rejection failed for client review", {
        actionId,
        status: response.status,
        statusText: response.statusText,
        errorText,
      })
      return res.status(502).json({
        success: false,
        error: "Failed to reject action. Please try again or contact support.",
      })
    }

    const feedback = await createReviewFeedback({
      reviewLinkId: reviewLink.id,
      actionId,
      feedbackType: "rejected",
      comment,
      authorName: authorName ?? null,
      authorEmail: authorEmail ?? null,
      authorPhone: authorPhone ?? null,
    })

    await markReviewLinkCompletedIfReady(reviewLink.id)

    return res.json({
      success: true,
      feedback: serializeFeedback(feedback),
    })
  } catch (error) {
    logger.error("Failed to reject action via client review", {
      token,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to reject action",
    })
  }
})

const getAgentReviewLinksSchema = z.object({
  agentId: z.string().uuid(),
})

router.get("/agents/:agentId/links", async (req, res) => {
  const { agentId } = req.params

  const validation = getAgentReviewLinksSchema.safeParse({ agentId })

  if (!validation.success) {
    logger.warn("Invalid agentId format in review links request", {
      agentId,
      errors: validation.error.flatten(),
      path: req.path,
    })
    return res.status(400).json({
      success: false,
      error: "Invalid agent ID format",
      details: validation.error.flatten(),
    })
  }

  try {
    const limitParam = parseInt(req.query.limit as string, 10)
    const pageParam = parseInt(req.query.page as string, 10)
    const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 10
    const page = Number.isFinite(pageParam) && pageParam >= 0 ? pageParam : 0
    const offset = page * limit
    const status = typeof req.query.status === "string" ? req.query.status : undefined
    const search = typeof req.query.search === "string" ? req.query.search : undefined

    const { reviewLinks, totalCount } = await listReviewLinksForAgent(agentId, {
      limit,
      offset,
      status,
      search,
    })

    return res.json({
      success: true,
      reviewLinks: reviewLinks.map(serializeReviewLinkForAgentView),
      totalCount,
      page,
      limit,
      hasNextPage: offset + reviewLinks.length < totalCount,
    })
  } catch (error) {
    logger.error("Failed to list review links for agent", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      agentId,
      agentIdType: typeof agentId,
      agentIdLength: agentId?.length,
    })

    const errorMessage = error instanceof Error ? error.message : String(error)
    if (
      errorMessage.includes("invalid input syntax for type uuid") ||
      errorMessage.includes("pattern")
    ) {
      return res.status(400).json({
        success: false,
        error: "Invalid agent ID format",
      })
    }

    return res.status(500).json({
      success: false,
      error: "Failed to list review links",
    })
  }
})

export default router
