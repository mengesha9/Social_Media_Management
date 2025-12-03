import logger from "@squib/logger"
import express from "express"
import { sendSignupWelcomeEmail } from "../welcome/sendSignupWelcomeEmail"

const router = express.Router()

// POST /api/welcome/signup
router.post("/signup", async (req, res) => {
  try {
    const { userId } = req.body

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "userId is required",
      })
    }

    const result = await sendSignupWelcomeEmail(userId)

    if (!result.success) {
      logger.error("[welcome/signup] Failed to send welcome email:", result.error)
      return res.status(500).json({
        success: false,
        error: result.error,
      })
    }

    return res.json({
      success: true,
      message: "Welcome email sent successfully",
    })
  } catch (error) {
    logger.error("[welcome/signup] Error:", error)
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    })
  }
})

export default router
