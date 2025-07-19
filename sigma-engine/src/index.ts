import express from "express"
import cors from "cors"
import logger from "@squib/logger"
import { AgentManager } from "./core/AgentManager"
import { actionsTable, agentsTable, db, eq, agentUserLogsTable, onboardingTable, and } from "@squib/db"
import { DirectClient } from "./platforms/direct/client"
import getAgentById from "./utils/getAgentById"
import { config } from "dotenv"
import { validateTwitterCredentials } from "./platforms/twitter/auth-checker"
import fs from "fs"
import { ScrapedLinkedInProfile, ScrapedLinkedInTimeline } from "./platforms/linkedin/types"
import { processLinkedInWebhookData } from "./platforms/twitter/train"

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

app.use(express.json())

app.use((req, res, next) => {
  const apiKey = req.get("X-Sigma-Secret")

  if (!apiKey || apiKey !== process.env.SIGMA_SECRET) {
    // Log detailed information about unauthorized access attempts
    console.warn({
      message: "UNAUTHORIZED ACCESS ATTEMPT !!!",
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
    const { linkedinUrl } = req.body

    if (!linkedinUrl) {
      return res.status(400).json({
        success: false,
        error: "LinkedIn URL is required",
      })
    }

    logger.info(`Starting LinkedIn scraping for URL: ${linkedinUrl}`)

    // Import LinkedIn scraping functions
    const { startGettingLinkedinProfile, startGettingLinkedinPosts } = await import("./platforms/linkedin/utils")

    // Start both profile and posts scraping
    const [profileResult, postsResult] = await Promise.allSettled([
      startGettingLinkedinProfile(linkedinUrl),
      startGettingLinkedinPosts([linkedinUrl])
    ])

    // Check results
    if (profileResult.status === 'rejected' && postsResult.status === 'rejected') {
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
        }
      })
    }

    const response = {
      success: true,
      status: "brightdata_initiated",
      message: "BrightData LinkedIn scraping jobs initiated successfully. Data will be available via webhooks.",
      results: {
        profile: profileResult.status === 'fulfilled' ? {
          success: true,
          snapshotId: profileResult.value?.snapshotId
        } : {
          success: false,
          error: profileResult.reason?.message || "Unknown error"
        },
        posts: postsResult.status === 'fulfilled' ? {
          success: true,
          snapshotId: postsResult.value?.snapshotId
        } : {
          success: false,
          error: postsResult.reason?.message || "Unknown error"
        }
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

// LinkedIn webhook data storage for correlation
const linkedinWebhookData = new Map<string, {
  profile?: any
  timeline?: any
  profileUrl: string
  receivedAt: Date
}>()

// TODO: error handling for when brightdata returns an error
app.post("/linkedin/webhook/profile", async (req, res) => {
  const body = req.body as ScrapedLinkedInProfile
  fs.writeFileSync(
    `linkedin-webhook-profile-${new Date().getTime()}.json`,
    JSON.stringify(req.body, null, 2),
  )
})

// Helper function to extract LinkedIn profile URL from webhook data
function extractLinkedInProfileUrl(data: any): string | null {
  try {
    // Try different possible locations for the profile URL
    const possibleUrls = [
      data?.input?.url,
      data?.input_url,
      data?.url,
      data?.linkedin_url,
      data?.data?.url,
      data?.data?.input?.url,
      data?.profile_url,
      data?.request?.url,
      data?.meta?.url,
    ]

    for (const url of possibleUrls) {
      if (url && typeof url === 'string' && url.includes('linkedin.com')) {
        // Normalize the URL to ensure consistency
        const normalizedUrl = url.replace(/\/$/, '') // Remove trailing slash
        logger.info("Extracted LinkedIn profile URL:", normalizedUrl)
        return normalizedUrl
      }
    }

    // If no URL found, try extracting from nested data
    if (data?.data && Array.isArray(data.data)) {
      for (const item of data.data) {
        const url = item?.url || item?.profile_url || item?.linkedin_url
        if (url && typeof url === 'string' && url.includes('linkedin.com')) {
          const normalizedUrl = url.replace(/\/$/, '')
          logger.info("Extracted LinkedIn profile URL from data array:", normalizedUrl)
          return normalizedUrl
        }
      }
    }

    logger.warn("No LinkedIn profile URL found in webhook data:", {
      dataKeys: Object.keys(data || {}),
      inputKeys: data?.input ? Object.keys(data.input) : [],
      dataArrayLength: Array.isArray(data?.data) ? data.data.length : 0,
    })
    return null
  } catch (error) {
    logger.error("Failed to extract LinkedIn profile URL from webhook data:", {
      error: error instanceof Error ? error.message : String(error),
      dataKeys: data ? Object.keys(data) : [],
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
): Promise<void> {
  try {
    logger.info(`Checking for pending character generation for LinkedIn profile: ${profileUrl}`)
    
    // Find any pending character generation for this LinkedIn profile
    const pendingOnboarding = await db.query.onboardingTable.findFirst({
      where: and(
        eq(onboardingTable.linkedinUrl, profileUrl),
        eq(onboardingTable.generationStatus, "pending")
      ),
    })
    
    if (!pendingOnboarding) {
      logger.info(`No pending character generation found for LinkedIn profile: ${profileUrl}`)
      return
    }
    
    logger.info(`Found pending character generation for user ${pendingOnboarding.userId}, resuming...`)
    
    // Extract posts from timeline data
    let posts: string[] = []
    if (timelineData?.data && Array.isArray(timelineData.data)) {
      posts = timelineData.data
        .map((post: any) => post?.post_text || post?.text || post?.content)
        .filter((text: string) => text && text.trim().length > 0)
    } else if (timelineData?.posts && Array.isArray(timelineData.posts)) {
      posts = timelineData.posts
        .map((post: any) => post?.text || post?.content || post?.post_text)
        .filter((text: string) => text && text.trim().length > 0)
    }
    
    if (posts.length === 0) {
      logger.warn(`No posts found in LinkedIn timeline data for profile: ${profileUrl}`)
      return
    }
    
    logger.info(`Extracted ${posts.length} posts from LinkedIn timeline, resuming character generation`)
    
    // Make API call to resume character generation with LinkedIn data
    const expressApiUrl = process.env.EXPRESS_API_URL || 'http://localhost:3001'
    const response = await fetch(`${expressApiUrl}/character/resume-linkedin-generation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId: pendingOnboarding.userId,
        linkedinUrl: profileUrl,
        linkedinPosts: posts,
        profileData: profileData?.data || profileData,
      }),
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`Failed to resume character generation: ${response.status} ${errorText}`)
      return
    }
    
    const result = await response.json()
    logger.info(`Character generation resumed successfully for user ${pendingOnboarding.userId}:`, {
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
async function processLinkedInTrainingData(profileUrl: string, profileData: any, timelineData: any) {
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
    await resumeLinkedInCharacterGeneration(profileData, timelineData, profileUrl)
    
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

    const { OnboardingPostGenerationService } = await import(
      "./onboarding/OnboardingPostGenerationService"
    )
    const postGenerationService = new OnboardingPostGenerationService()

    logger.info(`Generating ${n} posts for onboarding`)

    const result = await postGenerationService.generatePosts(
      characterFile,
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

// Onboarding feedback processing endpoint
app.post("/onboarding/process-feedback", async (req, res) => {
  try {
    const { agentId, feedbackItems, characterId } = req.body

    if (!agentId || !feedbackItems || !Array.isArray(feedbackItems)) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: agentId, feedbackItems (array)",
      })
    }

    const { OnboardingMemoryService } = await import("./memory/OnboardingMemoryService")
    const onboardingMemoryService = new OnboardingMemoryService(
      agentManager.getTemporalLearningService(),
    )

    logger.info(
      `Processing feedback for ${feedbackItems.length} onboarding items for agent ${agentId}${characterId ? ` with character ${characterId}` : ""}`,
    )

    const result = await onboardingMemoryService.processFeedbackOnMemories(
      agentId,
      feedbackItems,
      characterId,
    )

    // After processing feedback successfully, generate display posts and replies
    if (result.success && characterId) {
      try {
        logger.info(`[Sigma Engine] Generating 6 display posts after feedback processing for agent ${agentId}`)
        
        // Get character file directly from database (agent doesn't need to be running)
        const { db, eq, charactersTable, agentsTable } = await import("@squib/db")
        const character = await db.query.charactersTable.findFirst({
          where: eq(charactersTable.id, characterId),
        })
        
        if (character) {
          // Convert database character to CharacterFile format
          const characterFile = {
            system: character.system || "",
            bio: character.bio || [],
            lore: character.lore || [],
            adjectives: character.adjectives || [],
            knowledge: character.knowledge || [],
            postExamples: character.postExamples || [],
            topics: character.topics || [],
            messageExamples: character.messageExamples || [],
            style: character.style || { all: [], chat: [], post: [] },
          }
          
          const { OnboardingPostGenerationService } = await import("./onboarding/OnboardingPostGenerationService")
          const postGenerationService = new OnboardingPostGenerationService()
          
          // Generate 6 posts that will be saved as memories and to postFeedbackDisplayTable
          const postsResult = await postGenerationService.generatePosts(
            characterFile,
            6,
            undefined,
            agentId,
          )
          
          logger.info(`[Sigma Engine] Successfully generated ${postsResult.length} display posts after feedback processing`)
          
          // Generate 4 replies for Twitter agents only
          try {
            const agentData = await db.query.agentsTable.findFirst({
              where: eq(agentsTable.id, agentId),
            })
            
            if (agentData && agentData.client === "twitter") {
              logger.info(`[Sigma Engine] Generating 4 display replies for Twitter agent ${agentId}`)
              
              const { OnboardingReplyGenerationService } = await import("./onboarding/OnboardingReplyGenerationService")
              const replyGenerationService = new OnboardingReplyGenerationService()
              
              const repliesResult = await replyGenerationService.generateReplies(
                characterFile,
                4,
                undefined,
                agentId,
              )
              
              logger.info(`[Sigma Engine] Successfully generated ${repliesResult.length} display replies after feedback processing`)
            } else if (agentData && agentData.client === "linkedin") {
              logger.info(`[Sigma Engine] Skipping reply generation for LinkedIn agent ${agentId}`)
            } else {
              logger.warn(`[Sigma Engine] Could not determine agent platform for ${agentId}, skipping reply generation`)
            }
          } catch (replyError) {
            logger.error(`[Sigma Engine] Failed to generate display replies after feedback processing:`, replyError)
            // Don't fail the whole request if reply generation fails
          }
        } else {
          logger.error(`[Sigma Engine] Could not find character ${characterId} in database`)
        }
      } catch (error) {
        logger.error(`[Sigma Engine] Failed to generate display posts after feedback processing:`, error)
        // Don't fail the whole request if post generation fails
      }
    }

    res.json({
      success: result.success,
      memoriesProcessed: result.memoriesProcessed,
      error: result.error,
    })
  } catch (error) {
    logger.error("Onboarding feedback processing endpoint error:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// LinkedIn webhook endpoints with training integration
app.post("/linkedin/webhook/profile", async (req, res) => {
  try {
    const body = req.body as ScrapedLinkedInProfile
    
    // Extract profile URL from the webhook data
    const profileUrl = extractLinkedInProfileUrl(body)
    
    if (!profileUrl) {
      logger.error("No LinkedIn profile URL found in profile webhook data")
      return res.status(400).json({
        success: false,
        message: "No LinkedIn profile URL found in webhook data",
      })
    }
    
    logger.info(`Received LinkedIn profile webhook for: ${profileUrl}`)
    
    // Store profile data
    const existingData = linkedinWebhookData.get(profileUrl) || {
      profileUrl,
      receivedAt: new Date()
    }
    
    existingData.profile = body
    linkedinWebhookData.set(profileUrl, existingData)
    
    // Check if we have both profile and timeline data
    if (existingData.profile && existingData.timeline) {
      logger.info(`Both profile and timeline data available for ${profileUrl}, processing training`)
      
      // Process the training
      await processLinkedInTrainingData(profileUrl, existingData.profile, existingData.timeline)
      
      // Clean up processed data
      linkedinWebhookData.delete(profileUrl)
    }
    
    // Save webhook data to file for debugging
    fs.writeFileSync(
      `linkedin-webhook-profile-${new Date().getTime()}.json`,
      JSON.stringify(req.body, null, 2),
    )

    res.status(200).json({
      success: true,
      message: "LinkedIn profile webhook received and processed",
    })
  } catch (error) {
    logger.error("Error processing LinkedIn profile webhook:", error)
    res.status(500).json({
      success: false,
      message: "Error processing LinkedIn profile webhook",
      error: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

app.post("/linkedin/webhook/timeline", async (req, res) => {
  try {
    const body = req.body as ScrapedLinkedInTimeline
    
    // Extract profile URL from the webhook data
    const profileUrl = extractLinkedInProfileUrl(body)
    
    if (!profileUrl) {
      logger.error("No LinkedIn profile URL found in timeline webhook data")
      return res.status(400).json({
        success: false,
        message: "No LinkedIn profile URL found in webhook data",
      })
    }
    
    logger.info(`Received LinkedIn timeline webhook for: ${profileUrl}`)
    
    // Store timeline data
    const existingData = linkedinWebhookData.get(profileUrl) || {
      profileUrl,
      receivedAt: new Date()
    }
    
    existingData.timeline = body
    linkedinWebhookData.set(profileUrl, existingData)
    
    // Check if we have both profile and timeline data
    if (existingData.profile && existingData.timeline) {
      logger.info(`Both profile and timeline data available for ${profileUrl}, processing training`)
      
      // Process the training
      await processLinkedInTrainingData(profileUrl, existingData.profile, existingData.timeline)
      
      // Clean up processed data
      linkedinWebhookData.delete(profileUrl)
    }
    
    // Save webhook data to file for debugging
    fs.writeFileSync(
      `linkedin-webhook-timeline-${new Date().getTime()}.json`,
      JSON.stringify(req.body, null, 2),
    )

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

    const { OnboardingPostGenerationService } = await import(
      "./onboarding/OnboardingPostGenerationService"
    )
    const postGenerationService = new OnboardingPostGenerationService()

    logger.info(`Generating ${n} posts for onboarding`)

    const result = await postGenerationService.generatePosts(
      characterFile,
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

// Onboarding feedback processing endpoint
app.post("/onboarding/process-feedback", async (req, res) => {
  try {
    const { agentId, feedbackItems, characterId } = req.body

    if (!agentId || !feedbackItems || !Array.isArray(feedbackItems)) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: agentId, feedbackItems (array)",
      })
    }

    const { OnboardingMemoryService } = await import("./memory/OnboardingMemoryService")
    const onboardingMemoryService = new OnboardingMemoryService(
      agentManager.getTemporalLearningService(),
    )

    logger.info(
      `Processing feedback for ${feedbackItems.length} onboarding items for agent ${agentId}${characterId ? ` with character ${characterId}` : ""}`,
    )

    const result = await onboardingMemoryService.processFeedbackOnMemories(
      agentId,
      feedbackItems,
      characterId,
    )

    // After processing feedback successfully, generate display posts and replies
    if (result.success && characterId) {
      try {
        logger.info(`[Sigma Engine] Generating 6 display posts after feedback processing for agent ${agentId}`)
        
        // Get character file directly from database (agent doesn't need to be running)
        const { db, eq, charactersTable, agentsTable } = await import("@squib/db")
        const character = await db.query.charactersTable.findFirst({
          where: eq(charactersTable.id, characterId),
        })
        
        if (character) {
          // Convert database character to CharacterFile format
          const characterFile = {
            system: character.system || "",
            bio: character.bio || [],
            lore: character.lore || [],
            adjectives: character.adjectives || [],
            knowledge: character.knowledge || [],
            postExamples: character.postExamples || [],
            topics: character.topics || [],
            messageExamples: character.messageExamples || [],
            style: character.style || { all: [], chat: [], post: [] },
          }
          
          const { OnboardingPostGenerationService } = await import("./onboarding/OnboardingPostGenerationService")
          const postGenerationService = new OnboardingPostGenerationService()
          
          // Generate 6 posts that will be saved as memories and to postFeedbackDisplayTable
          const postsResult = await postGenerationService.generatePosts(
            characterFile,
            6,
            undefined,
            agentId,
          )
          
          logger.info(`[Sigma Engine] Successfully generated ${postsResult.length} display posts after feedback processing`)
          
          // Generate 4 replies for Twitter agents only
          try {
            const agentData = await db.query.agentsTable.findFirst({
              where: eq(agentsTable.id, agentId),
            })
            
            if (agentData && agentData.client === "twitter") {
              logger.info(`[Sigma Engine] Generating 4 display replies for Twitter agent ${agentId}`)
              
              const { OnboardingReplyGenerationService } = await import("./onboarding/OnboardingReplyGenerationService")
              const replyGenerationService = new OnboardingReplyGenerationService()
              
              const repliesResult = await replyGenerationService.generateReplies(
                characterFile,
                4,
                undefined,
                agentId,
              )
              
              logger.info(`[Sigma Engine] Successfully generated ${repliesResult.length} display replies after feedback processing`)
            } else if (agentData && agentData.client === "linkedin") {
              logger.info(`[Sigma Engine] Skipping reply generation for LinkedIn agent ${agentId}`)
            } else {
              logger.warn(`[Sigma Engine] Could not determine agent platform for ${agentId}, skipping reply generation`)
            }
          } catch (replyError) {
            logger.error(`[Sigma Engine] Failed to generate display replies after feedback processing:`, replyError)
            // Don't fail the whole request if reply generation fails
          }
        } else {
          logger.error(`[Sigma Engine] Could not find character ${characterId} in database`)
        }
      } catch (error) {
        logger.error(`[Sigma Engine] Failed to generate display posts after feedback processing:`, error)
        // Don't fail the whole request if post generation fails
      }
    }

    res.json({
      success: result.success,
      memoriesProcessed: result.memoriesProcessed,
      error: result.error,
    })
  } catch (error) {
    logger.error("Onboarding feedback processing endpoint error:", error)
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
