import { Router } from "express"
import { SlackInvitationService } from "./slack-invitation-service"
import { invitationSchema } from "./types/slack-invitation"
import logger from "@squib/logger"

const router = Router()

// Initialize Slack invitation service
const slackInvitationService = new SlackInvitationService({
  slackToken: process.env.SLACK_BOT_TOKEN || "",
  workspaceId: process.env.SLACK_WORKSPACE_ID || "",
})

// POST /api/slack-connect/invite - Send Slack Connect invitation
router.post("/invite", async (req, res) => {
  const startTime = Date.now()
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  logger.info("Slack Connect invitation request received", {
    requestId,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentType: req.get('Content-Type'),
    bodyKeys: Object.keys(req.body || {}),
  })

  try {
    const { userId } = req.body

    if (!userId) {
      logger.warn("Slack Connect invitation request missing user ID", {
        requestId,
        body: req.body,
      })
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    logger.info("Validating request data", {
      requestId,
      userId,
      hasEmail: !!req.body.email,
    })

    const validation = invitationSchema.safeParse(req.body)
    if (!validation.success) {
      logger.warn("Slack Connect invitation request validation failed", {
        requestId,
        userId,
        errors: validation.error.errors,
      })
      return res.status(400).json({
        success: false,
        error: "Invalid request data",
        details: validation.error.errors,
      })
    }

    logger.info("Request validation successful, proceeding with invitation", {
      requestId,
      userId,
    })

    // Send invitation
    const result = await slackInvitationService.sendInvitation(userId, validation.data)
    const duration = Date.now() - startTime

    if (result.success) {
      logger.info("Slack Connect invitation sent successfully", {
        requestId,
        userId: userId,
        invitationId: result.invitationId,
        duration,
      })

      res.json({
        success: true,
        invitationId: result.invitationId,
        message: "Invitation sent successfully",
      })
    } else {
      logger.warn("Slack Connect invitation failed", {
        requestId,
        userId,
        error: result.error,
        invitationId: result.invitationId,
        duration,
      })

      // Return appropriate HTTP status based on error type
      const statusCode =
        result.error?.includes("rate limit") || result.error?.includes("already") ? 429 : 400
      res.status(statusCode).json({
        success: false,
        error: result.error || "Failed to send invitation",
      })
    }
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error("Error in slack-connect invite endpoint:", {
      requestId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      duration,
    })
    res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

// GET /api/slack-connect/user-status/:userId - Check user's invitation eligibility
router.get("/user-status/:userId", async (req, res) => {
  const startTime = Date.now()
  const requestId = `user-status-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  try {
    const { userId } = req.params

    logger.info("Slack Connect user status request", {
      requestId,
      userId,
      ip: req.ip,
    })

    if (!userId) {
      logger.warn("Slack Connect user status request missing user ID", {
        requestId,
      })
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    const userStatus = await slackInvitationService.checkUserInvitationStatus(userId)
    const duration = Date.now() - startTime

    logger.info("Slack Connect user status retrieved", {
      requestId,
      userId,
      canSubmitInvitation: userStatus.canSubmitInvitation,
      hasSuccessfulInvitation: userStatus.hasSuccessfulInvitation,
      duration,
    })

    res.json({
      success: true,
      ...userStatus,
    })
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error("Error in slack-connect user-status endpoint:", {
      requestId,
      userId: req.params.userId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      duration,
    })
    res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})


export default router
