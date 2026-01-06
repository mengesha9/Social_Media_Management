import {
  actionsTable,
  agentsTable,
  agentUserLogsTable,
  and,
  charactersTable,
  db,
  eq,
  leadsTable,
  linkedinProfilesTable,
  onboardingTable,
  usersTable,
} from "@squib/db"
import { setLLMObserver } from "@squib/llm"
import logger from "@squib/logger"
import initPromptLayerController from "@squib/promptlayer-controller"
import cors from "cors"
import { config } from "dotenv"
import express from "express"
import fs from "fs"
import { BrandAuditService } from "./brand-audit/brand-audit-service"
import { AgentManager } from "./core/AgentManager"
import { CreationClient } from "./creation/client"
import { LeadEnrichmentService } from "./creation/LeadEnrichmentService"
import { LeadMemoryService } from "./memory/LeadMemoryService"
import processOnboardingFeedback, { FeedbackRow } from "./onboarding/process-feedback"
import { DirectClient } from "./platforms/direct/client"
import { ScrapedLinkedInProfile, ScrapedLinkedInTimeline } from "./platforms/linkedin/types"
import communityRouter from "./routes/community-routes"
import oauthRouter from "./routes/oauth-routes"
import redditRouter from "./routes/reddit-routes"
import { RewriteService, RewriteServiceError } from "./services/RewriteService"
import getAgentById from "./utils/getAgentById"
import { countVisibleCharacters } from "./utils/text"

/**
 * TODO:
 * Get linkedin profile and posts for selected users
 * use that data to make an initial character file (same idea as twitter)
 * use already scraped posts to do training loop (again same idea as twitter)
 */

config({ path: "../.env" })

// Debug: Log Oxylabs environment variables on startup
logger.info("[STARTUP] Environment variables loaded:", {
  USE_OXYLABS: process.env.USE_OXYLABS || "NOT SET",
  OXYLABS_CUSTOMER_USERNAME: process.env.OXYLABS_CUSTOMER_USERNAME ? "SET" : "NOT SET",
  OXYLABS_PASSWORD: process.env.OXYLABS_PASSWORD ? "SET" : "NOT SET",
  env_file_path: "../.env",
})

const app = express()
const port = 3000

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
  })
})

// Middleware
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-USER-ID", "X-Sigma-Secret"],
  }),
)

app.use(express.json({ limit: "500kb" }))

app.use((req, res, next) => {
  const apiKey = req.get("X-Sigma-Secret")

  if (!apiKey || apiKey !== process.env.SIGMA_SECRET) {
    // Log detailed information about unauthorized access attempts
    logger.warn("UNAUTHORIZED ACCESS ATTEMPT !!!", {
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      path: req.path,
      userAgent: req.get("User-Agent"),
      origin: req.get("Origin"),
      referer: req.get("Referer"),
      host: req.get("Host"),
      requestId: req.get("X-Request-ID") || "unknown",
      headers: Object.keys(req.headers).join(", "),
    })
    return res.status(403).json({ message: "Forbidden" })
  }

  next()
})

// Initialize the agent manager
const agentManager = new AgentManager()

// Export for platform clients
export { agentManager }
const directClients: Map<string, DirectClient> = new Map()

// Initialize brand audit service
const brandAuditService = new BrandAuditService()

// Export API keys for services
export const ANTHROPIC_KEY = process.env.SIGMA_ANTHROPIC_KEY || ""

app.post("/validate-credentials", async (req, res) => {
  try {
    const { client } = req.body

    if (client !== "twitter") {
      return res.status(400).json({
        success: false,
        error: "Invalid client",
      })
    }

    return res.status(410).json({
      success: false,
      error: "AUTHENTICATION_METHOD_DEPRECATED",
      message: "Cookie-based authentication is deprecated. Please use OAuth 2.0 instead.",
    })
  } catch (error) {
    logger.error("Error in deprecated credentials endpoint:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/create-agent", async (req, res) => {
  const { onboardingId } = req.body
  if (!onboardingId) {
    return res.status(400).json({ error: "Missing onboardingId" })
  }

  const onboarding = await db.query.onboardingTable.findFirst({
    where: eq(onboardingTable.id, onboardingId),
  })

  if (!onboarding) {
    return res.status(404).json({ error: "Onboarding not found" })
  }

  const creationClient = new CreationClient(onboarding, {
    onCleanup: (id) => agentManager.removeCreationClient(id),
  })

  // Store the creation client in AgentManager
  agentManager.setCreationClient(onboardingId, creationClient)

  creationClient.start()

  res.json({ success: true, message: "Agent creation started" })
})

app.post("/update-agent", async (req, res) => {
  const { onboardingId, changedFields } = req.body

  if (!onboardingId) {
    return res.status(400).json({ error: "Missing onboardingId" })
  }

  if (!changedFields || !Array.isArray(changedFields) || changedFields.length === 0) {
    return res.status(400).json({ error: "Missing or invalid changedFields array" })
  }

  logger.info(`[API] /update-agent request received for onboarding: ${onboardingId}`)
  logger.info(`[API] Changed fields: ${changedFields.join(", ")}`)

  const { partiallyRegenerateCharacter } = await import("./creation/partialUpdate")

  const result = await partiallyRegenerateCharacter({
    onboardingId,
    changedFields,
  })

  if (!result.success) {
    logger.error(`[API] Partial regeneration failed: ${result.error}`)
    return res.status(500).json({ error: result.error })
  }

  logger.info(`[API] ✅ Partial regeneration completed successfully`)
  res.json({ success: true, message: "Character updated successfully" })
})

app.post("/create-post", async (req, res) => {
  try {
    const {
      agentId,
      context,
      text,
      imageIds,
      videoIds = [],
      generateVariations = false,
      analyzeImages = false,
      actionId,
      subreddit,
      generateAIImages = false,
      aiImageCount = 1,
      aiImageModel = "dall-e-3",
      customImagePrompt = "",
      knowledgeGroundingEnabled,
      knowledgeGroundingMode = "loose",
      ephemeralContext,
      urlContext,
    } = req.body

    logger.info("[API] /create-post request received", {
      agentId,
      hasContext: !!(context ?? text),
      imageCount: Array.isArray(imageIds) ? imageIds.length : 0,
      videoCount: Array.isArray(videoIds) ? videoIds.length : 0,
      generateVariations,
      analyzeImages,
      generateAIImages,
      aiImageCount,
      aiImageModel,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      hasEphemeralContext: !!ephemeralContext,
      ephemeralContextPreview: ephemeralContext
        ? ephemeralContext.substring(0, 50) + "..."
        : "none",
      hasUrlContext: !!urlContext,
      urlContextLength: urlContext ? urlContext.length : 0,
    })

    if (!agentId) {
      return res.status(400).json({ error: "Missing required fields" })
    }
    const effectiveContext = context ?? text
    if (!effectiveContext && !imageIds && (!videoIds || videoIds.length === 0)) {
      return res
        .status(400)
        .json({ error: "At least one of context, imageIds, or videoIds is required" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const agentData = agent.getAgentData()
    const userId = agentData.userId
    if (!userId) {
      return res.status(400).json({ error: "User ID is required" })
    }

    if (agentData.type === "engagement_only") {
      logger.info("[create-post] Agent is limited, blocked request")
      return res.status(403).json({ error: "Agent is limited" })
    }

    const result = await agent.createPost(
      effectiveContext,
      imageIds,
      generateVariations,
      analyzeImages,
      actionId,
      subreddit,
      generateAIImages,
      aiImageCount,
      aiImageModel,
      customImagePrompt,
      knowledgeGroundingEnabled,
      knowledgeGroundingMode,
      ephemeralContext,
      urlContext,
      videoIds, // Pass video IDs
    )

    // If variations were requested and generated, include them in the response
    if (
      generateVariations &&
      result &&
      typeof result === "object" &&
      "variations" in result &&
      result.variations
    ) {
      return res.status(200).json({
        success: true,
        post: {
          actionId: (result as any).actionId,
          content: (result as any).post,
          variations: result.variations,
        },
      })
    }

    return res.status(200).json({ success: true, post: result })
  } catch (error) {
    logger.error("Failed to create post:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to create post",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/generate-reply-variations", async (req, res) => {
  try {
    const { agentId, actionId, existingContent } = req.body

    if (!agentId || !actionId || !existingContent) {
      return res
        .status(400)
        .json({ error: "Missing required fields: agentId, actionId, existingContent" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const result = await agent.generateReplyVariations(actionId, existingContent)

    if (result && result.variations) {
      return res.status(200).json({
        success: true,
        reply: {
          variations: result.variations,
        },
      })
    }

    return res.status(200).json({ success: true, reply: result })
  } catch (error) {
    logger.error("Failed to generate reply variations:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to generate reply variations",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/generate-quote-variations", async (req, res) => {
  try {
    const { agentId, actionId, existingContent } = req.body

    if (!agentId || !actionId || !existingContent) {
      return res
        .status(400)
        .json({ error: "Missing required fields: agentId, actionId, existingContent" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const agentData = agent.getAgentData()
    const userId = agentData.userId
    if (!userId) {
      return res.status(400).json({ error: "User ID is required" })
    }
    if (agentData.type === "engagement_only") {
      logger.info("[generate-quote-variations] Agent is limited, blocked request")
      return res.status(403).json({ error: "Agent is limited" })
    }

    const result = await agent.generateQuoteVariations(actionId, existingContent)

    if (result && result.variations) {
      return res.status(200).json({
        success: true,
        quote: {
          variations: result.variations,
        },
      })
    }

    return res.status(200).json({ success: true, quote: result })
  } catch (error) {
    logger.error("Failed to generate quote variations:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to generate quote variations",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/generate-dm-variations", async (req, res) => {
  try {
    const { agentId, actionId, existingContent } = req.body

    if (!agentId || !actionId || !existingContent) {
      return res
        .status(400)
        .json({ error: "Missing required fields: agentId, actionId, existingContent" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const agentData = agent.getAgentData()
    const userId = agentData.userId
    if (!userId) {
      return res.status(400).json({ error: "User ID is required" })
    }
    if (agentData.type === "engagement_only") {
      logger.info("[generate-dm-variations] Agent is limited, blocked request")
      return res.status(403).json({ error: "Agent is limited" })
    }

    const result = await agent.generateDMVariations(actionId, existingContent)

    if (result && result.variations) {
      return res.status(200).json({
        success: true,
        dm: {
          variations: result.variations,
        },
      })
    }

    return res.status(200).json({ success: true, dm: result })
  } catch (error) {
    logger.error("Failed to generate DM variations:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to generate DM variations",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

const handleDiscoverDMTargets = async (req: any, res: any) => {
  try {
    const { agentId, listId } = req.body

    if (!agentId || !listId) {
      return res.status(400).json({ error: "Missing required fields: agentId, listId" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const agentData = agent.getAgentData()
    const userId = agentData.userId
    if (!userId) {
      return res.status(400).json({ error: "User ID is required" })
    }
    if (agentData.type === "engagement_only") {
      logger.info("[discover-dm-targets] Agent is limited, blocked request")
      return res.status(403).json({ error: "Agent is limited" })
    }
    if (agentData.client !== "twitter") {
      return res
        .status(400)
        .json({ error: "DM target discovery is only available for Twitter agents" })
    }

    await agent.discoverDMTargets(listId)

    return res.status(200).json({
      success: true,
      message: "DM target discovery started",
    })
  } catch (error) {
    logger.error("Failed to discover DM targets:", error)

    // Handle Twitter rate limit errors specifically
    const isRateLimitError =
      (error instanceof Error && error.name === "TwitterRateLimitError") ||
      (error instanceof Error && error.message.includes("rate limit")) ||
      (error instanceof Error && error.message.includes("Usage cap exceeded"))

    if (isRateLimitError) {
      const resetAt = (error as any).resetAt
      const resetDate = resetAt ? new Date(resetAt) : null
      const resetTime = resetDate ? resetDate.toISOString() : null

      return res.status(429).json({
        success: false,
        error: "Twitter API rate limit exceeded",
        message: "Twitter API usage cap exceeded. Please try again later.",
        rateLimitReset: resetTime,
        retryAfter: resetDate ? Math.ceil((resetDate.getTime() - Date.now()) / 1000) : null,
      })
    }

    return res.status(500).json({
      success: false,
      error: "Failed to discover DM targets",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
}

app.post("/discover-dm-targets", handleDiscoverDMTargets)

app.post("/api/discover-dm-targets", handleDiscoverDMTargets)

// Get a specific agent status
app.get("/status/:id", async (req, res) => {
  try {
    const agentId = req.params.id
    const status = await agentManager.getAgentStatus(agentId)

    if (!status) {
      return res.status(404).json({ error: "Agent not found" })
    }

    res.json(status)
  } catch (error) {
    logger.error(`Failed to get agent ${req.params.id} status:`, error)
    res.status(500).json({
      error: "Failed to get agent status",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/actions/approve/:id", async (req, res) => {
  let id: string | undefined
  let action: any | undefined
  let agent: any | undefined

  try {
    id = req.params.id
    if (!id) {
      logger.error(`Action ID is required`)
      throw new Error("id_required")
    }
    action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })
    if (!action) {
      logger.error(`Action not found for id ${id}`)
      throw new Error("not_found")
    }
    if (action.status === "flagged") {
      logger.warn("Attempted to approve flagged action", {
        actionId: id,
        agentId: action.agentId,
      })
      return res.status(409).json({
        success: false,
        error: "Action is flagged for review and must be resolved before approval",
      })
    }

    // Check if action is already approved or rejected - prevent double execution
    if (action.status === "approved") {
      logger.warn("Attempted to approve already approved action", {
        actionId: id,
        agentId: action.agentId,
      })
      return res.status(409).json({
        success: false,
        error: "Action has already been approved and executed",
      })
    }

    if (action.status === "rejected") {
      logger.warn("Attempted to approve rejected action", {
        actionId: id,
        agentId: action.agentId,
      })
      return res.status(409).json({
        success: false,
        error: "Action has been rejected and cannot be approved",
      })
    }

    agent = agentManager.getAgent(action.agentId)
    if (!agent) {
      logger.info(`Agent not running for action ${id}, attempting to start agent ${action.agentId}`)

      // Try to start the agent
      const startResult = await agentManager.startAgent(action.agentId)
      if (!startResult.success) {
        logger.error(
          `Failed to start agent ${action.agentId} for action approval: ${startResult.error}`,
        )
        await db.insert(agentUserLogsTable).values({
          agentId: action.agentId,
          level: "error",
          data: {
            code: 409,
            message: "Failed to approve action - agent could not be started",
            hasAction: true,
            data: {
              actionId: id,
              startError: startResult.error,
            },
          },
        })
        throw new Error("agent_start_failed")
      }

      // Get the agent again after starting
      agent = agentManager.getAgent(action.agentId)
      if (!agent) {
        logger.error(
          `Agent still not found after starting for action ${id}, agentId: ${action.agentId}`,
        )
        await db.insert(agentUserLogsTable).values({
          agentId: action.agentId,
          level: "error",
          data: {
            code: 409,
            message: "Failed to approve action - agent not available after start",
            hasAction: true,
            data: {
              actionId: id,
            },
          },
        })
        throw new Error("agent_not_found")
      }

      logger.info(`Successfully started agent ${action.agentId} for action approval`)
    }

    // Allow optional overrides from request body (e.g., Reddit flair)
    try {
      const body = req.body || {}
      const flairId = body?.flairId as string | undefined
      const flairText = body?.flairText as string | undefined
      const overrideUrl = body?.url as string | undefined
      if (
        (flairId || flairText || overrideUrl) &&
        action?.client === "reddit" &&
        action?.type === "post"
      ) {
        const mergedData = {
          ...(action.data || {}),
          flairId: flairId ?? (action.data?.flairId as string | undefined),
          flairText: flairText ?? (action.data?.flairText as string | undefined),
          url: overrideUrl ?? (action.data?.url as string | undefined),
          // If a URL is provided for a subreddit that may require link posts, hint postType
          postType: overrideUrl ? "link" : action.data?.postType || "text",
        }
        await db.update(actionsTable).set({ data: mergedData }).where(eq(actionsTable.id, id))

        // Reload action with merged data
        action = await db.query.actionsTable.findFirst({ where: eq(actionsTable.id, id) })
      }
    } catch (mergeErr) {
      logger.warn("Failed to merge optional approval overrides", {
        actionId: id,
        error: mergeErr instanceof Error ? mergeErr.message : String(mergeErr),
      })
    }

    // Track tone analytics if variants exist
    try {
      const actionData = action.data as any
      const variations = actionData.variations
      const selectedIndex = actionData.selectedIndex ?? 0

      if (variations && variations.length > 0 && variations[selectedIndex]?.tone?.label) {
        const { ToneAnalyticsTracker } = await import("./services/ToneAnalyticsTracker")
        const tracker = new ToneAnalyticsTracker()

        await tracker.trackVariantSelection(id, variations[selectedIndex].tone.label)
        await tracker.trackVariantPublished(id)

        logger.info("Tracked tone variant approval", {
          actionId: id,
          selectedTone: variations[selectedIndex].tone.label,
        })
      }
    } catch (trackError) {
      logger.warn("Failed to track tone analytics", { error: trackError })
    }

    // Execute the approved action
    const result = await agent.approveAction(action)

    if (result && !result.success && result.rateLimited) {
      const resetAt = result.resetAt ? new Date(result.resetAt).toISOString() : undefined
      return res.status(200).json({
        success: false,
        rateLimited: true,
        message: `Action rate limited. Please try again after ${resetAt ? new Date(result.resetAt).toLocaleString() : "rate limit resets"}.`,
        resetAt: resetAt,
      })
    }

    // Process positive feedback for the action memory
    const temporalService = agentManager.getTemporalLearningService()
    try {
      // Try to get memory ID from cache (stored during action queueing)
      const cacheKey = `action_memory_${id}`
      const memoryId = await agent.getCache(cacheKey)
      if (memoryId) {
        const agentData = agent.getAgentData()
        await temporalService.processFeedback(memoryId, action.agentId, {
          type: "approval",
          userId: agentData.userId || "system",
        })
        logger.info(`Processed approval feedback for action ${id}, memory ${memoryId}`, {
          characterId: agentData.characterId,
          feedbackType: "approval",
        })
      } else {
        logger.warn(`No memory ID found for approved action ${id}`)
      }
    } catch (feedbackError) {
      logger.error(`Failed to process approval feedback for action ${id}:`, feedbackError)
      // Don't fail the approval if feedback processing fails
    }

    return res.status(200).json({
      success: true,
      message: "Action approved",
    })
  } catch (error) {
    logger.error("Failed to approve action:", {
      error: error instanceof Error ? error.message : error,
      errorStack: error instanceof Error ? error.stack : undefined,
      actionId: id,
      actionFound: !!action,
      actionStatus: action?.status,
      actionType: action?.type,
      hasAgent: !!agent,
      agentId: action?.agentId,
    })

    return res.status(500).json({
      success: false,
      error: "Failed to approve action",
    })
  }
})

app.post("/actions/reject/:id", async (req, res) => {
  try {
    const { id } = req.params
    const { rejectionReason } = req.body // Optional feedback text

    if (!id) {
      throw new Error("id_required")
    }

    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      throw new Error("not_found")
    }

    if (action.status === "flagged") {
      return res
        .status(409)
        .json({ success: false, error: "Flagged actions must be resolved before rejection" })
    }

    if (action.status !== "pending") {
      throw new Error("action_not_pending")
    }

    // Update action status to rejected
    await db
      .update(actionsTable)
      .set({
        status: "rejected",
        rejectionReason: rejectionReason,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))

    // Process negative feedback for the action memory
    const temporalService = agentManager.getTemporalLearningService()
    try {
      // Try to get memory ID from cache (stored during action queueing)
      const agent = agentManager.getAgent(action.agentId)
      if (agent) {
        const cacheKey = `action_memory_${id}`
        let memoryId = await agent.getCache<string>(cacheKey)

        if (!memoryId) {
          const actionData = action.data as Record<string, any> | null
          const selectedIndex =
            typeof actionData?.selectedIndex === "number" ? actionData.selectedIndex : 0

          memoryId =
            actionData?.memoryId ||
            actionData?.content?.memoryId ||
            actionData?.variations?.[selectedIndex]?.memoryId ||
            actionData?.variations?.[0]?.memoryId

          if (memoryId) {
            logger.warn(`Recovered memory ID for rejected action ${id} from payload`, {
              agentId: action.agentId,
            })

            // Rehydrate the cache to keep future lookups fast
            await agent.setCache(cacheKey, memoryId, new Date(Date.now() + 24 * 60 * 60 * 1000))
          }
        }

        if (memoryId) {
          const agentData = agent.getAgentData()

          // CRITICAL FIX: Update the memory to mark the action as rejected
          // This ensures rejected actions are not treated as successful examples
          const memoryAdapter = temporalService.getMemoryAdapter()
          await memoryAdapter.updateMemory(memoryId, action.agentId, {
            status: "rejected",
            feedback: {
              score: -1,
              reason: rejectionReason || "Action rejected without specific reason",
            },
          })

          await temporalService.processFeedback(memoryId, action.agentId, {
            type: rejectionReason ? "user_feedback" : "rejection",
            feedbackText: rejectionReason,
            userId: agentData.userId || "system",
          })
          logger.info(`Processed rejection feedback for action ${id}, memory ${memoryId}`, {
            characterId: agentData.characterId,
            feedbackType: rejectionReason ? "user_feedback" : "rejection",
            memoryUpdated: true,
          })
        } else {
          logger.warn(`No memory ID found for rejected action ${id}`)
        }
      }
    } catch (feedbackError) {
      logger.error(`Failed to process rejection feedback for action ${id}:`, feedbackError)
      // Don't fail the rejection if feedback processing fails
    }

    return res.status(200).json({
      success: true,
      message: "Action rejected",
      feedback: rejectionReason ? "Feedback processed" : "No feedback provided",
    })
  } catch (error) {
    logger.error("Failed to reject action:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to reject action",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/actions/flag/:id", async (req, res) => {
  const { id } = req.params
  const { userId, reason } = req.body as { userId?: string; reason?: string }

  if (!id) {
    return res.status(400).json({ success: false, error: "Action ID is required" })
  }

  if (!userId) {
    return res.status(400).json({ success: false, error: "userId is required to flag an action" })
  }

  const trimmedReason = typeof reason === "string" ? reason.trim().slice(0, 1500) : ""

  try {
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      return res.status(404).json({ success: false, error: "Action not found" })
    }

    if (action.status !== "pending") {
      return res.status(409).json({
        success: false,
        error: "Only pending actions can be flagged for review",
      })
    }

    await db
      .update(actionsTable)
      .set({
        status: "flagged",
        flagReason: trimmedReason || null,
        flaggedBy: userId,
        flaggedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))

    logger.info("Action flagged for review", {
      actionId: id,
      agentId: action.agentId,
      flaggedBy: userId,
      reason: trimmedReason,
    })

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("Failed to flag action for review", {
      actionId: id,
      userId,
      error: error instanceof Error ? error.message : String(error),
    })
    return res.status(500).json({ success: false, error: "Failed to flag action" })
  }
})

app.post("/actions/flag/:id/resolve", async (req, res) => {
  const { id } = req.params
  const { resolvedBy, resolutionReason } = req.body as {
    resolvedBy?: string
    resolutionReason?: string
  }

  if (!id) {
    return res.status(400).json({ success: false, error: "Action ID is required" })
  }

  if (!resolvedBy) {
    return res.status(400).json({ success: false, error: "resolvedBy is required" })
  }

  const trimmedResolutionReason =
    typeof resolutionReason === "string" ? resolutionReason.trim().slice(0, 1500) : undefined

  try {
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      return res.status(404).json({ success: false, error: "Action not found" })
    }

    if (action.status !== "flagged") {
      return res.status(409).json({
        success: false,
        error: "Only flagged actions can be resolved",
      })
    }

    await db
      .update(actionsTable)
      .set({
        status: "pending",
        flagReason: null,
        flaggedBy: null,
        flaggedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))

    logger.info("Flag resolved for action", {
      actionId: id,
      agentId: action.agentId,
      resolvedBy,
      resolutionReason: trimmedResolutionReason,
    })

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("Failed to resolve flagged action", {
      actionId: id,
      resolvedBy,
      error: error instanceof Error ? error.message : String(error),
    })
    return res.status(500).json({ success: false, error: "Failed to resolve flagged action" })
  }
})

// Regenerate action content with optional length override
app.post("/actions/regenerate/:id", async (req, res) => {
  try {
    const { id } = req.params
    const { lengthOverride } = req.body

    if (!id) {
      return res.status(400).json({ success: false, error: "Action ID is required" })
    }

    logger.info("Regenerating action content", {
      context: "index.regenerateAction",
      actionId: id,
      lengthOverride,
      timestamp: new Date().toISOString(),
    })
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      return res.status(404).json({ success: false, error: "Action not found" })
    }

    if (action.status !== "pending") {
      return res.status(400).json({
        success: false,
        error: `Cannot regenerate action with status: ${action.status}`,
      })
    }

    // Get agent runtime
    const agent = agentManager.getAgent(action.agentId)
    if (!agent) {
      logger.info(
        `Agent not running for regeneration ${id}, attempting to start agent ${action.agentId}`,
      )

      const startResult = await agentManager.startAgent(action.agentId)
      if (!startResult.success) {
        logger.error(
          `Failed to start agent ${action.agentId} for regeneration: ${startResult.error}`,
        )
        return res.status(500).json({
          success: false,
          error: "Failed to start agent for regeneration",
        })
      }
    }

    const runningAgent = agentManager.getAgent(action.agentId)
    if (!runningAgent) {
      return res.status(404).json({ success: false, error: "Agent not available for regeneration" })
    }

    // Convert word length to character length (1 word ≈ 5 characters)
    // Update character's length constraints temporarily for regeneration
    const originalCharacter = runningAgent.getAgentData().character
    const modifiedCharacter = { ...originalCharacter }

    if (lengthOverride) {
      const minChars = lengthOverride.min * 5
      const maxChars = lengthOverride.max * 5

      // Update constraints based on action type
      if (action.type === "reply") {
        modifiedCharacter.replyLengthConstraints = { min: minChars, max: maxChars }
      } else {
        modifiedCharacter.postLengthConstraints = { min: minChars, max: maxChars }
      }

      logger.info("Regenerating with length override", {
        context: "index.regenerateAction",
        actionId: id,
        actionType: action.type,
        override: { min: minChars, max: maxChars },
      })
    }

    // Get the action data
    const actionData = action.data as any
    const actionClient = actionData?.client
    const actionType = (action.data as any).type
    let newContent: string
    const updatedData: any = { ...action.data }

    try {
      // Note: We pass modifiedCharacter directly to generation methods (for replies/quotes)
      // or temporarily swap the in-memory character (for posts).
      // No database updates needed - everything happens in memory.
      //
      // Potential edge case: If two regeneration requests for the same agent happen
      // simultaneously, they could interfere. However, this is unlikely in practice
      // and the finally blocks ensure the character is always restored correctly.

      // Trigger regeneration based on action type
      if (actionType === "post") {
        // For posts, we temporarily swap the character in the agent's runtime.
        // This works because:
        // 1. getAgentData() returns a REFERENCE to the agent's data object (not a copy)
        // 2. The platform client stores this SAME reference (this.agentData = agentData)
        // 3. On generation, the platform client reads: const character = this.agentData.character
        // 4. So our modification here is visible to the platform client during generation!
        const agentData = runningAgent.getAgentData()
        const originalCharacterRef = agentData.character

        if (lengthOverride) {
          // Temporarily replace the character with the modified version
          // This mutates the shared agentData object that the platform client references
          agentData.character = modifiedCharacter
        }

        try {
          const result = await runningAgent.createPost(
            "", // empty context triggers AI generation
            [], // no images
            false, // no variations
            false, // no image analysis
            id, // pass actionId
            undefined, // no subreddit
          )

          // Extract post content based on platform
          if (typeof result === "string") {
            newContent = result
          } else if (result && typeof result === "object") {
            newContent = (result as any).post || (result as any).content || String(result)
          } else {
            throw new Error("Unexpected post generation result format")
          }

          updatedData.content = newContent
        } finally {
          // Always restore the original character, even if generation fails
          if (lengthOverride) {
            agentData.character = originalCharacterRef
          }
        }
      } else if (actionType === "reply" || actionType === "comment") {
        // For replies/comments, we need direct access to the interaction client
        // This is more complex and requires platform-specific logic
        const platformClient = runningAgent.getPlatformClient()

        if (actionClient === "twitter") {
          const twitterClient = platformClient as any
          const tweet = actionData.replyingTo || actionData.tweet
          if (!tweet) {
            throw new Error("Reply action missing tweet data")
          }

          // Access the interaction client from the platform client
          if (twitterClient.interactionClient) {
            const result = await twitterClient.interactionClient.generateReply(
              tweet,
              modifiedCharacter,
              [],
            )
            newContent = result.reply
            updatedData.content = newContent
            if (result.variations) {
              updatedData.variations = result.variations
            }
          } else {
            throw new Error("Twitter interaction client not available")
          }
        } else if (actionClient === "linkedin") {
          const linkedinClient = platformClient as any
          const post = actionData.post
          if (!post) {
            throw new Error("Comment action missing post data")
          }

          // Access the interaction client from the platform client
          if (linkedinClient.interactionClient) {
            const result = await linkedinClient.interactionClient.generateReply(
              post,
              modifiedCharacter,
              [],
              {
                topic: post.content?.substring(0, 100) || "",
                reasoning: "Regenerating comment",
                keywords: [],
              },
            )
            newContent = result.reply
            updatedData.content = newContent
            if (result.variations) {
              updatedData.variations = result.variations
            }
          } else {
            throw new Error("LinkedIn interaction client not available")
          }
        } else {
          throw new Error(`Unsupported client for reply regeneration: ${actionClient}`)
        }
      } else if (actionType === "quote") {
        // For quotes, similar to replies
        const platformClient = runningAgent.getPlatformClient()
        const twitterClient = platformClient as any
        const tweet = actionData.quotedTweet || actionData.tweet
        if (!tweet) {
          throw new Error("Quote action missing tweet data")
        }

        if (twitterClient.interactionClient) {
          const result = await twitterClient.interactionClient.generateQuote(
            tweet,
            modifiedCharacter,
            [],
          )
          newContent = result.quote
          updatedData.content = newContent
          if (result.variations) {
            updatedData.variations = result.variations
          }
        } else {
          throw new Error("Twitter interaction client not available for quote")
        }
      } else {
        throw new Error(`Unsupported action type for regeneration: ${actionType}`)
      }

      await db
        .update(actionsTable)
        .set({
          data: updatedData,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, id))

      // Fetch updated action to return
      const updatedAction = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, id),
      })

      logger.info("Action content regenerated successfully", {
        context: "index.regenerateAction",
        actionId: id,
        actionType,
        actionClient,
        lengthOverride,
        timestamp: new Date().toISOString(),
      })

      return res.status(200).json({
        success: true,
        action: updatedAction,
      })
    } catch (error) {
      logger.error("Failed to regenerate action content", {
        context: "index.regenerateAction",
        actionId: id,
        actionType,
        actionClient,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      })

      return res.status(500).json({
        success: false,
        error: `Failed to generate content: ${error instanceof Error ? error.message : "Unknown error"}`,
      })
    }
  } catch (error) {
    logger.error("Failed to regenerate action:", {
      context: "index.regenerateAction",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return res.status(500).json({
      success: false,
      error: "Failed to regenerate action",
    })
  }
})

// Start an agent
app.post("/agents/start/:id", async (req, res) => {
  const agentId = req.params.id
  logger.info(`Starting agent ${agentId}`)
  try {
    // Get the agent info to find the user
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      logger.error(`Agent not found: ${agentId}`)
      return res.status(404).json({
        success: false,
        error: "Agent not found",
      })
    }

    // For agency agents (type: "agency"), userId can be null
    // Skip user check for agency agents as they belong to the agency, not a specific user
    if (agent.type !== "agency" && agent.userId) {
      const user = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, agent.userId),
      })

      // Check concurrent agent limits for the user
      if (!user) {
        logger.error(`User not found: ${agent.userId}`)
        return res.status(404).json({
          success: false,
          error: "User not found",
        })
      }
    }

    const result = await agentManager.startAgent(agentId)

    if (result.success) {
      res.json({
        success: true,
        message: `Agent ${agentId} started successfully`,
      })
    } else {
      logger.error(`Failed to start agent ${agentId}:`, result.error)
      throw new Error("failed_to_start")
    }
  } catch (error) {
    logger.error(`Failed to start agent ${req.params.id}:`, error)
    try {
      if (agentId) {
        await db.insert(agentUserLogsTable).values({
          agentId: agentId,
          level: "error",
          data: {
            code: 501,
            message: "Failed to start agent",
            hasAction: false,
          },
        })
      }
    } catch (error) {
      logger.error("Failed to log agent start error:", error)
    }
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Stop an agent
app.post("/agents/stop/:id", async (req, res) => {
  const agentId = req.params.id
  try {
    if (!agentId) {
      throw new Error("agent_id_required")
    }
    logger.info(`Stopping agent ${agentId}`)

    const result = await agentManager.stopAgent(agentId)

    if (!result.success) {
      throw new Error(result.error)
    }
    res.json({
      success: true,
      message: `Agent ${agentId} stopped successfully`,
    })
  } catch (error) {
    logger.error(`Failed to stop agent ${agentId}:`, error)
    try {
      if (agentId) {
        await db.insert(agentUserLogsTable).values({
          agentId: agentId,
          level: "error",
          data: {
            code: 502,
            message: "Failed to stop agent",
            hasAction: false,
          },
        })
      }
    } catch (error) {
      logger.error("Failed to log agent stop error:", error)
    }
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Restart an agent
app.post("/agents/restart/:id", async (req, res) => {
  const agentId = req.params.id
  try {
    logger.info(`Restarting agent ${agentId}`)

    const result = await agentManager.restartAgent(agentId)

    if (result.success) {
      res.json({
        success: true,
        message: `Agent ${agentId} restarted successfully`,
      })
    } else {
      res.status(400).json({
        success: false,
        error: result.error,
        details: result.details,
      })
    }
  } catch (error) {
    logger.error(`Failed to restart agent ${req.params.id}:`, error)
    try {
      if (agentId) {
        await db.insert(agentUserLogsTable).values({
          agentId: agentId,
          level: "error",
          data: {
            code: 503,
            message: "Failed to restart agent",
            hasAction: false,
          },
        })
      }
    } catch (error) {
      logger.error("Failed to log agent restart error:", error)
    }
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

export type FeedbackProgressObject = {
  label: string
  name: string
  data: {
    progress: number
    label: string
    name: string
  }[]
}[]

// Creation feedback endpoint for processing user feedback on generated posts
app.post("/creation/post-feedback", async (req, res) => {
  const stepDataObject: FeedbackProgressObject = [
    {
      label: "Processing Feedback",
      name: "processingFeedback",
      data: [
        {
          label: "Analyzing user feedback",
          name: "analyzingFeedback",
          progress: 0.04,
        },
        {
          label: "Identifying improvement areas",
          name: "identifyingImprovements",
          progress: 0,
        },
      ],
    },
    {
      label: "Updating Persona",
      name: "updatingPersona",
      data: [
        {
          label: "Applying feedback to character",
          name: "applyingFeedback",
          progress: 0,
        },
        {
          label: "Validating changes",
          name: "validatingChanges",
          progress: 0,
        },
        {
          label: "Optimizing character consistency",
          name: "optimizingConsistency",
          progress: 0,
        },
      ],
    },
    {
      label: "Generating New Content",
      name: "generatingContent",
      data: [
        {
          label: "Creating new posts",
          name: "creatingPosts",
          progress: 0,
        },
        {
          label: "Finalizing content",
          name: "finalizingContent",
          progress: 0,
        },
      ],
    },
  ]
  try {
    const { feedbackData, client, characterId, agentId } = req.body as {
      feedbackData: FeedbackRow[]
      client: string
      characterId: string
      agentId: string
    }

    if (!feedbackData || !Array.isArray(feedbackData) || feedbackData.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: feedbackData (array of {rowId, approved, feedback})",
      })
    }

    // Get the current onboarding state
    const onboarding = await db.query.onboardingTable.findFirst({
      where: and(
        eq(onboardingTable.agentId, agentId),
        eq(onboardingTable.characterId, characterId),
      ),
    })

    if (!onboarding) {
      return res.status(404).json({
        success: false,
        error: "No onboarding found for this agent",
      })
    }

    // Check refinement count limit
    if (onboarding.refinementCount >= 2) {
      return res.status(400).json({
        success: false,
        error: "Maximum refinement limit (2) reached for this agent",
      })
    }

    // Get the current character file
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, characterId),
    })

    if (!character) {
      return res.status(404).json({
        success: false,
        error: "Character not found",
      })
    }

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "refining",
        generationStepData: { ...stepDataObject },
      })
      .where(eq(onboardingTable.id, onboarding.id))

    processOnboardingFeedback(feedbackData, client, character, stepDataObject, onboarding, agentId)
    return res.json({
      success: true,
      message: "Feedback processing completed",
    })
  } catch (error) {
    logger.error("Creation feedback endpoint error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// LinkedIn webhook endpoints with training integration
app.post("/linkedin/webhook/profile/:jobId", async (req, res) => {
  try {
    const jobId = req.params.jobId
    const body = req.body as ScrapedLinkedInProfile

    logger.info(`LinkedIn profile webhook received for job ${jobId}`)

    // IMMEDIATELY save webhook data to file for debugging
    fs.writeFileSync(
      `linkedin-webhook-profile-raw-${new Date().getTime()}.json`,
      JSON.stringify(req.body, null, 2),
    )

    // Get the creation client using the jobId (which is the onboardingId)
    const creationClient = agentManager.getCreationClient(jobId)

    if (!creationClient) {
      logger.error(`No CreationClient found for onboarding ${jobId}`)
      return res.status(404).json({
        success: false,
        message: "No active creation process found for this job",
      })
    }

    // Call the finishLinkedinProfileJob method with the webhook data
    await creationClient.finishLinkedinProfileJob(body)

    // save profile to db
    await db.insert(linkedinProfilesTable).values({
      profileId: body.id,
      profileName: body.name,
      profileUrl: body.url,
      data: body,
    })

    logger.info(`LinkedIn profile data processed for onboarding ${jobId}`)

    res.status(200).json({
      success: true,
      message: "LinkedIn profile webhook received and processed",
    })
  } catch (error) {
    logger.error("Error processing LinkedIn profile webhook:", error)

    // Save webhook data to file even on error for debugging
    try {
      fs.writeFileSync(
        `linkedin-webhook-profile-error-${new Date().getTime()}.json`,
        JSON.stringify(req.body, null, 2),
      )
    } catch (fileError) {
      logger.error("Failed to save error webhook data to file:", fileError)
    }

    res.status(500).json({
      success: false,
      message: "Error processing LinkedIn profile webhook",
      error: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Webhook route that will receive posts and interactions from a LinkedIn profile
app.post("/linkedin/webhook/timeline/:jobId", async (req, res) => {
  try {
    const jobId = req.params.jobId
    const body = req.body as ScrapedLinkedInTimeline

    // IMMEDIATELY save webhook data to file for debugging
    fs.writeFileSync(
      `linkedin-webhook-timeline-raw-${new Date().getTime()}.json`,
      JSON.stringify(req.body, null, 2),
    )

    // Get the creation client using the jobId (which is the onboardingId)
    const creationClient = agentManager.getCreationClient(jobId)

    if (!creationClient) {
      logger.error(`No CreationClient found for onboarding ${jobId}`)
      return res.status(404).json({
        success: false,
        message: "No active creation process found for this job",
      })
    }

    // Call the finishLinkedinTimelineJob method with the webhook data
    await creationClient.finishLinkedinTimelineJob(body)

    res.status(200).json({
      success: true,
      message: "LinkedIn timeline webhook received and processed",
    })
  } catch (error) {
    logger.error("Error processing LinkedIn timeline webhook:", error)
    res.status(500).json({
      success: false,
      message: "Error processing LinkedIn timeline webhook",
      error: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Tone analytics endpoints
app.get("/tone-analytics/:agentId", async (req, res) => {
  try {
    const { agentId } = req.params
    const { timeframe = "month" } = req.query

    const { AdaptiveToneLearner } = await import("./services/AdaptiveToneLearner")
    const learner = new AdaptiveToneLearner()

    const analysis = await learner.analyzeTonePerformance(agentId, timeframe as "week" | "month")

    if (!analysis) {
      return res.json({
        success: true,
        message: "Not enough data yet. Generate at least 10 posts with tone variants.",
        data: null,
      })
    }

    return res.json({ success: true, data: analysis })
  } catch (error) {
    logger.error("Failed to get tone analytics", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get tone analytics",
    })
  }
})

app.post("/tone-presets", async (req, res) => {
  try {
    const { agentId, name, toneDistribution, primaryTone, secondaryTone, platformOverrides } =
      req.body

    const { TonePresetManager } = await import("./services/TonePresetManager")
    const manager = new TonePresetManager()

    const presetId = await manager.createPreset({
      agentId,
      name,
      toneDistribution,
      primaryTone,
      secondaryTone,
      platformOverrides,
    })

    return res.json({ success: true, presetId })
  } catch (error) {
    logger.error("Failed to create tone preset", { error })
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to create tone preset",
    })
  }
})

app.get("/tone-presets/:agentId", async (req, res) => {
  try {
    const { agentId } = req.params

    const { TonePresetManager } = await import("./services/TonePresetManager")
    const manager = new TonePresetManager()

    const presets = await manager.getAllPresets(agentId)

    return res.json({ success: true, presets })
  } catch (error) {
    logger.error("Failed to get tone presets", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get tone presets",
    })
  }
})

app.post("/tone-presets/:presetId/activate", async (req, res) => {
  try {
    const { presetId } = req.params
    const { agentId } = req.body

    const { TonePresetManager } = await import("./services/TonePresetManager")
    const manager = new TonePresetManager()

    await manager.activatePreset(agentId, presetId)

    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to activate tone preset", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to activate tone preset",
    })
  }
})

app.post("/tone-presets/deactivate-all", async (req, res) => {
  try {
    const { agentId } = req.body

    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: "agentId is required",
      })
    }

    const { TonePresetManager } = await import("./services/TonePresetManager")
    const manager = new TonePresetManager()

    await manager.deactivateAllPresets(agentId)

    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to deactivate all tone presets", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to deactivate all tone presets",
    })
  }
})

app.delete("/tone-presets/:presetId", async (req, res) => {
  try {
    const { presetId } = req.params

    const { TonePresetManager } = await import("./services/TonePresetManager")
    const manager = new TonePresetManager()

    await manager.deletePreset(presetId)

    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to delete tone preset", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to delete tone preset",
    })
  }
})

app.get("/tone-analytics/:agentId", async (req, res) => {
  try {
    const { agentId } = req.params
    const { timeframe = "month" } = req.query

    const { AdaptiveToneLearner } = await import("./services/AdaptiveToneLearner")
    const learner = new AdaptiveToneLearner()

    const analysis = await learner.analyzeTonePerformance(agentId, timeframe as "week" | "month")

    return res.json({ success: true, analysis })
  } catch (error) {
    logger.error("Failed to get tone analytics", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to get tone analytics",
    })
  }
})

app.post("/tone-analytics/apply-recommendations", async (req, res) => {
  try {
    const { agentId, timeframe = "month" } = req.body

    const { AdaptiveToneLearner } = await import("./services/AdaptiveToneLearner")
    const learner = new AdaptiveToneLearner()

    await learner.applyRecommendedWeights(agentId, timeframe as "week" | "month")

    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to apply tone recommendations", { error })
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Failed to apply recommendations",
    })
  }
})

app.post("/tone-analytics/track-selection", async (req, res) => {
  try {
    const { actionId, toneLabel } = req.body

    const { ToneAnalyticsTracker } = await import("./services/ToneAnalyticsTracker")
    const tracker = new ToneAnalyticsTracker()

    await tracker.trackVariantSelection(actionId, toneLabel)

    return res.json({ success: true })
  } catch (error) {
    logger.error("Failed to track tone selection", { error })
    return res.status(500).json({
      success: false,
      error: "Failed to track tone selection",
    })
  }
})

// Start direct chat session
app.post("/direct/start/:agentId", async (req, res) => {
  const agentId = req.params.agentId
  const userId = req.get("X-USER-ID")
  const { isLead, leadId } = req.body

  // Comprehensive logging for debugging lead context
  logger.info(`[SigmaEngine] /direct/start/${agentId} called:`)
  logger.info(`  - agentId: ${agentId}`)
  logger.info(`  - userId: ${userId}`)
  logger.info(`  - req.body:`, req.body)
  logger.info(`  - isLead: ${isLead}`)
  logger.info(`  - leadId: ${leadId}`)
  logger.info(
    `  - request headers:`,
    Object.keys(req.headers).map(
      (k) => `${k}: ${k.includes("secret") ? "[REDACTED]" : req.headers[k]}`,
    ),
  )

  if (!userId) {
    logger.error(`[SigmaEngine] No X-USER-ID header provided`)
    return res.status(400).json({
      success: false,
      error: "User ID is required",
      message: "X-USER-ID header is required",
    })
  }

  try {
    // Check if direct client is already running for this agent
    if (directClients.has(agentId)) {
      const existingClient = directClients.get(agentId)
      const existingSession = existingClient?.getSession()

      logger.info(`[SigmaEngine] Existing DirectClient found for agent ${agentId}:`)
      logger.info(`  - isRunning: ${existingClient?.isClientRunning()}`)
      logger.info(`  - existing session leadId: ${existingSession?.leadId}`)
      logger.info(`  - new request leadId: ${leadId}`)
      logger.info(`  - same lead session: ${existingSession?.leadId === leadId}`)

      if (existingClient?.isClientRunning()) {
        // Check if it's the same lead session - if so, allow reconnection
        if (existingSession?.leadId === leadId && isLead) {
          logger.info(`[SigmaEngine] Same lead session detected - allowing reconnection`)
          return res.json({
            success: true,
            message: `Reconnected to existing digital twin session for agent ${agentId}`,
            data: {
              agentId,
              sessionId: existingSession?.sessionId,
              channelName: `${agentId}-realtime-chat`,
              isLeadChat: !!existingSession?.leadContext,
              leadUsername: existingSession?.leadContext?.twitterUsername || null,
            },
          })
        } else {
          // Different session - force cleanup and start new one
          logger.warn(`[SigmaEngine] Different session detected - forcing cleanup and restart`)
          try {
            await existingClient.stop()
            directClients.delete(agentId)
            await new Promise((resolve) => setTimeout(resolve, 500))
          } catch (error) {
            logger.error("Error stopping existing client:", error)
            directClients.delete(agentId) // Force removal even on error
          }
        }
      } else {
        // Clean up stale client
        logger.warn(`Cleaning up stale DirectClient for agent ${agentId}`)
        try {
          await existingClient?.stop()
        } catch (error) {
          logger.error("Error stopping stale client:", error)
        }
        directClients.delete(agentId)

        // Longer delay to allow cleanup to complete fully in production
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }

    // Get agent data
    const agentData = await getAgentById(agentId)
    if (!agentData) {
      return res.status(404).json({
        success: false,
        error: "Agent not found",
        message: "Agent not found in database",
      })
    }

    // Create SigmaRuntime for this agent
    const runtime = new (await import("./core/SigmaRuntime")).SigmaRuntime(agentData)

    // Create DirectClient
    const directClient = new DirectClient(agentData, runtime)

    // Fetch lead context if this is a lead chat
    let leadContext = null

    logger.info(`[SigmaEngine] Checking for lead context:`)
    logger.info(`  - isLead: ${isLead} (type: ${typeof isLead})`)
    logger.info(`  - leadId: ${leadId} (type: ${typeof leadId})`)
    logger.info(`  - condition isLead && leadId: ${isLead && leadId}`)

    if (isLead && leadId) {
      logger.info(`[SigmaEngine] Lead context detected, querying database for leadId: ${leadId}`)
      try {
        const lead = await db.query.leadsTable.findFirst({
          where: eq(leadsTable.id, leadId),
          with: {
            character: true,
          },
        })

        logger.info(`[SigmaEngine] Database query result:`)
        logger.info(`  - lead found: ${!!lead}`)
        if (lead) {
          logger.info(`  - lead.id: ${lead.id}`)
          logger.info(`  - lead.twitterUsername: ${lead.twitterUsername}`)
          logger.info(`  - lead.enrichmentData exists: ${!!lead.enrichmentData}`)
          logger.info(`  - lead.characterId: ${lead.characterId}`)
        }

        if (lead && lead.enrichmentData) {
          const enrichmentData = lead.enrichmentData as any
          leadContext = {
            twitterUsername: lead.twitterUsername,
            conversationStarters: enrichmentData.conversationStarters || [],
            keyInsights: enrichmentData.keyInsights || [],
            topTopics: enrichmentData.topTopics || [],
            profileData: lead.profileData,
          }
          logger.info(`[SigmaEngine] ✅ DIGITAL TWIN ACTIVATED for @${leadContext.twitterUsername}`)
          logger.info(`[SigmaEngine] Lead context created:`, {
            username: leadContext.twitterUsername,
            conversationStarters: leadContext.conversationStarters?.length || 0,
            keyInsights: leadContext.keyInsights?.length || 0,
            topTopics: leadContext.topTopics?.length || 0,
            hasProfileData: !!leadContext.profileData,
          })
        } else {
          logger.warn(`[SigmaEngine] Lead found but missing enrichmentData for ${leadId}`)
        }
      } catch (error) {
        logger.error(`[SigmaEngine] Failed to fetch lead context for ${leadId}:`, error)
      }
    } else {
      logger.info(`[SigmaEngine] No lead context - this is a regular agent chat`)
    }

    // Start the direct client
    logger.info(`[SigmaEngine] Calling DirectClient.start() with:`)
    logger.info(`  - userId: ${userId}`)
    logger.info(`  - leadId: ${leadId}`)
    logger.info(`  - leadContext: ${leadContext ? `@${leadContext.twitterUsername}` : "null"}`)

    await directClient.start(userId, leadId, leadContext)

    // Store in map
    directClients.set(agentId, directClient)

    const session = directClient.getSession()
    logger.info(`[SigmaEngine] DirectClient started successfully:`)
    logger.info(`  - sessionId: ${session?.sessionId}`)
    logger.info(`  - leadId in session: ${session?.leadId}`)
    logger.info(
      `  - leadContext in session: ${session?.leadContext ? `@${session.leadContext.twitterUsername}` : "null"}`,
    )

    logger.info(`Direct chat session started for agent ${agentId}`)

    res.json({
      success: true,
      message: `Direct chat session started for agent ${agentId}`,
      data: {
        agentId,
        sessionId: session?.sessionId,
        channelName: `${agentId}-realtime-chat`,
        isLeadChat: !!leadContext,
        leadUsername: leadContext?.twitterUsername || null,
      },
    })
  } catch (error) {
    logger.error(`Failed to start direct chat for agent ${agentId}:`, error)

    // Clean up if there was an error
    if (directClients.has(agentId)) {
      try {
        await directClients.get(agentId)?.stop()
        directClients.delete(agentId)
      } catch (cleanupError) {
        logger.error("Error during cleanup:", cleanupError)
      }
    }
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Stop direct chat session
app.post("/direct/stop/:agentId", async (req, res) => {
  const agentId = req.params.agentId
  const force = req.query.force === "true"

  try {
    const directClient = directClients.get(agentId)

    if (!directClient) {
      if (force) {
        logger.info(
          `[DirectChat] Force cleanup: No DirectClient found for agent ${agentId} - session already cleaned up`,
        )
        directClients.delete(agentId)
        return res.json({
          success: true,
          message: `Direct chat session already stopped for agent ${agentId}`,
        })
      }
      logger.info(`[DirectChat] Stop requested for agent ${agentId} but no active session found`)
      return res.json({
        success: true,
        message: "No active session to stop",
        data: { alreadyStopped: true },
      })
    }

    // Stop the direct client
    await directClient.stop()

    // Remove from map
    directClients.delete(agentId)

    logger.info(`Direct chat session stopped for agent ${agentId}`)

    res.json({
      success: true,
      message: `Direct chat session stopped for agent ${agentId}`,
    })
  } catch (error) {
    logger.error(`Failed to stop direct chat for agent ${agentId}:`, error)

    // Clean up even on error
    directClients.delete(agentId)

    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Get direct chat session status
app.get("/direct/status/:agentId", async (req, res) => {
  const agentId = req.params.agentId

  try {
    const directClient = directClients.get(agentId)

    if (!directClient) {
      return res.json({
        success: true,
        data: {
          agentId,
          isRunning: false,
          session: null,
        },
      })
    }

    const session = directClient.getSession()

    res.json({
      success: true,
      data: {
        agentId,
        isRunning: directClient.isClientRunning(),
        session: session
          ? {
              sessionId: session.sessionId,
              startedAt: session.startedAt,
              lastActivity: session.lastActivity,
              messageCount: session.messages.length,
            }
          : null,
      },
    })
  } catch (error) {
    logger.error(`Failed to get direct chat status for agent ${agentId}:`, error)

    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Extract leads from agent actions
app.get("/leads/extract/:agentId", async (req, res) => {
  try {
    const { agentId } = req.params

    const enrichmentService = new LeadEnrichmentService()
    const extractedLeads = await enrichmentService.extractLeadsFromActions(agentId)

    // Save extracted leads to database if they don't exist
    const savedLeads = []
    for (const lead of extractedLeads) {
      // Check if lead already exists
      const existingLead = await db.query.leadsTable.findFirst({
        where: and(eq(leadsTable.agentId, agentId), eq(leadsTable.twitterUsername, lead.username)),
      })

      if (!existingLead) {
        // Create new lead
        const [newLead] = await db
          .insert(leadsTable)
          .values({
            agentId,
            twitterUserId: lead.userId,
            twitterUsername: lead.username,
            source: lead.source,
            enrichmentStatus: "pending",
            profileData: lead.profileData,
            lastInteractionAt: lead.lastInteraction,
            lastInteractionType: lead.source,
          })
          .returning()

        savedLeads.push(newLead)
        logger.info(
          `[LEADS] Created new lead: @${lead.username} (${lead.source}) for agent ${agentId}`,
        )
      } else {
        savedLeads.push(existingLead)
      }
    }

    res.json({
      success: true,
      data: {
        leads: savedLeads,
        count: savedLeads.length,
        extracted: extractedLeads.length,
      },
    })
  } catch (error) {
    logger.error(`[API] Failed to extract leads for agent ${req.params.agentId}:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Batch lead enrichment
app.post("/leads/enrich-batch", async (req, res) => {
  try {
    const { usernames, agentId, source = "timeline" } = req.body

    if (!usernames || !Array.isArray(usernames) || !agentId) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: usernames (array) and agentId",
      })
    }

    logger.info(`[API] Starting batch enrichment for ${usernames.length} leads (agent: ${agentId})`)

    const enrichmentService = new LeadEnrichmentService()
    const results = []

    // Process leads sequentially to avoid overwhelming the system
    for (const username of usernames) {
      try {
        const result = await enrichmentService.enrichLead(username, agentId, source)
        results.push({
          username,
          success: result.success,
          leadId: result.leadId,
          characterId: result.characterId,
          error: result.error,
        })
      } catch (error) {
        results.push({
          username,
          success: false,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    const successCount = results.filter((r) => r.success).length
    const failureCount = results.length - successCount

    res.json({
      success: true,
      message: `Batch enrichment completed: ${successCount} successful, ${failureCount} failed`,
      data: {
        results,
        summary: {
          total: results.length,
          successful: successCount,
          failed: failureCount,
        },
      },
    })
  } catch (error) {
    logger.error("[API] Batch lead enrichment error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Single lead enrichment endpoint
app.post("/leads/enrich", async (req, res) => {
  try {
    const { twitterUsername, agentId, leadSource = "timeline" } = req.body

    if (!twitterUsername || !agentId) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: twitterUsername and agentId",
      })
    }

    logger.info(`[API] Starting enrichment for lead @${twitterUsername} (agent: ${agentId})`)

    const enrichmentService = new LeadEnrichmentService()
    const result = await enrichmentService.enrichLead(twitterUsername, agentId, leadSource)

    res.json({
      success: result.success,
      leadId: result.leadId,
      characterId: result.characterId,
      error: result.error,
      enrichmentData: result.enrichmentData,
    })
  } catch (error) {
    logger.error(`[API] Lead enrichment error for @${req.body.twitterUsername}:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Get lead status endpoint
app.get("/leads/status/:leadId", async (req, res) => {
  try {
    const { leadId } = req.params

    if (!leadId) {
      return res.status(400).json({
        success: false,
        error: "Lead ID is required",
      })
    }

    const enrichmentService = new LeadEnrichmentService()
    const status = await enrichmentService.getEnrichmentStatus(leadId)

    res.json({
      success: true,
      ...status,
    })
  } catch (error) {
    logger.error(`[API] Failed to get lead status for ${req.params.leadId}:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Digital Twin Sales Intelligence Endpoints

// Get sales profile for a lead
app.get("/leads/:leadId/sales-profile", async (req, res) => {
  try {
    const { leadId } = req.params
    if (!leadId) {
      return res.status(400).json({
        success: false,
        error: "Lead ID is required",
      })
    }

    // Get lead data to build context
    const lead = await db.query.leadsTable.findFirst({
      where: eq(leadsTable.id, leadId),
      with: {
        character: true,
        agent: true,
      },
    })

    if (!lead || !lead.characterId) {
      return res.status(404).json({
        success: false,
        error: "Lead not found or not enriched",
      })
    }

    const leadMemoryService = new LeadMemoryService()
    const salesProfile = await leadMemoryService.generateSalesProfile({
      leadId: lead.id,
      leadUsername: lead.twitterUsername,
      agentId: lead.agentId,
      characterId: lead.characterId,
    })

    res.json({
      success: true,
      leadId,
      username: lead.twitterUsername,
      salesProfile,
    })
  } catch (error) {
    logger.error(`[API] Failed to get sales profile for lead ${req.params.leadId}:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Search lead memories for specific intelligence
app.post("/leads/:leadId/search-memories", async (req, res) => {
  try {
    const { leadId } = req.params
    const { query, limit = 5 } = req.body

    if (!leadId || !query) {
      return res.status(400).json({
        success: false,
        error: "Lead ID and search query are required",
      })
    }

    // Get lead data to build context
    const lead = await db.query.leadsTable.findFirst({
      where: eq(leadsTable.id, leadId),
      with: {
        character: true,
        agent: true,
      },
    })

    if (!lead || !lead.characterId) {
      return res.status(404).json({
        success: false,
        error: "Lead not found or not enriched",
      })
    }

    const leadMemoryService = new LeadMemoryService()
    const memoryResults = await leadMemoryService.searchLeadMemories(
      {
        leadId: lead.id,
        leadUsername: lead.twitterUsername,
        agentId: lead.agentId,
        characterId: lead.characterId,
      },
      query,
      limit,
    )

    res.json({
      success: true,
      leadId,
      username: lead.twitterUsername,
      query,
      results: memoryResults,
    })
  } catch (error) {
    logger.error(`[API] Failed to search memories for lead ${req.params.leadId}:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Rewrite text endpoint
app.post("/rewrite-text", async (req, res) => {
  try {
    const { selectedText, fullText, context, customPrompt } = req.body

    // Input validation
    if (!selectedText || typeof selectedText !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid input",
        message: "selectedText is required and must be a string",
      })
    }

    if (!fullText || typeof fullText !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid input",
        message: "fullText is required and must be a string",
      })
    }

    // Length validation - count only visible characters (excluding spaces, tabs, line breaks)
    const MAX_TEXT_LENGTH = 3000
    const fullTextVisibleChars = countVisibleCharacters(fullText)
    const selectedTextVisibleChars = countVisibleCharacters(selectedText)

    if (fullTextVisibleChars > MAX_TEXT_LENGTH || selectedTextVisibleChars > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        success: false,
        error: "Text too long",
        message: `Text exceeds maximum length of ${MAX_TEXT_LENGTH} visible characters (spaces and line breaks are not counted)`,
      })
    }

    if (context && typeof context !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid input",
        message: "context must be a string",
      })
    }

    if (customPrompt && typeof customPrompt !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid input",
        message: "customPrompt must be a string",
      })
    }

    logger.info("Rewrite text request received", {
      selectedTextLength: selectedText.length,
      fullTextLength: fullText.length,
      hasContext: !!context,
      hasCustomPrompt: !!customPrompt,
    })

    // Create service instance and process rewrite
    const rewriteService = new RewriteService()
    const rewrittenText = await rewriteService.rewriteText(
      selectedText,
      fullText,
      context || "",
      customPrompt || "",
    )

    logger.info("Rewrite text request completed successfully", {
      originalLength: selectedText.length,
      rewrittenLength: rewrittenText.length,
    })

    res.json({
      success: true,
      rewrittenText,
    })
  } catch (error) {
    // Handle custom service errors with proper status codes
    if (error instanceof RewriteServiceError) {
      logger.error("Rewrite service error:", {
        errorType: error.errorType,
        statusCode: error.statusCode,
        message: error.message,
      })
      return res.status(error.statusCode).json({
        success: false,
        error: error.errorType,
        message: error.userMessage,
      })
    }

    // Handle unexpected errors
    logger.error("Unexpected error in rewrite-text endpoint:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: "An unexpected error occurred",
    })
  }
})

// Community routes
app.use("/community", communityRouter)

// OAuth validation routes
app.use("/oauth", oauthRouter)

// Reddit routes
app.use("/reddit", redditRouter)

// Reports routes - DISABLED
// app.use("/reports", reportsRouter)

// Brand Audit routes
app.post("/brand-audit/start", async (req, res) => {
  try {
    const { platform, profileUrl, email } = req.body

    if (!platform || !profileUrl) {
      return res.status(400).json({
        success: false,
        error: "Platform and profileUrl are required",
      })
    }

    if (platform !== "linkedin" && platform !== "twitter") {
      return res.status(400).json({
        success: false,
        error: "Platform must be either 'linkedin' or 'twitter'",
      })
    }

    const auditId = await brandAuditService.startAudit(platform, profileUrl, email)

    res.json({
      success: true,
      auditId,
    })
  } catch (error) {
    logger.error("Error starting brand audit:", error)
    res.status(500).json({
      success: false,
      error: "Failed to start brand audit",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.get("/brand-audit/status/:id", async (req, res) => {
  try {
    const { id } = req.params

    if (!id) {
      return res.status(400).json({
        success: false,
        error: "Audit ID is required",
      })
    }

    const audit = await brandAuditService.getAuditStatus(id)

    if (!audit) {
      return res.status(404).json({
        success: false,
        error: "Audit not found",
      })
    }

    const response: any = {
      id: audit.id,
      platform: audit.platform,
      profileUrl: audit.profileUrl,
      status: audit.status,
    }

    if (audit.status === "failed" && audit.error) {
      response.error = audit.error
    }

    if (audit.status === "completed" && audit.analysisResults) {
      response.analysisResults = audit.analysisResults
    }

    res.json(response)
  } catch (error) {
    logger.error("Error getting brand audit status:", error)
    res.status(500).json({
      success: false,
      error: "Failed to get audit status",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/brand-audit/track-cta/:id", async (req, res) => {
  try {
    const { id } = req.params

    if (!id) {
      return res.status(400).json({
        success: false,
        error: "Audit ID is required",
      })
    }

    await brandAuditService.trackCTAClick(id)

    res.json({
      success: true,
    })
  } catch (error) {
    logger.error("Error tracking CTA click:", error)
    res.status(500).json({
      success: false,
      error: "Failed to track CTA click",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Error handling middleware
app.use(
  (error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error("Unhandled error:", error)
    res.status(500).json({
      error: "Internal server error",
      message: process.env.NODE_ENV === "development" ? error.message : "Something went wrong",
    })
  },
)

// Graceful shutdown
process.on("SIGTERM", async () => {
  logger.info("SIGTERM received, shutting down gracefully")

  // Stop all direct clients
  for (const [agentId, directClient] of directClients) {
    try {
      await directClient.stop()
      logger.info(`Direct client stopped for agent ${agentId}`)
    } catch (error) {
      logger.error(`Error stopping direct client for agent ${agentId}:`, error)
    }
  }
  directClients.clear()

  await agentManager.shutdown()
  process.exit(0)
})

process.on("SIGINT", async () => {
  logger.info("SIGINT received, shutting down gracefully")

  // Stop all direct clients
  for (const [agentId, directClient] of directClients) {
    try {
      await directClient.stop()
      logger.info(`Direct client stopped for agent ${agentId}`)
    } catch (error) {
      logger.error(`Error stopping direct client for agent ${agentId}:`, error)
    }
  }
  directClients.clear()

  await agentManager.shutdown()
  process.exit(0)
})

app.listen(port, async () => {
  logger.info(`Sigma Engine server running on port ${port}`)

  // Initialize agent manager to restart any agents that were running when the process was shut down
  try {
    // Register PromptLayer observer if key provided
    if (process.env.PROMPTLAYER_API_KEY) {
      const resolveContext = async ({ userId, agentId }: { userId?: string; agentId?: string }) => {
        try {
          const user = userId
            ? await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) })
            : null
          const agent = agentId
            ? await db.query.agentsTable.findFirst({ where: eq(agentsTable.id, agentId) })
            : null

          // Backfill user from agent if missing
          let resolvedUser = user
          if (!resolvedUser && agent && (agent as any).userId) {
            resolvedUser = await db.query.usersTable.findFirst({
              where: eq(usersTable.id, (agent as any).userId),
            })
          }

          // If platform not on agent and only userId is provided, derive from the user's latest agent
          let platform = (agent as any)?.client as string | undefined
          let derivedAgent: any | null = null
          if (!platform && (resolvedUser as any)?.id && !agent) {
            derivedAgent = await db.query.agentsTable.findFirst({
              where: eq(agentsTable.userId, (resolvedUser as any).id),
            })
            platform = (derivedAgent as any)?.client
          }

          const agentObj = agent
            ? {
                id: (agent as any).id,
                createdAt: (agent as any).createdAt?.toISOString?.(),
                platform: platform,
              }
            : derivedAgent
              ? {
                  id: (derivedAgent as any).id,
                  createdAt: (derivedAgent as any).createdAt?.toISOString?.(),
                  platform: platform,
                }
              : undefined

          return {
            user: resolvedUser
              ? {
                  id: (resolvedUser as any).id,
                  name: (resolvedUser as any).name ?? undefined,
                  email: (resolvedUser as any).email ?? undefined,
                }
              : undefined,
            agent: agentObj as any,
          }
        } catch {
          return { user: undefined, agent: undefined }
        }
      }
      const plObserver = initPromptLayerController({
        apiKey: process.env.PROMPTLAYER_API_KEY!,
        resolveContext,
        defaultTags: [
          "surface:social",
          process.env.SIGMA_ENVIRONMENT || process.env.NODE_ENV || "dev",
        ],
      })
      setLLMObserver(plObserver as any)
      logger.info("PromptLayer observer registered")
    }
    await agentManager.initialHealthCheck()
    logger.info("Agent manager initialized")
  } catch (error) {
    logger.error("Failed to initialize agent manager:", error)
  }
})

export default app
