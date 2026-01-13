import { logger } from "@squib/logger"
import express from "express"
import { smsService } from "../sms/sms-service"

export const internalRouter = express.Router()

internalRouter.post("/action-created", async (req, res) => {
  try {
    const secret = req.headers["x-express-secret"]

    if (secret !== process.env.EXPRESS_SECRET) {
      return res.status(401).json({ error: "Unauthorized" })
    }

    const { actionId } = req.body

    if (!actionId) {
      return res.status(400).json({ error: "Missing actionId" })
    }

    smsService.notifyActionCreated(actionId).catch((error) => {
      logger.error("Failed to send SMS notification", { error, actionId })
    })

    res.status(200).json({ success: true })
  } catch (error) {
    logger.error("Error in action-created endpoint", { error })
    res.status(500).json({ error: "Internal server error" })
  }
})
