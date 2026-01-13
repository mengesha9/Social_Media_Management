import { logger } from "@squib/logger"

export async function notifyActionCreated(actionId: string): Promise<void> {
  try {
    const expressUrl = process.env.EXPRESS_API_URL || "http://localhost:8081"
    const expressSecret = process.env.EXPRESS_SECRET

    if (!expressSecret) {
      logger.warn("EXPRESS_SECRET not set, skipping SMS notification")
      return
    }

    const response = await fetch(`${expressUrl}/internal/action-created`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
      },
      body: JSON.stringify({ actionId }),
    })

    if (!response.ok) {
      logger.warn("Failed to notify action created", {
        actionId,
        status: response.status,
        statusText: response.statusText,
      })
    }
  } catch (error) {
    logger.error("Error notifying action created", { error, actionId })
  }
}
