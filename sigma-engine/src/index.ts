import express from "express"
import cors from "cors"
import logger from "@squib/logger"
import { AgentManager } from "./core/AgentManager"
import {
  actionsTable,
  agentsTable,
  db,
  eq,
  agentUserLogsTable,
  onboardingTable,
  and,
  charactersTable,
  usersTable,
  userMetadataTable,
  linkedinProfilesTable,
} from "@squib/db"
import { DirectClient } from "./platforms/direct/client"
import getAgentById from "./utils/getAgentById"
import { config } from "dotenv"
import { validateTwitterCredentials } from "./platforms/twitter/auth-checker"
import fs from "fs"
import { ScrapedLinkedInTimeline, ScrapedLinkedInProfile } from "./platforms/linkedin/types"
import { CreationClient } from "./creation/client"
import processOnboardingFeedback, { FeedbackRow } from "./onboarding/process-feedback"
import { getAgentProxyConfig } from "./utils/getAgentProxy"
import reportsRouter from "./reports/reports-router"
import { BrandAuditService } from "./brand-audit/brand-audit-service"

/**
 * TODO:
 * Get linkedin profile and posts for selected users
 * use that data to make an initial character file (same idea as twitter)
 * use already scraped posts to do training loop (again same idea as twitter)
 */

config({ path: "../.env" })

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

// Initialize brand audit service
const brandAuditService = new BrandAuditService()

// Export for platform clients
export { agentManager }
const directClients: Map<string, DirectClient> = new Map()

// Export API keys for services
export const ANTHROPIC_KEY = process.env.SIGMA_ANTHROPIC_KEY || ""

app.post("/validate-credentials", async (req, res) => {
  try {
    const { client, username, password, email, userId, cookieData } = req.body

    if (client !== "twitter") {
      return res.status(400).json({
        success: false,
        error: "Invalid client",
      })
    }

    if (!username || !email) {
      return res.status(400).json({
        success: false,
        error: "Missing required credentials",
      })
    }

    // Allow validation with either password or cookies
    if (!password && !cookieData) {
      return res.status(400).json({
        success: false,
        error: "Either password or cookies are required",
      })
    }

    const metadata = await db.query.userMetadataTable.findFirst({
      where: eq(userMetadataTable.userId, userId),
    })

    if (!metadata) {
      return res.status(400).json({
        success: false,
        error: "User metadata not found",
      })
    }

    // Validate the credentials
    const result = await validateTwitterCredentials(
      {
        username,
        password,
        email,
        cookieData,
      },
      userId,
    )

    if (result.success) {
      logger.info(
        `Credentials validation successful for ${username}${result.requiresTwoFactor ? " (requires 2FA)" : ""}`,
      )
      return res.json({
        success: true,
        message: result.requiresTwoFactor
          ? "Credentials valid - 2FA required"
          : "Credentials validated successfully",
        requiresTwoFactor: result.requiresTwoFactor || false,
      })
    }

    if (result.error?.errors) {
      const codes = result.error.errors.map((err) => err.code)
      const messages = result.error.errors.map((err) => err.message)

      logger.warn(
        `Credentials validation failed for ${username} with error codes ${codes.join(", ")}`,
        result.error.errors,
      )

      // Handle specific Twitter error cases
      if (codes.includes(399)) {
        // Check message content to distinguish between different 399 errors
        const error399 = result.error.errors.find((err) => err.code === 399)
        if (error399?.message.includes("could not find your account")) {
          return res.status(400).json({
            success: false,
            code: "ACCOUNT_NOT_FOUND",
            message: "Account not found",
            details: error399.message,
          })
        } else if (error399?.message.includes("Wrong password")) {
          return res.status(400).json({
            success: false,
            code: "WRONG_PASSWORD",
            message: "Incorrect password",
            details: error399.message,
          })
        } else {
          return res.status(400).json({
            success: false,
            code: "AUTHENTICATION_FAILED",
            message: "Authentication failed",
            details: error399?.message || "Unknown authentication error",
          })
        }
      }

      // Handle cookie-specific error codes
      if (codes.includes(994)) {
        return res.status(400).json({
          success: false,
          code: "INVALID_COOKIES",
          message: "Invalid or expired cookies",
          details: "The provided cookies are invalid or have expired",
        })
      }

      if (codes.includes(993)) {
        return res.status(400).json({
          success: false,
          code: "COOKIE_VALIDATION_FAILED",
          message: "Failed to validate cookies",
          details: "An error occurred while validating the cookies",
        })
      }

      // Handle other error codes
      return res.status(400).json({
        success: false,
        code: "VALIDATION_FAILED",
        message: "Credential validation failed",
        errors: result.error.errors,
      })
    }

    logger.warn(`Credentials validation failed for ${username} with undefined error`)
    return res.status(400).json({
      success: false,
      code: "UNKNOWN_ERROR",
      message: "Credential validation failed with unknown error",
    })
  } catch (error) {
    logger.error("Error validating credentials:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error during validation",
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

  const creationClient = new CreationClient(onboarding)

  // Store the creation client in AgentManager
  agentManager.setCreationClient(onboardingId, creationClient)

  creationClient.start()

  res.json({ success: true, message: "Agent creation started" })
})

app.post("/create-post", async (req, res) => {
  try {
    const { agentId, context, imageIds } = req.body

    if (!agentId) {
      return res.status(400).json({ error: "Missing required fields" })
    }
    if (!context && !imageIds) {
      return res.status(400).json({ error: "At least one of context or imageIds is required" })
    }

    const agent = agentManager.getAgent(agentId)
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const post = await agent.createPost(context, imageIds)

    return res.status(200).json({ success: true, post })
  } catch (error) {
    logger.error("Failed to create post:", error)
    return res.status(500).json({
      success: false,
      error: "Failed to create post",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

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
  try {
    const { id } = req.params
    if (!id) {
      logger.error(`Action ID is required`)
      throw new Error("id_required")
    }
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })
    if (!action) {
      logger.error(`Action not found for id ${id}`)
      throw new Error("not_found")
    }
    const agent = agentManager.getAgent(action.agentId)
    if (!agent) {
      logger.error(`Agent not found for action ${id}, agentId: ${action.agentId}`)
      await db.insert(agentUserLogsTable).values({
        agentId: action.agentId,
        level: "error",
        data: {
          code: 409,
          message: "Failed to approve action",
          hasAction: true,
          data: {
            actionId: id,
          },
        },
      })
      throw new Error("agent_not_found")
    }

    // Execute the approved action
    await agent.approveAction(action)

    // Process positive feedback for the action memory
    const temporalService = agentManager.getTemporalLearningService()
    try {
      // Try to get memory ID from cache (stored during action queueing)
      const cacheKey = `action_memory_${id}`
      const memoryId = await agent.getCache<string>(cacheKey)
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
    logger.error("Failed to approve action:", error)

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
        const memoryId = await agent.getCache<string>(cacheKey)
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
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, agent.userId!),
    })

    // Check concurrent agent limits for the user
    if (!user) {
      logger.error(`User not found: ${agent.userId}`)
      return res.status(404).json({
        success: false,
        error: "User not found",
      })
    }

    // Get all running agents for this user
    const runningAgents = await db.query.agentsTable.findMany({
      where: and(eq(agentsTable.userId, user.id), eq(agentsTable.status, "running")),
    })

    // Check if user has reached their concurrent agent limit
    if (runningAgents.length >= user.concurrentAgentLimit) {
      logger.warn(
        `User ${user.id} has reached concurrent agent limit (${user.concurrentAgentLimit})`,
      )

      // Different messages based on plan
      let errorMessage = ""
      if (user.plan === "standard" || user.plan === "trial") {
        errorMessage =
          "You are able to run 1 concurrent agent at a time on your plan - upgrade to run more."
      } else if (user.plan === "pro") {
        errorMessage = `You've reached your limit of ${user.concurrentAgentLimit} concurrent agents. Purchase additional agent slots to run more agents simultaneously.`
      } else {
        errorMessage = "You've reached your concurrent agent limit."
      }

      await db.insert(agentUserLogsTable).values({
        agentId: agentId,
        level: "error",
        data: {
          code: 429,
          message: "Concurrent agent limit reached",
          hasAction: false,
          data: {
            currentRunning: runningAgents.length,
            limit: user.concurrentAgentLimit,
            plan: user.plan,
          },
        },
      })

      return res.status(429).json({
        success: false,
        error: "Concurrent agent limit reached",
        message: errorMessage,
        currentRunning: runningAgents.length,
        limit: user.concurrentAgentLimit,
      })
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

const stepDataObject = [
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

export type FeedbackProgressObject = typeof stepDataObject

// Creation feedback endpoint for processing user feedback on generated posts
app.post("/creation/post-feedback", async (req, res) => {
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
        generationStepData: stepDataObject,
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

// Start direct chat session
app.post("/direct/start/:agentId", async (req, res) => {
  const agentId = req.params.agentId
  const userId = req.get("X-USER-ID")

  if (!userId) {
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
      if (existingClient?.isClientRunning()) {
        return res.status(400).json({
          success: false,
          error: "Direct client already running",
          message: "A direct chat session is already active for this agent",
        })
      } else {
        // Clean up stale client
        logger.warn(`Cleaning up stale DirectClient for agent ${agentId}`)
        try {
          await existingClient?.stop()
        } catch (error) {
          logger.error("Error stopping stale client:", error)
        }
        directClients.delete(agentId)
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

    // Start the direct client
    await directClient.start(userId)

    // Store in map
    directClients.set(agentId, directClient)

    logger.info(`Direct chat session started for agent ${agentId}`)

    res.json({
      success: true,
      message: `Direct chat session started for agent ${agentId}`,
      data: {
        agentId,
        sessionId: directClient.getSession()?.sessionId,
        channelName: `${agentId}-realtime-chat`,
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
        logger.warn(
          `Force stopping: No DirectClient found for agent ${agentId}, cleaning up anyway`,
        )
        directClients.delete(agentId)
        return res.json({
          success: true,
          message: `Direct chat session force stopped for agent ${agentId}`,
        })
      }
      return res.status(404).json({
        success: false,
        error: "Direct client not found",
        message: "No direct chat session found for this agent",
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

export async function generateMBTI({
  userId,
  characterId,
  userName,
}: {
  userId: string
  characterId: string
  userName: string
}): Promise<any> {
  try {
    logger.info(`Generating MBTI for user ${userId} and character ${characterId}`)
    const expressApiUrl = process.env.EXPRESS_API_URL
    if (!expressApiUrl) {
      throw new Error("EXPRESS_API_URL is not set")
    }

    const response = await fetch(`${expressApiUrl}/character/generate-mbti`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": process.env.EXPRESS_SECRET!,
      },
      body: JSON.stringify({ userId, characterId, userName }),
    })
    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`Failed to generate MBTI: ${response.status} ${errorText}`)
      return
    }

    const result = await response.json()
    logger.info(`MBTI generated successfully for user ${userId}:`, {
      success: result.success,
      result: result.result,
    })
    return result
  } catch (error) {
    logger.error("Error generating MBTI:", error)
    return null
  }
}

// Reports routes
app.use("/reports", reportsRouter)

// Brand audit endpoints (public, no auth required)
app.post("/brand-audit/start", async (req, res) => {
  try {
    const { platform, profileUrl, email } = req.body

    if (!platform || !profileUrl) {
      return res.status(400).json({
        success: false,
        error: "Platform and profileUrl are required",
      })
    }

    if (!["linkedin", "twitter"].includes(platform)) {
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
    logger.error("Failed to start brand audit:", error)
    res.status(500).json({
      success: false,
      error: "Failed to start brand audit",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.get("/brand-audit/status/:auditId", async (req, res) => {
  try {
    const { auditId } = req.params

    const audit = await brandAuditService.getAuditStatus(auditId)

    if (!audit) {
      return res.status(404).json({
        success: false,
        error: "Audit not found",
      })
    }

    // Return the audit data directly to match frontend expectations
    res.json(audit)
  } catch (error) {
    logger.error("Failed to get brand audit status:", error)
    res.status(500).json({
      success: false,
      error: "Failed to get audit status",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/brand-audit/track-cta/:auditId", async (req, res) => {
  try {
    const { auditId } = req.params

    await brandAuditService.trackCTAClick(auditId)

    res.json({
      success: true,
    })
  } catch (error) {
    logger.error("Failed to track CTA click:", error)
    res.status(500).json({
      success: false,
      error: "Failed to track CTA click",
    })
  }
})


// Error handling middleware
app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error("Unhandled error:", error)
  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === "development" ? error.message : "Something went wrong",
  })
})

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
    await agentManager.initialHealthCheck()
    logger.info("Agent manager initialized")
  } catch (error) {
    logger.error("Failed to initialize agent manager:", error)
  }
})

export default app
