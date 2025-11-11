import { randomBytes } from "crypto"
import {
  InferSelectModel,
  actionsTable,
  agentsTable,
  and,
  asc,
  db,
  desc,
  eq,
  ilike,
  inArray,
  or,
  reviewFeedbackTable,
  reviewLinkActionsTable,
  reviewLinkStatusEnum,
  reviewLinksTable,
  sql,
  type SQL,
} from "@squib/db"
import logger from "@squib/logger"
import { escape } from "html-escaper"
import dotenv from "dotenv"

dotenv.config()

type ReviewLinkRecord = InferSelectModel<typeof reviewLinksTable>

export type CreateReviewLinkInput = {
  agentId: string
  createdByUserId: string | null
  actionIds: string[]
  recipientEmail?: string
  recipientPhone?: string
  expiresAt?: Date | string | null
  metadata?: Record<string, unknown>
  notes?: string
}

type ExistingActionRecord = Pick<
  InferSelectModel<typeof actionsTable>,
  "id" | "agentId" | "status"
>

const REVIEW_TOKEN_BYTES = 24

function generateToken(): string {
  return randomBytes(REVIEW_TOKEN_BYTES).toString("base64url")
}

async function assertActionsBelongToAgent(
  agentId: string,
  actionIds: string[],
): Promise<ExistingActionRecord[]> {
  if (actionIds.length === 0) {
    throw new Error("At least one action is required to create a review link")
  }

  const uniqueActionIds = Array.from(new Set(actionIds))

  const actions = await db
    .select({
      id: actionsTable.id,
      agentId: actionsTable.agentId,
      status: actionsTable.status,
    })
    .from(actionsTable)
    .where(and(eq(actionsTable.agentId, agentId), inArray(actionsTable.id, uniqueActionIds)))

  if (actions.length !== uniqueActionIds.length) {
    const foundIds = new Set(actions.map((action) => action.id))
    const missingIds = uniqueActionIds.filter((id) => !foundIds.has(id))
    throw new Error(`Some actions are invalid or do not belong to the agent: ${missingIds.join(",")}`)
  }

  return actions
}

export async function createReviewLink(input: CreateReviewLinkInput) {
  const {
    agentId,
    createdByUserId,
    actionIds,
    recipientEmail,
    recipientPhone,
    expiresAt,
    metadata,
    notes,
  } = input

  await assertActionsBelongToAgent(agentId, actionIds)

  const token = generateToken()

  const [link] = await db
    .insert(reviewLinksTable)
    .values({
      agentId,
      createdByUserId,
      token,
      status: "active",
      recipientEmail,
      recipientPhone,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      metadata: metadata ?? {},
      notes,
    })
    .returning()

  if (!link) {
    throw new Error("Failed to create review link record")
  }

  const rows = actionIds.map((actionId, index) => ({
    reviewLinkId: link.id,
    actionId,
    sortOrder: index,
  }))

  if (rows.length > 0) {
    await db.insert(reviewLinkActionsTable).values(rows)
  }

  logger.info("Created review link", {
    agentId,
    reviewLinkId: link.id,
    actionCount: rows.length,
    recipientEmail,
    recipientPhone,
  })

  return {
    link,
    token,
  }
}

export async function getReviewLinkByToken(token: string): Promise<ReviewLinkRecord | null> {
  const link = await db.query.reviewLinksTable.findFirst({
    where: eq(reviewLinksTable.token, token),
  })

  return link ?? null
}

export async function listFeedbackForReviewLink(reviewLinkId: string) {
  return db
    .select()
    .from(reviewFeedbackTable)
    .where(eq(reviewFeedbackTable.reviewLinkId, reviewLinkId))
}

export async function revokeReviewLink(reviewLinkId: string) {
  await db
    .update(reviewLinksTable)
    .set({
      status: "revoked",
      updatedAt: new Date(),
    })
    .where(eq(reviewLinksTable.id, reviewLinkId))
}

export async function listReviewLinksForAgent(
  agentId: string,
  options?: {
    limit?: number
    offset?: number
    status?: string
    search?: string
  },
) {
  const { limit, offset, status, search } = options ?? {}

  const conditions: (SQL<unknown> | undefined)[] = [eq(reviewLinksTable.agentId, agentId)]

  if (status && status !== "all") {
    if (reviewLinkStatusEnum.enumValues.includes(status as (typeof reviewLinkStatusEnum.enumValues)[number])) {
      conditions.push(eq(reviewLinksTable.status, status as (typeof reviewLinkStatusEnum.enumValues)[number]))
    }
  }

  if (search) {
    const likeValue = `%${search}%`
    conditions.push(
      or(
        ilike(reviewLinksTable.recipientEmail, likeValue),
        ilike(reviewLinksTable.recipientPhone, likeValue),
        ilike(reviewLinksTable.notes, likeValue),
        sql`${reviewLinksTable.metadata}::text ILIKE ${likeValue}`,
      ),
    )
  }

  const whereClause = conditions.reduce<SQL<unknown> | undefined>((accumulator, condition) => {
    if (!condition) {
      return accumulator
    }
    if (!accumulator) {
      return condition
    }
    return and(accumulator, condition)
  }, undefined)

  if (!whereClause) {
    throw new Error("Failed to build review link filter conditions")
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reviewLinksTable)
    .where(whereClause)

  const reviewLinks = await db.query.reviewLinksTable.findMany({
    where: whereClause,
    orderBy: (table, { desc: descOrder }) => [descOrder(table.createdAt)],
    limit: typeof limit === "number" ? limit : undefined,
    offset: typeof offset === "number" ? offset : undefined,
    with: {
      actions: {
        columns: {
          id: true,
          actionId: true,
          sortOrder: true,
        },
        orderBy: (linkActions, { asc: ascOrder }) => [ascOrder(linkActions.sortOrder)],
        with: {
          action: true,
        },
      },
      feedback: {
        columns: {
          id: true,
          feedbackType: true,
          submittedAt: true,
          isResolved: true,
          actionId: true,
          comment: true,
          authorName: true,
          authorEmail: true,
          authorPhone: true,
          metadata: true,
          updatedAt: true,
        },
        orderBy: (feedbackTable, { desc: descOrder }) => [descOrder(feedbackTable.submittedAt)],
      },
    },
  })

  return {
    reviewLinks,
    totalCount: count ?? 0,
  }
}

export async function getReviewLinkDetails(reviewLinkId: string) {
  const reviewLink = await db.query.reviewLinksTable.findFirst({
    where: eq(reviewLinksTable.id, reviewLinkId),
    with: {
      agent: {
        columns: {
          id: true,
          name: true,
        },
      },
      actions: {
        orderBy: (linkActions, { asc: ascOrder }) => [ascOrder(linkActions.sortOrder)],
        with: {
          action: true,
        },
      },
      feedback: true,
    },
  })

  if (!reviewLink) {
    return null
  }

  const orderedActions = reviewLink.actions
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((linkAction) => ({
      linkActionId: linkAction.id,
      sortOrder: linkAction.sortOrder,
      action: linkAction.action,
    }))

  return {
    ...reviewLink,
    actions: orderedActions,
  }
}

export async function getReviewLinkWithContextByToken(token: string) {
  const reviewLink = await db.query.reviewLinksTable.findFirst({
    where: eq(reviewLinksTable.token, token),
    with: {
      agent: {
        columns: {
          id: true,
          name: true,
        },
      },
      actions: {
        orderBy: (linkActions, { asc: ascOrder }) => [ascOrder(linkActions.sortOrder)],
        with: {
          action: true,
        },
      },
      feedback: {
        orderBy: (feedback, { desc: descOrder }) => [descOrder(feedback.submittedAt)],
      },
    },
  })

  return reviewLink
}

export function isReviewLinkActive(link: ReviewLinkRecord | null) {
  if (!link) {
    return false
  }

  if (link.status !== "active") {
    return false
  }

  if (link.expiresAt && link.expiresAt < new Date()) {
    return false
  }

  return true
}

export async function recordReviewLinkView(reviewLinkId: string) {
  await db
    .update(reviewLinksTable)
    .set({
      viewCount: sql`${reviewLinksTable.viewCount} + 1`,
      firstViewedAt: sql`COALESCE(${reviewLinksTable.firstViewedAt}, NOW())`,
      lastViewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(reviewLinksTable.id, reviewLinkId))
    .catch((error) => {
      logger.warn("Failed to record review link view", {
        reviewLinkId,
        error: error instanceof Error ? error.message : String(error),
      })
    })
}

export async function ensureActionInReviewLink(reviewLinkId: string, actionId: string) {
  const linkAction = await db.query.reviewLinkActionsTable.findFirst({
    where: and(
      eq(reviewLinkActionsTable.reviewLinkId, reviewLinkId),
      eq(reviewLinkActionsTable.actionId, actionId),
    ),
  })

  if (!linkAction) {
    throw new Error("Action not associated with this review link")
  }

  return linkAction
}

export type CreateReviewFeedbackInput = {
  reviewLinkId: string
  actionId?: string | null
  feedbackType: "comment" | "approved" | "rejected"
  comment?: string | null
  authorName?: string | null
  authorEmail?: string | null
  authorPhone?: string | null
  metadata?: Record<string, unknown> | null
  isResolved?: boolean
}

export async function createReviewFeedback(input: CreateReviewFeedbackInput) {
  const [feedback] = await db
    .insert(reviewFeedbackTable)
    .values({
      reviewLinkId: input.reviewLinkId,
      actionId: input.actionId ?? null,
      feedbackType: input.feedbackType,
      comment: input.comment ?? null,
      authorName: input.authorName ?? null,
      authorEmail: input.authorEmail ?? null,
      authorPhone: input.authorPhone ?? null,
      metadata: input.metadata ?? null,
      isResolved: input.isResolved ?? false,
    })
    .returning()

  await db
    .update(reviewLinksTable)
    .set({
      updatedAt: new Date(),
    })
    .where(eq(reviewLinksTable.id, input.reviewLinkId))
    .catch((error) => {
      logger.warn("Failed to bump review link timestamp after feedback", {
        reviewLinkId: input.reviewLinkId,
        error: error instanceof Error ? error.message : String(error),
      })
    })

  return feedback
}

export async function markReviewLinkCompletedIfReady(reviewLinkId: string) {
  const pendingActions = await db
    .select({
      id: actionsTable.id,
    })
    .from(reviewLinkActionsTable)
    .innerJoin(actionsTable, eq(reviewLinkActionsTable.actionId, actionsTable.id))
    .where(
      and(
        eq(reviewLinkActionsTable.reviewLinkId, reviewLinkId),
        inArray(actionsTable.status, ["pending", "scheduled"]),
      ),
    )

  if (pendingActions.length === 0) {
    await db
      .update(reviewLinksTable)
      .set({
        status: "completed",
        updatedAt: new Date(),
      })
      .where(eq(reviewLinksTable.id, reviewLinkId))
  }
}

export async function markReviewLinkExpired(reviewLinkId: string) {
  await db
    .update(reviewLinksTable)
    .set({
      status: "expired",
      updatedAt: new Date(),
    })
    .where(eq(reviewLinksTable.id, reviewLinkId))
}

function extractActionSummary(action: InferSelectModel<typeof actionsTable>): string {
  try {
    const data = action.data as any
    if (!data) {
      return ""
    }

    if (typeof data === "string") {
      return data
    }

    if (data.content) {
      const content = data.content
      if (typeof content === "string") {
        return content
      }
      if (content && typeof content === "object" && "text" in content) {
        return String(content.text)
      }
    }

    if (Array.isArray(data.variations) && data.variations.length > 0) {
      const first = data.variations[0]
      if (first && typeof first === "object" && "content" in first) {
        return String(first.content ?? "")
      }
    }

    if (data.text) {
      return String(data.text)
    }

    return ""
  } catch (error) {
    logger.warn("Failed to extract action summary for email", {
      actionId: action.id,
      error: error instanceof Error ? error.message : String(error),
    })
    return ""
  }
}

export async function sendReviewInviteEmail({
  agentId,
  actionIds,
  reviewerName,
  reviewerEmail,
  reviewerPhone,
  token,
}: {
  agentId: string
  actionIds: string[]
  reviewerName: string
  reviewerEmail: string
  reviewerPhone?: string
  token: string
}) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.warn("SENDGRID_API_KEY not configured")
    return { success: false, error: "Email service not configured" }
  }

  const fromEmail = process.env.SENDGRID_FROM_EMAIL || "reviews@heysquib.com"
  const fromName =
    process.env.SENDGRID_FROM_NAME ||
    (process.env.SENDGRID_FROM_EMAIL ? "Squib Reviews" : undefined)

  try {
    logger.info("Preparing invite payload", {
      agentId,
      reviewerEmail,
      actionCount: actionIds.length,
      fromEmail,
    })

    const [agent, actions] = await Promise.all([
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      }),
      db
        .select()
        .from(actionsTable)
        .where(inArray(actionsTable.id, actionIds))
        .limit(5),
    ])

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
    const reviewUrl = `${appUrl.replace(/\/$/, "")}/review/${token}`

    const actionSummaries = actions
      .map((action) => extractActionSummary(action))
      .filter((summary) => summary.trim().length > 0)
      .slice(0, 3)

    const subject = `${escape(agent?.name ?? "Your agent")} has content to review`

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
        <div style="text-align: left; margin-bottom: 24px;">
          <img src="https://heysquib.com/branding/internal/logo.png"
               alt="Squib Logo"
               style="width: 90px; height: auto; max-width: 100%;" />
        </div>

        <h1 style="font-size: 26px; margin-bottom: 16px; color: #1a1a1a;">
          ${escape(agent?.name ?? "Your agent")} has content ready for review
        </h1>

        <p style="font-size: 16px; line-height: 1.6; margin-bottom: 16px;">
          Hi ${escape(reviewerName)},<br />
          Please review and approve the latest draft${actionIds.length > 1 ? "s" : ""} prepared for you.
        </p>

        ${
          actionSummaries.length > 0
            ? `
          <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 18px; margin: 24px 0;">
            ${actionSummaries
              .map(
                (summary) => `
              <p style="margin: 0 0 12px 0; font-size: 15px; line-height: 1.6;">
                “${escape(summary.length > 220 ? summary.slice(0, 220) + "..." : summary)}”
              </p>
            `,
              )
              .join("")}
          </div>
        `
            : ""
        }

        <p style="text-align: center; margin: 32px 0;">
          <a href="${reviewUrl}"
             style="background-color: #8b5cf6; color: #ffffff; text-decoration: none; font-weight: bold; padding: 14px 28px; border-radius: 6px; display: inline-block;">
            Review &amp; Approve Content
          </a>
        </p>

        <p style="font-size: 14px; line-height: 1.6; color: #6b7280;">
          This link allows you to approve, reject, or comment without logging into Squib.
          ${reviewerPhone ? `<br/>We'll also keep ${escape(reviewerPhone)} on file if the team needs to follow up.` : ""}
        </p>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 32px 0;" />

        <p style="font-size: 13px; line-height: 1.6; color: #9ca3af;">
          If the button above doesn’t work, copy and paste this link into your browser:<br />
          <a href="${reviewUrl}" style="color: #6366f1;">${reviewUrl}</a>
        </p>
      </div>
    `

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: reviewerEmail, name: reviewerName }],
            subject,
          },
        ],
        from: {
          email: fromEmail,
          name: agent?.name ? `${agent.name} via Squib` : fromName ?? "Squib Reviews",
        },
        content: [
          {
            type: "text/html",
            value: htmlContent,
          },
        ],
      }),
    })

    logger.info("Sending review invite", {
      agentId,
      reviewerEmail,
      actionIds,
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error("Failed to send email", {
        status: response.status,
        statusText: response.statusText,
        errorText,
      })
      return { success: false, error: response.statusText }
    }

    logger.info("Review invite sent successfully", {
      agentId,
      reviewerEmail,
      responseStatus: response.status,
    })
    return { success: true }
  } catch (error) {
    logger.error("Error sending invite", {
      agentId,
      error: error instanceof Error ? error.message : String(error),
    })
    return { success: false, error: "Failed to send review invite" }
  }
}

