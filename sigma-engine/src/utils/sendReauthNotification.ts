import logger from "@squib/logger"

type Platform = "twitter" | "linkedin" | "reddit" | "instagram"
type ReauthEmailType = "expiring_soon" | "reauth_needed"

export async function sendReauthNotification(
  userId: string,
  agentId: string,
  platform: Platform,
  type: ReauthEmailType,
  reason?: string,
  timeRemaining?: string
): Promise<void> {
  try {
    const expressApiUrl = process.env.EXPRESS_API_URL
    const expressSecret = process.env.EXPRESS_SECRET

    if (!expressApiUrl || !expressSecret) {
      return
    }

    const apiUrl = `${expressApiUrl}/notifications/send-reauth-email`
    


    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
      },
      body: JSON.stringify({
        userId,
        agentId,
        platform,
        type,
        reason,
        timeRemaining,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`failed to send reauth email (${response.status})`, {
        errorText,
        userId,
        agentId,
        platform,
        type,
      })
      return
    }

    const result = await response.json()
    if (result.success) {
      logger.info("reauth notification email sent successfully", {
        userId,
        agentId,
        platform,
        type,
      })
    } else {
      logger.warn("reauth notification email send returned unsuccessful response", {
        result,
        userId,
        agentId,
        platform,
        type,
      })
    }
  } catch (error) {
    logger.error("error sending reauth notification", {
      error: error instanceof Error ? error.message : String(error),
      userId,
      agentId,
      platform,
      type,
    })
    // Don't throw - email notification failure shouldn't break OAuth failure handling
  }
}

