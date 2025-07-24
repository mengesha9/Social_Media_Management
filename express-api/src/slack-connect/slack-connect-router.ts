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
  
  try {
    // Get user ID from request body (following Express API pattern)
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

    // Validate request body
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
      const statusCode = result.error?.includes("rate limit") || result.error?.includes("already") ? 429 : 400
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

// GET /api/slack-connect/status/:id - Check invitation status
router.get("/status/:id", async (req, res) => {
  const startTime = Date.now()
  const requestId = `status-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  
  try {
    const { id } = req.params

    logger.info("Slack Connect invitation status request", {
      requestId,
      invitationId: id,
      ip: req.ip,
    })

    if (!id) {
      logger.warn("Slack Connect status request missing invitation ID", {
        requestId,
      })
      return res.status(400).json({
        success: false,
        error: "Invitation ID is required",
      })
    }

    const status = await slackInvitationService.getInvitationStatus(id)
    const duration = Date.now() - startTime

    if (!status) {
      logger.warn("Slack Connect invitation not found", {
        requestId,
        invitationId: id,
        duration,
      })
      return res.status(404).json({
        success: false,
        error: "Invitation not found",
      })
    }

    logger.info("Slack Connect invitation status retrieved", {
      requestId,
      invitationId: id,
      status: status.status,
      duration,
    })

    res.json({
      success: true,
      status: status.status,
      error: status.error,
    })
  } catch (error) {
    const duration = Date.now() - startTime
    logger.error("Error in slack-connect status endpoint:", {
      requestId,
      invitationId: req.params.id,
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
