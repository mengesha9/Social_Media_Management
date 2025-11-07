import { Router } from "express"
import { sendAgentFirstActionEmail } from "./sendAgentFirstActionEmail"
import { checkAndSendFirstActionNotifications } from "./checkFirstActions"
import { checkTokenExpiration } from "./checkTokenExpiration"
import { sendReauthEmail } from "./sendReauthEmail"
import logger from "@squib/logger"

const router = Router()

// Endpoint to manually trigger first action notification (for testing)
router.post("/test-first-action", async (req, res) => {
  try {
    const { userId, agentId, actionId } = req.body

    if (!userId || !agentId || !actionId) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: userId, agentId, actionId",
      })
    }

    const result = await sendAgentFirstActionEmail(userId, agentId, actionId)
    
    return res.json(result)
  } catch (error) {
    logger.error("[notifications-router] Test first action error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

// This endpoint will be called by the scheduler
router.post("/check-first-actions", async (req, res) => {
  try {
    const result = await checkAndSendFirstActionNotifications()
    
    return res.json({
      success: true,
      ...result,
    })
  } catch (error) {
    logger.error("[notifications-router] Check first actions error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

router.post("/check-token-expiration", async (req, res) => {
  try {
    const result = await checkTokenExpiration()
    
    return res.json(result)
  } catch (error) {
    logger.error("Check token expiration error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

router.post("/send-reauth-email", async (req, res) => {
  try {
    const { userId, agentId, platform, type, reason, timeRemaining } = req.body

    if (!userId || !agentId || !platform || !type) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: userId, agentId, platform, type",
      })
    }

    const result = await sendReauthEmail(
      userId,
      agentId,
      platform,
      type,
      reason,
      timeRemaining
    )
    
    return res.json(result)
  } catch (error) {
    logger.error("Send reauth email error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

export default router