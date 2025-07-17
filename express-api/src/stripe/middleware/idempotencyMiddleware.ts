import { Request, Response, NextFunction } from "express"
import { isEventProcessed, markEventAsProcessed } from "../utils/webhookIdempotency"

interface StripeWebhookRequest extends Request {
  body: {
    eventId?: string
    eventType?: string
    [key: string]: any
  }
  markEventProcessed?: (status?: "processed" | "failed", error?: string) => Promise<void>
}

export async function idempotencyMiddleware(
  req: StripeWebhookRequest,
  res: Response,
  next: NextFunction
) {
  const eventId = req.body.eventId
  const eventType = req.body.eventType

  if (!eventId) {
    console.warn("No event ID in webhook request, skipping idempotency check")
    return next()
  }

  try {
    // Check if we've already processed this event
    const isProcessed = await isEventProcessed(eventId)
    
    if (isProcessed) {
      console.log(`Event ${eventId} already processed, skipping`)
      return res.status(200).send({ 
        data: true, 
        error: null,
        message: "Event already processed" 
      })
    }

    // Add a function to mark event as processed to the request
    req.markEventProcessed = async (status: "processed" | "failed" = "processed", error?: string) => {
      await markEventAsProcessed(eventId, eventType || "unknown", status, error)
    }

    // Continue to the actual handler
    next()
  } catch (error) {
    console.error("Error in idempotency middleware:", error)
    // Continue anyway - we don't want to block webhooks if idempotency check fails
    next()
  }
}