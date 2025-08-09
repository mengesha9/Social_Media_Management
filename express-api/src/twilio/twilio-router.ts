import express from "express"
import twilio from "twilio"
import logger from "@squib/logger"
import { IncomingSMS } from "@squib/twilio"

const router = express.Router()

// Twilio webhook signature validation middleware
const validateTwilioRequest = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const twilioSignature = req.headers["x-twilio-signature"] as string
  const url = `${req.protocol}://${req.get("host")}${req.originalUrl}`
  
  // Get auth token from environment
  const authToken = process.env.TWILIO_AUTH_TOKEN
  
  if (!authToken) {
    logger.error("Twilio auth token not configured")
    return res.status(500).send("Server configuration error")
  }

  // Validate the request came from Twilio
  const isValid = twilio.validateRequest(
    authToken,
    twilioSignature,
    url,
    req.body
  )

  if (!isValid) {
    logger.warn("Invalid Twilio webhook signature", {
      signature: twilioSignature,
      url,
      body: req.body
    })
    return res.status(403).send("Forbidden")
  }

  next()
}

// Webhook endpoint for incoming SMS messages
router.post("/webhook/sms", validateTwilioRequest, async (req, res) => {
  try {
    const incomingSMS: IncomingSMS = req.body
    
    logger.info("Received SMS webhook", {
      from: incomingSMS.From,
      body: incomingSMS.Body,
      messageSid: incomingSMS.MessageSid
    })

    // TODO: Process the incoming SMS
    // For now, just acknowledge receipt
    // In production, this would forward to the appropriate service
    
    // Send TwiML response (empty response acknowledges receipt)
    res.type("text/xml")
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response></Response>`)
    
  } catch (error) {
    logger.error("Error processing SMS webhook", { error })
    res.status(500).send("Internal server error")
  }
})

// Status callback endpoint for SMS delivery status
router.post("/webhook/status", validateTwilioRequest, async (req, res) => {
  try {
    const { MessageSid, MessageStatus, ErrorCode, ErrorMessage } = req.body
    
    logger.info("SMS status update", {
      messageSid: MessageSid,
      status: MessageStatus,
      errorCode: ErrorCode,
      errorMessage: ErrorMessage
    })

    res.sendStatus(200)
  } catch (error) {
    logger.error("Error processing status webhook", { error })
    res.status(500).send("Internal server error")
  }
})

// Health check endpoint for Twilio service
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    serviceEnabled: !!process.env.TWILIO_ACCOUNT_SID && !!process.env.TWILIO_AUTH_TOKEN,
    timestamp: new Date().toISOString()
  })
})

export default router