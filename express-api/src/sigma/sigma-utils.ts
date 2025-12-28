import { agentsTable, and, db, eq, or } from "@squib/db"
import logger from "@squib/logger"
import {
  createPostSchema,
  generateDMVariationsSchema,
  generateQuoteVariationsSchema,
  generateReplyVariationsSchema,
  getAgentStatusSchema,
  restartAgentSchema,
  startAgentSchema,
  stopAgentSchema,
  validateCredentialsSchema,
} from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import z from "zod"
import { getFlowgladClient } from "../flowglad"
import validateAgentAccess from "../utils/validateAgentAccess"

export async function startAgent(input: z.infer<typeof startAgentSchema>, ctx: TRPCContext) {
  const { id, proxyLocation } = input
  const flowglad = await getFlowgladClient()

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to start an agent",
    })
  }

  const canAccess = await validateAgentAccess(id, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to start this agent",
    })
  }
  // Validate that the user owns this agent
  const [agent, runningAgents, { currentSubscriptions }] = await Promise.all([
    db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, id),
    }),
    db.query.agentsTable.findMany({
      where: and(
        eq(agentsTable.userId, ctx.userId),
        or(eq(agentsTable.status, "running"), eq(agentsTable.status, "starting")),
      ),
    }),
    flowglad.customers.retrieveBilling(ctx.userId),
  ])

  if (!agent) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Agent not found",
    })
  }

  if (proxyLocation) {
    await db
      .update(agentsTable)
      .set({
        proxyCountry: proxyLocation.country,
        proxyState: proxyLocation.state || null,
        proxyCity: proxyLocation.city || null,
        proxyZip: proxyLocation.zip || null,
        proxyLocationSelected: true,
      })
      .where(eq(agentsTable.id, id))
  }

  // Check payment eligibility before starting agent

  if (agent.type === "engagement_only") {
    const currentRunningOfType =
      runningAgents.filter((a) => a.type === "engagement_only").length ?? 0
    const limit =
      currentSubscriptions?.filter((s) =>
        s.subscriptionItems.some((i) => i.price?.slug?.includes("engagement_only")),
      ).length ?? 0
    if (currentRunningOfType >= limit) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `You can only run ${limit} ${agent.client} engagement only agent(s) at a time`,
      })
    }
  }
  if (agent.type === "full_access") {
    // here we also check the client
    // TODO: call matt about this, this shit makes no sense
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/agents/start/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // Handle specific error cases from sigma engine
      if (errorData.error === "ACCOUNT_BLOCKED") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "ACCOUNT_BLOCKED",
        })
      }

      logger.error("Sigma start agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to start agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to start agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to start agent",
    })
  }
}

export async function stopAgent(input: z.infer<typeof stopAgentSchema>, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to stop an agent",
    })
  }

  // Validate that the user owns this agent
  const canAccess = await validateAgentAccess(id, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to stop this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/agents/stop/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // If agent is not found in sigma engine, consider it a success (idempotent)
      if (errorData.message === "Agent not found") {
        logger.info("Agent not found in sigma engine, considering stop successful", { agentId: id })
        return { success: true }
      }

      logger.error("Sigma stop agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to stop agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to stop agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to stop agent",
    })
  }
}

export async function restartAgent(input: z.infer<typeof restartAgentSchema>, ctx: TRPCContext) {
  const { id } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to restart an agent",
    })
  }

  // Validate that the user owns this agent
  const canAccess = await validateAgentAccess(id, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to restart this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/agents/restart/${id}`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      logger.error("Sigma restart agent failed", {
        agentId: id,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to restart agent",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to restart agent", { agentId: id, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to restart agent",
    })
  }
}

export async function validateCredentials(
  input: z.infer<typeof validateCredentialsSchema>,
  ctx: TRPCContext,
) {
  const { client, username, password, email, cookieData } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to validate credentials",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: {
      client: string
      username: string
      password: string
      email: string
      userId: string
      cookieData?: unknown
    } = {
      client,
      username,
      password,
      email,
      userId: ctx.userId,
    }

    if (cookieData) {
      requestBody.cookieData = cookieData
    }

    const response = await fetch(`${sigmaUrl}/validate-credentials`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      // Handle specific validation error codes from sigma engine
      const errorCode = errorData.code
      if (errorCode) {
        // Return specific error codes for the frontend to handle
        if (
          [
            "ACCOUNT_BLOCKED",
            "ACCOUNT_NOT_FOUND",
            "WRONG_PASSWORD",
            "PASSKEY_VERIFICATION_ON",
            "INVALID_COOKIES",
            "COOKIE_VALIDATION_FAILED",
          ].includes(errorCode)
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: errorCode,
          })
        }
      }

      logger.error("Sigma validate credentials failed", {
        client,
        username,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to validate credentials",
      })
    }

    return { success: true }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to validate credentials", { client, username, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to validate credentials",
    })
  }
}

export async function getAgentStatus(
  input: z.infer<typeof getAgentStatusSchema>,
  ctx: TRPCContext,
) {
  const { agentIds } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to get agent status",
    })
  }

  try {
    // Get user to check if they're part of an agency
    const user = await db.query.usersTable.findFirst({
      where: (users, { eq }) => eq(users.id, ctx.userId!),
    })

    let allAgents: any[] = []

    // Get user's own agents
    if (agentIds && agentIds.length > 0) {
      const userAgents = await db.query.agentsTable.findMany({
        where: (agents, { and, eq, inArray }) =>
          and(eq(agents.userId, ctx.userId!), inArray(agents.id, agentIds)),
      })
      allAgents = [...userAgents]
    } else {
      const userAgents = await db.query.agentsTable.findMany({
        where: eq(agentsTable.userId, ctx.userId),
      })
      allAgents = [...userAgents]
    }

    // If user is part of an agency, also get agents from agency buckets they have access to
    if (user?.agencyId) {
      const userRole = await db.query.agencyUserRolesTable.findFirst({
        where: (roles, { and, eq }) =>
          and(eq(roles.userId, ctx.userId!), eq(roles.agencyId, user.agencyId!)),
      })

      if (userRole) {
        // If user is owner or admin, get all agents from all agency buckets
        if (userRole.role === "owner" || userRole.role === "admin") {
          const agencyBuckets = await db.query.agencyBucketsTable.findMany({
            where: (buckets, { eq }) => eq(buckets.agencyId, user.agencyId!),
          })

          const bucketIds = agencyBuckets.map((b) => b.id)
          if (bucketIds.length > 0) {
            const bucketAgents = await db.query.agentsTable.findMany({
              where: (agents, { inArray, isNotNull }) =>
                and(inArray(agents.agencyBucketId, bucketIds), isNotNull(agents.agencyBucketId)),
            })
            allAgents = [...allAgents, ...bucketAgents]
          }
        } else {
          // For regular members, get agents from buckets they're assigned to
          const userBuckets = await db.query.bucketToUsersTable.findMany({
            where: (bucketUsers, { eq }) => eq(bucketUsers.userId, ctx.userId!),
          })

          if (userBuckets.length > 0) {
            const bucketIds = userBuckets.map((b) => b.bucketId)
            const bucketAgents = await db.query.agentsTable.findMany({
              where: (agents, { inArray, isNotNull }) =>
                and(inArray(agents.agencyBucketId, bucketIds), isNotNull(agents.agencyBucketId)),
            })
            allAgents = [...allAgents, ...bucketAgents]
          }
        }
      }
    }

    // Also get agents where user has client access (read-only access via invites)
    const clientAccessRecords = await db.query.clientAgentAccessTable.findMany({
      where: (access, { eq }) => eq(access.userId, ctx.userId!),
      with: {
        agent: true,
      },
    })

    if (clientAccessRecords.length > 0) {
      const clientAccessAgents = clientAccessRecords.map((record) => record.agent)
      allAgents = [...allAgents, ...clientAccessAgents]
    }

    const uniqueAgents = Array.from(new Map(allAgents.map((agent) => [agent.id, agent])).values())

    return uniqueAgents.map((agent) => ({
      id: agent.id,
      type: agent.type,
      client: agent.client,
      status: agent.status,
      lastActivity: agent.lastActivity,
      statusReason: agent.statusReason,
    }))
  } catch (error) {
    logger.error("Failed to get agent status", { userId: ctx.userId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to get agent status",
    })
  }
}

export async function createPost(input: z.infer<typeof createPostSchema>, ctx: TRPCContext) {
  const {
    agentId,
    text,
    imageIds = [],
    videoIds = [],
    generateVariations = false,
    actionId,
    subreddit,
    generateAIImages = false,
    aiImageCount = 0,
    aiImageModel,
    customImagePrompt,
    knowledgeGroundingEnabled,
    knowledgeGroundingMode,
    ephemeralContext,
    urlContext,
  } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to create a post",
    })
  }

  // Validate that the user owns this agent
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to create a post for this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const requestBody: Record<string, unknown> = {
      agentId,
      context: text,
      imageIds,
      videoIds,
      generateVariations,
      actionId,
      subreddit,
      generateAIImages,
      aiImageCount,
      aiImageModel,
      customImagePrompt,
    }

    if (knowledgeGroundingEnabled !== undefined) {
      requestBody.knowledgeGroundingEnabled = knowledgeGroundingEnabled
    }
    if (knowledgeGroundingMode) {
      requestBody.knowledgeGroundingMode = knowledgeGroundingMode
    }
    if (ephemeralContext) {
      logger.info(`[createPost] Forwarding ephemeral context to Sigma: ${ephemeralContext}`)
      requestBody.ephemeralContext = ephemeralContext
    }
    if (urlContext) {
      logger.info(`[createPost] Forwarding URL context to Sigma (length: ${urlContext.length})`)
      requestBody.urlContext = urlContext
    }

    // Fire-and-forget: Don't await the response since post generation takes 2-3 minutes
    // and would cause HTTP timeouts. The post will be created in the background.
    fetch(`${sigmaUrl}/create-post`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })
      .then(async (response) => {
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          logger.error("Sigma create post failed", {
            agentId,
            status: response.status,
            statusText: response.statusText,
            error: errorData,
          })
        } else {
          logger.info("Sigma create post initiated successfully", { agentId })
        }
      })
      .catch((error) => {
        logger.error("Sigma create post request failed", {
          agentId,
          error: error instanceof Error ? error.message : String(error),
        })
      })

    // Return immediately - the post will be created in the background
    return { success: true, message: "Post creation initiated" }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to create post", { agentId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to create post",
    })
  }
}

export async function generateReplyVariations(
  input: z.infer<typeof generateReplyVariationsSchema>,
  ctx: TRPCContext,
) {
  const { agentId, actionId, existingContent } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to generate reply variations",
    })
  }

  // Validate that the user owns this agent
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to generate reply variations for this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/generate-reply-variations`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        actionId,
        existingContent,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      logger.error("Sigma generate reply variations failed", {
        agentId,
        actionId,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to generate reply variations",
      })
    }

    const data = await response.json()
    return data
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to generate reply variations", { agentId, actionId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to generate reply variations",
    })
  }
}

export async function generateQuoteVariations(
  input: z.infer<typeof generateQuoteVariationsSchema>,
  ctx: TRPCContext,
) {
  const { agentId, actionId, existingContent } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to generate quote variations",
    })
  }

  // Validate that the user owns this agent
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to generate quote variations for this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/generate-quote-variations`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        actionId,
        existingContent,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      logger.error("Sigma generate quote variations failed", {
        agentId,
        actionId,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to generate quote variations",
      })
    }

    const data = await response.json()
    return data
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to generate quote variations", { agentId, actionId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to generate quote variations",
    })
  }
}

export async function generateDMVariations(
  input: z.infer<typeof generateDMVariationsSchema>,
  ctx: TRPCContext,
) {
  const { agentId, actionId, existingContent } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to generate DM variations",
    })
  }

  const canAccess = await validateAgentAccess(agentId, ctx.userId, "member")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to generate DM variations for this agent",
    })
  }

  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("Missing SIGMA_URL or SIGMA_SECRET environment variables")
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Server configuration error",
    })
  }

  try {
    const response = await fetch(`${sigmaUrl}/generate-dm-variations`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agentId,
        actionId,
        existingContent,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      logger.error("Sigma generate DM variations failed", {
        agentId,
        actionId,
        status: response.status,
        statusText: response.statusText,
        error: errorData,
      })

      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: errorData.message || "Failed to generate DM variations",
      })
    }

    const data = await response.json()
    return data
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Failed to generate DM variations", { agentId, actionId, error })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to generate DM variations",
    })
  }
}
