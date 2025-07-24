import { Router } from "express"
import { SlackInvitationService } from "./slack-invitation-service"
import { invitationSchema } from "./types/slack-invitation"
import logger from "@squib/logger"

const router = Router()

// Initialize Slack invitation service
const slackInvitationService = new SlackInvitationService({
  slackToken: process.env.SLACK_BOT_TOKEN || "",
})

// POST /api/slack-connect/invite - Send Slack Connect invitation
router.post("/invite", async (req, res) => {
  try {
    // Get user ID from request body (following Express API pattern)
    const { userId } = req.body

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      })
    }

    // Validate request body
    const validation = invitationSchema.safeParse(req.body)
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid request data",
        details: validation.error.errors,
      })
    }

    logger.info("Sending Slack Connect invitation", {
      userId,
      email: validation.data.email,
      slackUserId: validation.data.slackUserId,
      invitationType: validation.data.email ? "email" : "slack_id",
    })

    // Send invitation
    const result = await slackInvitationService.sendInvitation(userId, validation.data)

    if (result.success) {
      logger.info("Slack Connect invitation sent successfully", {
        userId: userId,
        invitationId: result.invitationId,
      })

      res.json({
        success: true,
        invitationId: result.invitationId,
        message: "Invitation sent successfully",
      })
    } else {
      res.status(500).json({
        success: false,
        error: result.error || "Failed to send invitation",
      })
    }
  } catch (error) {
    logger.error("Error in slack-connect invite endpoint:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

// GET /api/slack-connect/status/:id - Check invitation status
router.get("/status/:id", async (req, res) => {
  try {
    const { id } = req.params

    if (!id) {
      return res.status(400).json({
        success: false,
        error: "Invitation ID is required",
      })
    }

    const status = await slackInvitationService.getInvitationStatus(id)

    if (!status) {
      return res.status(404).json({
        success: false,
        error: "Invitation not found",
      })
    }

    res.json({
      success: true,
      status: status.status,
      error: status.error,
    })
  } catch (error) {
    logger.error("Error in slack-connect status endpoint:", error)
    res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

export default router
