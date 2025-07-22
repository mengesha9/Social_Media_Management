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
  or,
  charactersTable,
  postFeedbackDisplayTable,
  inArray,
  ProgressData,
  InferSelectModel,
  desc,
  usersTable,
} from "@squib/db"
import { DirectClient } from "./platforms/direct/client"
import getAgentById from "./utils/getAgentById"
import { config } from "dotenv"
import { validateTwitterCredentials } from "./platforms/twitter/auth-checker"
import fs from "fs"
import { ScrapedLinkedInProfile, ScrapedLinkedInTimeline } from "./platforms/linkedin/types"
import { processLinkedInWebhookData } from "./platforms/twitter/train"
import { FullAgent } from "./types/agent"
import { CharacterFile, CreationClient } from "./creation/client"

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

// Export for platform clients
export { agentManager }
const directClients: Map<string, DirectClient> = new Map()

// Export API keys for services
export const ANTHROPIC_KEY = process.env.SIGMA_ANTHROPIC_KEY || ""

app.post("/validate-credentials", async (req, res) => {
  try {
    const { client, username, password, email } = req.body

    if (client !== "twitter") {
      return res.status(400).json({
        success: false,
        error: "Invalid client",
      })
    }

    if (!username || !password || !email) {
      return res.status(400).json({
        success: false,
        error: "Missing required credentials",
      })
    }

    logger.info(`Validating credentials for client: ${client}, username: ${username}`)

    // Validate the credentials
    const result = await validateTwitterCredentials({
      username,
      password,
      email,
    })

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
          characterId: agentData.characterId ?? undefined, // CRITICAL: Enable character evolution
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
            metadata: {
              executed: false,
              rejectedAt: new Date().toISOString(),
              actionId: id,
              status: "rejected",
              rejectionReason: rejectionReason || "Action rejected without specific reason",
            },
          })

          await temporalService.processFeedback(memoryId, action.agentId, {
            type: rejectionReason ? "user_feedback" : "rejection",
            feedbackText: rejectionReason,
            userId: agentData.userId || "system",
            characterId: agentData.characterId ?? undefined, // CRITICAL: Enable character evolution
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
<<<<<<< HEAD
      with: {
        user: true
      }
    })

    if (!agent || !agent.user) {
      logger.error(`Agent not found: ${agentId}`)
      return res.status(404).json({
        success: false,
        error: "Agent not found"
      })
    }

    // Check concurrent agent limits for the user
    const user = agent.user
    
    // Get all running agents for this user
    const runningAgents = await db.query.agentsTable.findMany({
      where: and(
        eq(agentsTable.userId, user.id),
        eq(agentsTable.status, "running")
      )
=======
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
>>>>>>> origin/preview-deployment
    })

    // Check if user has reached their concurrent agent limit
    if (runningAgents.length >= user.concurrentAgentLimit) {
<<<<<<< HEAD
      logger.warn(`User ${user.id} has reached concurrent agent limit (${user.concurrentAgentLimit})`)
      
      // Different messages based on plan
      let errorMessage = ""
      if (user.plan === "standard" || user.plan === "trial") {
        errorMessage = "You are able to run 1 concurrent agent at a time on your plan - upgrade to run more."
=======
      logger.warn(
        `User ${user.id} has reached concurrent agent limit (${user.concurrentAgentLimit})`,
      )

      // Different messages based on plan
      let errorMessage = ""
      if (user.plan === "standard" || user.plan === "trial") {
        errorMessage =
          "You are able to run 1 concurrent agent at a time on your plan - upgrade to run more."
>>>>>>> origin/preview-deployment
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
<<<<<<< HEAD
            plan: user.plan
          }
        }
=======
            plan: user.plan,
          },
        },
>>>>>>> origin/preview-deployment
      })

      return res.status(429).json({
        success: false,
        error: "Concurrent agent limit reached",
        message: errorMessage,
        currentRunning: runningAgents.length,
<<<<<<< HEAD
        limit: user.concurrentAgentLimit
=======
        limit: user.concurrentAgentLimit,
>>>>>>> origin/preview-deployment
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

// LinkedIn scraping endpoint
app.post("/scrape/linkedin/start", async (req, res) => {
  try {
    const { linkedinUrl, agentId } = req.body

    if (!linkedinUrl) {
      return res.status(400).json({
        success: false,
        error: "LinkedIn URL is required",
      })
    }

    logger.info(`Starting LinkedIn scraping for URL: ${linkedinUrl}, agentId: ${agentId}`)

    // Import LinkedIn scraping functions
    const { startGettingLinkedinProfile, startGettingLinkedinPosts } = await import(
      "./platforms/linkedin/utils"
    )

    // Start both profile and posts scraping
    const [profileResult, postsResult] = await Promise.allSettled([
      startGettingLinkedinProfile(linkedinUrl, agentId),
      startGettingLinkedinPosts([linkedinUrl], agentId),
    ])

    // Get userId for enhanced mapping
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    // Store enhanced agentId mapping for webhooks
    if (
      profileResult.status === "fulfilled" &&
      profileResult.value?.snapshotId &&
      agentId &&
      onboarding
    ) {
      linkedinSnapshotToAgent.set(profileResult.value.snapshotId, {
        agentId,
        profileUrl: linkedinUrl,
        userId: onboarding.userId,
        createdAt: new Date(),
      })
      logger.info(
        `✅ Stored enhanced agentId mapping for profile: ${profileResult.value.snapshotId} -> ${agentId}`,
      )
    }
    if (
      postsResult.status === "fulfilled" &&
      postsResult.value?.snapshotId &&
      agentId &&
      onboarding
    ) {
      linkedinSnapshotToAgent.set(postsResult.value.snapshotId, {
        agentId,
        profileUrl: linkedinUrl,
        userId: onboarding.userId,
        createdAt: new Date(),
      })
      logger.info(
        `✅ Stored enhanced agentId mapping for posts: ${postsResult.value.snapshotId} -> ${agentId}`,
      )
    }

    // Check results
    if (profileResult.status === "rejected" && postsResult.status === "rejected") {
      logger.error(`Failed to start both LinkedIn scraping jobs for ${linkedinUrl}:`, {
        profileError: profileResult.reason,
        postsError: postsResult.reason,
      })
      return res.status(500).json({
        success: false,
        error: "Failed to start LinkedIn scraping jobs",
        details: {
          profileError: profileResult.reason?.message || "Unknown error",
          postsError: postsResult.reason?.message || "Unknown error",
        },
      })
    }

    const response = {
      success: true,
      status: "brightdata_initiated",
      message:
        "BrightData LinkedIn scraping jobs initiated successfully. Data will be available via webhooks.",
      results: {
        profile:
          profileResult.status === "fulfilled"
            ? {
                success: true,
                snapshotId: profileResult.value?.snapshotId,
              }
            : {
                success: false,
                error: profileResult.reason?.message || "Unknown error",
              },
        posts:
          postsResult.status === "fulfilled"
            ? {
                success: true,
                snapshotId: postsResult.value?.snapshotId,
              }
            : {
                success: false,
                error: postsResult.reason?.message || "Unknown error",
              },
      },
      profileUrl: linkedinUrl,
      initiatedAt: new Date().toISOString(),
      scraper: "brightdata",
    }

    logger.info(`LinkedIn scraping initiated:`, response)

    res.json(response)
  } catch (error) {
    logger.error(`Failed to start LinkedIn scraping:`, error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Training endpoint for character refinement (platform-agnostic)
app.post("/train/loop", async (req, res) => {
  try {
    const { characterId, userId, agentId, platform = "twitter", linkedinProfileUrl } = req.body

    if (!characterId || !userId || !agentId) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: characterId, userId, agentId",
      })
    }

    // Support both new and legacy formats for backward compatibility
    let platformContent
    if (req.body.platformContent) {
      // New format
      platformContent = req.body.platformContent
    } else if (req.body.realTweets) {
      // Legacy Twitter format
      platformContent = {
        username: req.body.realTweets.username,
        displayName: req.body.realTweets.twitterName,
        bio: req.body.realTweets.bio,
        selectedContent: req.body.realTweets.selectedTweets,
        platform: "twitter",
      }
    } else if (req.body.realPosts) {
      // Legacy LinkedIn format
      platformContent = {
        username: req.body.realPosts.username,
        displayName: req.body.realPosts.linkedinName,
        bio: req.body.realPosts.bio,
        selectedContent: req.body.realPosts.selectedPosts,
        platform: "linkedin",
      }
    } else {
      return res.status(400).json({
        success: false,
        error: "Missing platform content: platformContent, realTweets, or realPosts",
      })
    }

    // Import training factory and create appropriate client
    const { createTrainingClient } = await import("./platforms/twitter/train")
    const trainingClient = createTrainingClient(platform as "twitter" | "linkedin")

    logger.info(`Starting ${platform} training loop for character ${characterId}`)

    const result = await trainingClient.runTrainingLoop({
      characterId,
      userId,
      agentId,
      platformContent,
      linkedinProfileUrl, // Pass LinkedIn profile URL for BrightData scraping
    })

    if (result.success) {
      res.json({
        success: true,
        message: `${platform} training completed successfully`,
        data: {
          iterations: result.iterations.length,
          finalAccuracy: result.iterations[result.iterations.length - 1]?.accuracy,
          memoriesCreated: result.memoriesCreated,
          characterId,
          platform,
        },
      })
    } else if (result.pending) {
      // LinkedIn scraping initiated, return pending status
      res.json({
        success: false,
        pending: true,
        requestId: result.requestId,
        message: `${platform} scraping initiated. Training will resume when data is available.`,
        data: {
          characterId,
          platform,
          requestId: result.requestId,
        },
      })
    } else {
      res.status(500).json({
        success: false,
        error: result.error || "Training failed",
        iterations: result.iterations.length,
        platform,
      })
    }
  } catch (error) {
    logger.error("Training loop endpoint error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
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

// LinkedIn webhook data storage for correlation with enhanced agent mapping
const linkedinWebhookData = new Map<
  string,
  {
    profile?: any
    timeline?: any
    profileUrl: string
    receivedAt: Date
    agentId?: string | null
    timeoutId?: NodeJS.Timeout
  }
>()

const linkedinSnapshotToProfileUrl = new Map<string, string>()

// Enhanced snapshot mapping with user context for precise agent identification
const linkedinSnapshotToAgent = new Map<
  string,
  {
    agentId: string
    profileUrl: string
    userId: string
    createdAt: Date
  }
>()

// Helper function to normalize LinkedIn URLs for consistent matching
function normalizeLinkedInUrl(url: string): string {
  if (!url) return url

  try {
    const urlObj = new URL(url)
    // Remove trailing slash, query parameters, and hash
    const normalizedPath = urlObj.pathname.replace(/\/$/, "")
    return `${urlObj.protocol}//${urlObj.hostname}${normalizedPath}`.toLowerCase()
  } catch (error) {
    // If URL parsing fails, just do basic normalization
    return url.replace(/\/$/, "").toLowerCase().split("?")[0].split("#")[0]
  }
}

// Helper function to find agentId by LinkedIn profile URL with database validation
async function findAgentIdForLinkedInProfile(profileUrl: string): Promise<string | null> {
  try {
    const normalizedUrl = normalizeLinkedInUrl(profileUrl)

    // Find all snapshot mappings for this profile URL
    const matchingMappings = Array.from(linkedinSnapshotToAgent.entries())
      .filter(([_, data]) => normalizeLinkedInUrl(data.profileUrl) === normalizedUrl)
      .sort((a, b) => b[1].createdAt.getTime() - a[1].createdAt.getTime()) // Most recent first

    // Validate against active onboarding records
    for (const [snapshotId, mapping] of matchingMappings) {
      const onboarding = await db.query.onboardingTable.findFirst({
        where: and(
          eq(onboardingTable.agentId, mapping.agentId),
          eq(onboardingTable.userId, mapping.userId),
          eq(onboardingTable.linkedinUrl, normalizedUrl),
          or(
            eq(onboardingTable.generationStatus, "pending"),
            eq(onboardingTable.generationStatus, "running"),
          ),
        ),
      })

      if (onboarding) {
        logger.info(`✅ Found valid agentId for LinkedIn profile: ${mapping.agentId}`)
        return mapping.agentId
      }
    }

    logger.warn(`❌ No valid agentId found for LinkedIn profile: ${profileUrl}`)
    return null
  } catch (error) {
    logger.error(`Failed to find agentId for LinkedIn profile ${profileUrl}:`, error)
    return null
  }
}

// Simple coordinator to handle LinkedIn data when both pieces arrive
function checkAndProcessCompleteLinkedInData(profileUrl: string): void {
  const data = linkedinWebhookData.get(profileUrl)

  if (!data || !data.agentId) {
    return
  }

  // Check if we have both profile and timeline data
  if (data.profile && data.timeline) {
    logger.info(`Both profile and timeline data available for ${profileUrl}, processing training`)

    // Clear timeout since we have complete data
    if (data.timeoutId) {
      clearTimeout(data.timeoutId)
    }

    // Process the complete data
    processLinkedInTrainingData(profileUrl, data.profile, data.timeline, data.agentId)
      .then(() => {
        // Clean up processed data
        linkedinWebhookData.delete(profileUrl)
      })
      .catch((error) => {
        logger.error(`Failed to process complete LinkedIn data for ${profileUrl}:`, error)
        linkedinWebhookData.delete(profileUrl)
      })
  } else {
    // Set timeout to process with partial data if needed (5 minutes)
    if (!data.timeoutId) {
      data.timeoutId = setTimeout(
        () => {
          const currentData = linkedinWebhookData.get(profileUrl)
          if (currentData && currentData.agentId) {
            logger.warn(`Timeout reached for ${profileUrl}, processing with available data`)

            // Process with whatever data we have
            if (currentData.profile || currentData.timeline) {
              resumeLinkedInCharacterGeneration(
                currentData.profile || null,
                currentData.timeline || null,
                profileUrl,
                currentData.agentId,
              ).catch((error) => {
                logger.error(`Failed to process partial LinkedIn data for ${profileUrl}:`, error)
              })
            }

            // Clean up
            linkedinWebhookData.delete(profileUrl)
          }
        },
        5 * 60 * 1000,
      ) // 5 minutes
    }
  }
}

// Helper function to extract LinkedIn profile URL from webhook data
function extractLinkedInProfileUrl(data: any, req: any): string | null {
  try {
    // First, try to get profile URL from BrightData webhook headers (snapshot ID)
    const snapshotId =
      req.headers["x-brightdata-snapshot-id"] || req.headers["brightdata-snapshot-id"]
    if (snapshotId && linkedinSnapshotToProfileUrl.has(snapshotId)) {
      const profileUrl = linkedinSnapshotToProfileUrl.get(snapshotId)
      if (profileUrl) {
        logger.info(" Extracted LinkedIn profile URL from snapshot ID mapping:", profileUrl)
        return profileUrl
      }
    }

    // BrightData sends data as an array, so check if data is an array first
    if (Array.isArray(data)) {
      // Check for discovery_input.url in any of the posts (most reliable for timeline data)
      for (const item of data) {
        if (item && typeof item === "object" && item.discovery_input?.url) {
          const discoveryUrl = item.discovery_input.url
          if (typeof discoveryUrl === "string" && discoveryUrl.includes("linkedin.com/in/")) {
            const normalizedUrl = discoveryUrl.replace(/\/$/, "")
            logger.info("✅ Extracted LinkedIn profile URL from discovery_input:", normalizedUrl)
            return normalizedUrl
          }
        }
      }

      // For profile data, look for input_url or url fields that are profile URLs
      for (const item of data) {
        if (item && typeof item === "object") {
          const possibleUrls = [
            item?.input_url, // Profile API: "input_url" field
            item?.url, // Profile API: "url" field
            item?.profile_url, // Alternative field name
            item?.linkedin_url, // Alternative field name
            item?.input?.url, // Nested input object
          ]

          for (const url of possibleUrls) {
            if (url && typeof url === "string" && url.includes("linkedin.com/in/")) {
              const normalizedUrl = url.replace(/\/$/, "")
              return normalizedUrl
            }
          }
        }
      }

      // For posts data, we need to infer the profile URL from user_id or use_url
      const firstPost = data[0]
      if (firstPost) {
        // Try to extract from use_url first (more reliable)
        if (
          firstPost.use_url &&
          typeof firstPost.use_url === "string" &&
          firstPost.use_url.includes("linkedin.com/in/")
        ) {
          const normalizedUrl = firstPost.use_url.replace(/\/$/, "")
          logger.info("✅ Extracted LinkedIn profile URL from use_url:", normalizedUrl)
          return normalizedUrl
        }

        // Fallback: infer from user_id
        if (firstPost.user_id) {
          const inferredProfileUrl = `https://www.linkedin.com/in/${firstPost.user_id}`
          logger.info("⚠️ Inferred LinkedIn profile URL from user_id:", inferredProfileUrl)
          return inferredProfileUrl
        }
      }
    }

    // Try direct object properties (legacy format support)
    const possibleUrls = [
      data?.discovery_input?.url, // Most reliable for timeline data
      data?.input_url,
      data?.url,
      data?.profile_url,
      data?.linkedin_url,
      data?.input?.url,
    ]

    for (const url of possibleUrls) {
      if (url && typeof url === "string" && url.includes("linkedin.com/in/")) {
        const normalizedUrl = url.replace(/\/$/, "")
        logger.info("✅ Extracted LinkedIn profile URL from direct property:", normalizedUrl)
        return normalizedUrl
      }
    }

    // Enhanced logging for debugging
    const debugInfo = {
      dataKeys: Object.keys(data || {}),
      isArray: Array.isArray(data),
      arrayLength: Array.isArray(data) ? data.length : 0,
      sampleData:
        Array.isArray(data) && data.length > 0
          ? {
              user_id: data[0]?.user_id,
              use_url: data[0]?.use_url,
              url: data[0]?.url,
              discovery_input_url: data[0]?.discovery_input?.url,
              availableFields: Object.keys(data[0] || {}),
            }
          : null,
      snapshotId,
      hasSnapshotMapping: snapshotId ? linkedinSnapshotToProfileUrl.has(snapshotId) : false,
    }

    logger.warn(" No LinkedIn profile URL found in webhook data:", debugInfo)
    return null
  } catch (error) {
    logger.error(" Failed to extract LinkedIn profile URL from webhook data:", {
      error: error instanceof Error ? error.message : String(error),
      dataKeys: data ? Object.keys(data) : [],
      dataType: typeof data,
      isArray: Array.isArray(data),
    })
    return null
  }
}

// Helper function to clean up old webhook data (prevent memory leaks)
function cleanupOldWebhookData() {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
  let cleanedCount = 0

  for (const [key, data] of linkedinWebhookData.entries()) {
    if (data.receivedAt < oneHourAgo) {
      // Clear any pending timeouts
      if (data.timeoutId) {
        clearTimeout(data.timeoutId)
      }
      linkedinWebhookData.delete(key)
      cleanedCount++
    }
  }

  if (cleanedCount > 0) {
    logger.info(`Cleaned up ${cleanedCount} old LinkedIn webhook data entries`)
  }
}

// Resume character generation when LinkedIn data becomes available
async function resumeLinkedInCharacterGeneration(
  profileData: any,
  timelineData: any,
  profileUrl: string,
  agentId: string,
): Promise<void> {
  try {
    logger.info("resuming linkedin character generation: resumeLinkedInCharacterGeneration called")
    logger.info("profile data", profileData)
    logger.info("timeline data", timelineData)
    logger.info("profile url", profileUrl)
    logger.info("agent id", agentId)

    // Validate that this agentId has pending onboarding for this LinkedIn URL
    const normalizedProfileUrl = normalizeLinkedInUrl(profileUrl)
    const pendingOnboarding = await db.query.onboardingTable.findFirst({
      where: and(
        eq(onboardingTable.agentId, agentId),
        eq(onboardingTable.linkedinUrl, normalizedProfileUrl),
        or(
          eq(onboardingTable.generationStatus, "pending"),
          eq(onboardingTable.generationStatus, "running"),
        ),
      ),
    })

    if (!pendingOnboarding) {
      logger.warn(
        `❌ No valid pending character generation found for LinkedIn profile: ${profileUrl}`,
        {
          agentId,
          normalizedProfileUrl,
        },
      )
      return
    }

    logger.info(`✅ Found pending character generation, resuming for agentId: ${agentId}`)

    // Extract posts from timeline data and filter by user_id
    let posts: string[] = []

    // Extract the expected user_id from the LinkedIn profile URL
    const urlParts = profileUrl.replace(/\/$/, "").split("/")
    const expectedUserId = urlParts[urlParts.length - 1]

    // Handle direct array format (BrightData sends ScrapedLinkedInTimeline as LinkedInPost[])
    if (Array.isArray(timelineData)) {
      const originalPostCount = timelineData.length

      // Filter posts to only include those from the target user
      const filteredTimelineData = timelineData.filter((post: any) => {
        return post && post.user_id === expectedUserId
      })

      posts = filteredTimelineData
        .map((post: any) => post?.post_text)
        .filter((text: string) => text && text.trim().length > 0)

      logger.info(
        `Filtered LinkedIn timeline data: ${originalPostCount} -> ${filteredTimelineData.length} posts for user_id: ${expectedUserId}`,
      )
    }
    // Fallback: check for nested data structures (legacy/alternative formats)
    else if (timelineData?.data && Array.isArray(timelineData.data)) {
      const originalPostCount = timelineData.data.length

      // Filter posts to only include those from the target user
      const filteredTimelineData = timelineData.data.filter((post: any) => {
        return post && post.user_id === expectedUserId
      })

      posts = filteredTimelineData
        .map((post: any) => post?.post_text || post?.text || post?.content)
        .filter((text: string) => text && text.trim().length > 0)

      logger.info(
        `Filtered LinkedIn timeline data: ${originalPostCount} -> ${filteredTimelineData.length} posts for user_id: ${expectedUserId}`,
      )
    } else if (timelineData?.posts && Array.isArray(timelineData.posts)) {
      const originalPostCount = timelineData.posts.length

      // Filter posts to only include those from the target user
      const filteredTimelineData = timelineData.posts.filter((post: any) => {
        return post && post.user_id === expectedUserId
      })

      posts = filteredTimelineData
        .map((post: any) => post?.text || post?.content || post?.post_text)
        .filter((text: string) => text && text.trim().length > 0)

      logger.info(
        `Filtered LinkedIn timeline data: ${originalPostCount} -> ${filteredTimelineData.length} posts for user_id: ${expectedUserId}`,
      )
    }

    if (posts.length === 0) {
      logger.warn(`No posts found in LinkedIn timeline data for profile: ${profileUrl}`, {
        timelineDataType: Array.isArray(timelineData) ? "direct_array" : typeof timelineData,
        timelineDataLength: Array.isArray(timelineData) ? timelineData.length : "not_array",
        samplePostKeys:
          Array.isArray(timelineData) && timelineData[0]
            ? Object.keys(timelineData[0])
            : "no_sample",
      })
      // Continue with empty posts array for character generation
    } else {
      logger.info(
        `Extracted ${posts.length} posts from LinkedIn timeline, resuming character generation`,
      )
    }

    // Use profile data as-is (no filtering needed for profile data)
    const filteredProfileData = profileData?.data || profileData

    // Make API call to resume character generation with LinkedIn data
    const expressApiUrl = process.env.EXPRESS_API_URL || "http://localhost:8081"
    const expressApiSecret = process.env.EXPRESS_API_SECRET || process.env.EXPRESS_SECRET

    const userId = await db.query.onboardingTable
      .findFirst({
        where: eq(onboardingTable.agentId, agentId),
      })
      .then((record) => record?.userId)

    const response = await fetch(`${expressApiUrl}/character/resume-linkedin-generation`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressApiSecret || "",
      },
      body: JSON.stringify({
        userId,
        linkedinUrl: profileUrl,
        linkedinPosts: posts,
        profileData: filteredProfileData,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`Failed to resume character generation: ${response.status} ${errorText}`)
      return
    }

    const result = await response.json()
    logger.info(`Character generation resumed successfully:`, {
      success: result.success,
      postsCount: posts.length,
    })
  } catch (error) {
    logger.error(`Failed to resume LinkedIn character generation for ${profileUrl}:`, {
      error: error instanceof Error ? error.message : String(error),
      profileUrl,
    })
  }
}

// Helper function to process LinkedIn training when both profile and timeline data are available
async function processLinkedInTrainingData(
  profileUrl: string,
  profileData: any,
  timelineData: any,
  agentId: string,
) {
  try {
    logger.info(`Processing LinkedIn training data for profile: ${profileUrl}`)

    // Validate data
    if (!profileData || !timelineData) {
      logger.error("Missing profile or timeline data for LinkedIn training:", {
        profileUrl,
        hasProfile: !!profileData,
        hasTimeline: !!timelineData,
      })
      return false
    }

    // Process the training
    await processLinkedInWebhookData(profileData, timelineData, profileUrl)

    // Also check if there's any pending character generation waiting for this LinkedIn data
    await resumeLinkedInCharacterGeneration(profileData, timelineData, profileUrl, agentId)

    logger.info(`LinkedIn training processing completed for profile: ${profileUrl}`)
    return true
  } catch (error) {
    logger.error(`Failed to process LinkedIn training data for ${profileUrl}:`, {
      error: error instanceof Error ? error.message : String(error),
      profileUrl,
    })
    return false
  }
}

// Run cleanup every 30 minutes
setInterval(cleanupOldWebhookData, 30 * 60 * 1000)

// Onboarding post generation endpoints
app.post("/onboarding/generate-posts", async (req, res) => {
  try {
    const { characterFile, n, typicalPostLength, agentId } = req.body

    if (!characterFile || !n) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: characterFile, n",
      })
    }

    // Get agent data if agentId is provided
    let agentData = null
    if (agentId) {
      const fullAgentData = await getAgentById(agentId)
      if (!fullAgentData) {
        return res.status(404).json({
          success: false,
          error: `Agent not found: ${agentId}`,
        })
      }
      agentData = {
        name: fullAgentData.name,
        client: fullAgentData.client,
      }
    } else {
      logger.error("No agentId provided for onboarding post generation")
    }

    const { OnboardingPostGenerationService } = await import(
      "./onboarding/OnboardingPostGenerationService"
    )
    const postGenerationService = new OnboardingPostGenerationService()

    logger.info(`Generating ${n} posts for onboarding`)

    const result = await postGenerationService.generatePosts(
      characterFile,
      agentData as FullAgent,
      n,
      typicalPostLength,
      agentId,
    )

    res.json({
      success: true,
      posts: result,
    })
  } catch (error) {
    logger.error("Onboarding post generation endpoint error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/onboarding/generate-replies", async (req, res) => {
  try {
    const { characterFile, n, typicalReplyLength, agentId } = req.body

    if (!characterFile || !n) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: characterFile, n",
      })
    }

    const { OnboardingReplyGenerationService } = await import(
      "./onboarding/OnboardingReplyGenerationService"
    )
    const replyGenerationService = new OnboardingReplyGenerationService()

    logger.info(`Generating ${n} replies for onboarding`)

    const result = await replyGenerationService.generateReplies(
      characterFile,
      n,
      typicalReplyLength,
      agentId,
    )

    res.json({
      success: true,
      replies: result,
    })
  } catch (error) {
    logger.error("Onboarding reply generation endpoint error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

const processFeedback = async (
  feedbackData: any[],
  posts: InferSelectModel<typeof postFeedbackDisplayTable>[],
  onboarding: InferSelectModel<typeof onboardingTable>,
  currentCharacterFile: CharacterFile,
  agentId: string,
  characterId: string,
  userId: string,
) => {
  // Import services
  const { CharacterFeedbackService } = await import("./creation/CharacterFeedbackService")
  const { CharacterEvolutionEngine } = await import("./creation/CharacterEvolutionEngine")
  const { FeedbackValidationService } = await import("./creation/FeedbackValidationService")
  const { CreationPostGenerationService } = await import("./creation/CreationPostGenerationService")

  // Create a map of feedback by row ID
  const feedbackMap = new Map(feedbackData.map((item) => [item.rowId, item]))

  // Process feedback through the memory system
  const temporalService = agentManager.getTemporalLearningService()
  for (const post of posts) {
    const feedback = feedbackMap.get(post.id)
    if (!feedback) continue

    // Store feedback in memory system
    if (post.id) {
      try {
        // Create a memory for this post if it doesn't exist
        const memoryId = await temporalService.getMemoryAdapter().createMemory({
          agentId,
          type: "interaction",
          content: {
            text: post.post,
          },
          metadata: {
            postId: post.id,
            topic: post.topic,
            adjective: post.selectedAdjective,
            thought: post.thought,
            platform: onboarding.platform,
          },
          importance: 1.0,
        })

        // Process the feedback
        await temporalService.processFeedback(memoryId, agentId, {
          type: feedback.approved ? "approval" : "user_feedback",
          feedbackText:
            feedback.feedback ||
            (feedback.approved ? "Post approved by user" : "Post needs improvement"),
          userId,
          characterId,
        })
      } catch (error) {
        logger.error(`Failed to process feedback for post ${post.id}:`, error)
      }
    }
  }

  // Analyze feedback and generate improvement instructions
  const feedbackService = new CharacterFeedbackService()
  const feedbackAnalysis = await feedbackService.analyzeFeedback(
    feedbackData,
    currentCharacterFile,
    agentId,
  )

  logger.info(
    `Feedback analysis completed with ${feedbackAnalysis.instructions.length} improvement instructions`,
  )

  // Apply the improvements to the character file
  const evolutionEngine = new CharacterEvolutionEngine()
  const evolutionResult = await evolutionEngine.evolveCharacter(
    currentCharacterFile,
    feedbackAnalysis,
    characterId,
    agentId,
    userId,
  )

  if (!evolutionResult.success) {
    logger.error("Character evolution failed:", evolutionResult.errors)
    return false
  }

  logger.info(`Character evolved with ${evolutionResult.appliedChanges.length} changes`)

  // Validate the evolved character against previous feedback
  const validationService = new FeedbackValidationService()
  const validationResult = await validationService.validateAgainstPreviousFeedback(
    evolutionResult.evolvedCharacter,
    agentId,
    onboarding.platform,
  )

  // If validation fails, apply corrections
  let finalCharacterFile = evolutionResult.evolvedCharacter
  if (!validationResult.isValid || validationResult.overallScore < 0.7) {
    logger.warn(`Validation score too low (${validationResult.overallScore}), applying corrections`)
    finalCharacterFile = await validationService.applyCorrections(
      evolutionResult.evolvedCharacter,
      validationResult.violations,
    )

    // Store validation results in memory
    await validationService.storeValidationResults(agentId, validationResult, characterId, userId)
  }

  // Generate new posts with the improved character
  const postGenerationService = new CreationPostGenerationService()
  const postCount = onboarding.platform === "twitter" ? 12 : 3

  // Create progress callback for post generation
  const postProgressCallback = async (progress: number) => {
    try {
      // Calculate overall progress for content generation section
      const postsProgress = progress * 0.7 // Posts are 70% of content generation
      const repliesProgress = onboarding.platform === "twitter" ? 0 : progress // No replies for LinkedIn

      // Update progress in database
      const currentOnboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.id, onboarding.id),
      })

      if (!currentOnboarding) return

      const progressData = currentOnboarding.generationStepData as ProgressData
      const updatedProgress = progressData.map((section) => {
        if (section.name === "generatingContent") {
          return {
            ...section,
            data: section.data.map((item) => {
              if (item.name === "creatingPosts") {
                return { ...item, progress: postsProgress }
              }
              if (item.name === "creatingReplies" && onboarding.platform === "twitter") {
                return { ...item, progress: repliesProgress }
              }
              if (item.name === "finalizingContent") {
                return { ...item, progress: progress > 0.9 ? 0.5 : 0 }
              }
              return item
            }),
          }
        }
        return section
      })

      await db
        .update(onboardingTable)
        .set({
          generationStepData: updatedProgress,
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, onboarding.id))
    } catch (error) {
      logger.error("Failed to update post generation progress:", error)
    }
  }

  logger.info(
    `Generating ${postCount} new posts for ${onboarding.platform} with new character`,
    finalCharacterFile,
  )

  // since idek we make new character files
  const newCharacter = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.agentId, agentId),
    orderBy: [desc(charactersTable.createdAt)],
  })
  if (!newCharacter) {
    logger.error("No character found for agent", agentId)
    return
  }

  await db
    .update(agentsTable)
    .set({
      characterId: newCharacter.id,
    })
    .where(eq(agentsTable.id, agentId))

  await db
    .update(onboardingTable)
    .set({
      characterId: newCharacter.id,
    })
    .where(eq(onboardingTable.id, onboarding.id))

  const newPosts = await postGenerationService.generatePosts(
    newCharacter,
    agentId,
    postCount,
    onboarding.platform,
    postProgressCallback,
  )

  // Clear old posts from display table
  await db.delete(postFeedbackDisplayTable).where(eq(postFeedbackDisplayTable.agentId, agentId))

  // Save new posts to display table
  await db.insert(postFeedbackDisplayTable).values(
    newPosts.map((post) => ({
      ...post,
      userId: userId,
      agentId: agentId,
      characterId: characterId,
      type: "post" as const,
    })),
  )

  // Update final progress - mark all content generation as complete
  const finalOnboarding = await db.query.onboardingTable.findFirst({
    where: eq(onboardingTable.id, onboarding.id),
  })

  if (finalOnboarding && Array.isArray(finalOnboarding?.generationStepData)) {
    const finalProgressData = (finalOnboarding.generationStepData as ProgressData).map(
      (section) => {
        if (section.name === "generatingContent") {
          return {
            ...section,
            data: section.data.map((item) => {
              return { ...item, progress: 1 }
            }),
          }
        }
        return section
      },
    )

    // Update refinement count and mark generation as completed
    await db
      .update(onboardingTable)
      .set({
        refinementCount: onboarding.refinementCount + 1,
        generationStepData: finalProgressData,
        generationStatus: "completed",
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.id, onboarding.id))
  } else {
    // Fallback update if we can't get the onboarding record
    await db
      .update(onboardingTable)
      .set({
        refinementCount: onboarding.refinementCount + 1,
        generationStatus: "completed",
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.id, onboarding.id))
  }

  logger.info(`Successfully processed feedback and generated ${newPosts.length} new posts`)
}

// Creation feedback endpoint for processing user feedback on generated posts
app.post("/creation/post-feedback", async (req, res) => {
  try {
    const { feedbackData } = req.body

    if (!feedbackData || !Array.isArray(feedbackData) || feedbackData.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: feedbackData (array of {rowId, approved, feedback})",
      })
    }

    // Extract row IDs from feedback data
    const rowIds = feedbackData.map((item) => item.rowId)
    logger.info(`Processing feedback for ${rowIds.length} posts during creation`)

    // Get the posts and their associated data
    const posts = await db.query.postFeedbackDisplayTable.findMany({
      where: inArray(postFeedbackDisplayTable.id, rowIds),
      with: {
        agent: true,
        character: true,
        user: true,
      },
    })

    if (posts.length === 0) {
      return res.status(404).json({
        success: false,
        error: "No posts found for the given row IDs",
      })
    }

    // Group posts by agent to ensure we're processing feedback for a single agent
    const agentId = posts[0].agentId
    const characterId = posts[0].characterId
    const userId = posts[0].userId

    // Verify all posts belong to the same agent
    if (!posts.every((post) => post.agentId === agentId)) {
      return res.status(400).json({
        success: false,
        error: "All posts must belong to the same agent",
      })
    }

    // Get the current onboarding state
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.agentId, agentId),
    })

    if (!onboarding) {
      return res.status(404).json({
        success: false,
        error: "No onboarding found for this agent",
      })
    }

    // Check refinement count limit
    if (onboarding.refinementCount >= 3) {
      return res.status(400).json({
        success: false,
        error: "Maximum refinement limit (3) reached for this agent",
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
        generationStepData: [
          {
            label: "Processing Feedback",
            name: "processingFeedback",
            data: [
              {
                label: "Analyzing user feedback",
                name: "analyzingFeedback",
                progress: 0,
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
                label: "Creating new replies",
                name: "creatingReplies",
                progress: 0,
              },
              {
                label: "Finalizing content",
                name: "finalizingContent",
                progress: 0,
              },
            ],
          },
        ],
      })
      .where(eq(onboardingTable.id, onboarding.id))

    // Convert database character to CharacterFile format
    const currentCharacterFile = {
      system: character.system || "",
      bio: character.bio || [],
      lore: character.lore || [],
      adjectives: character.adjectives || [],
      knowledge: character.knowledge || [],
      postExamples: character.postExamples || [],
      topics: character.topics || [],
      messageExamples: Array.isArray(character.messageExamples) ? character.messageExamples : [],
      style: character.style || { all: [], chat: [], post: [] },
      name: character.name,
    }

    processFeedback(
      feedbackData,
      posts,
      onboarding,
      currentCharacterFile,
      agentId,
      characterId,
      userId,
    )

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
