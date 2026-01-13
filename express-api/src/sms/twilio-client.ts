import { logger } from "@squib/logger"
import twilio from "twilio"

class TwilioClient {
  private client: twilio.Twilio
  private phoneNumber: string

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID
    const authToken = process.env.TWILIO_AUTH_TOKEN
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER || ""

    if (!accountSid || !authToken || !this.phoneNumber) {
      throw new Error("Missing Twilio credentials in environment variables")
    }

    this.client = twilio(accountSid, authToken)
    logger.info("Twilio client initialized")
  }

  async sendSMS(to: string, message: string): Promise<{ sid: string; status: string }> {
    try {
      const result = await this.client.messages.create({
        body: message,
        from: this.phoneNumber,
        to: to,
      })

      logger.info(`SMS sent successfully to ${to}`, { sid: result.sid })

      return {
        sid: result.sid,
        status: result.status,
      }
    } catch (error) {
      logger.error("Failed to send SMS", { error, to })
      throw new Error(
        `Failed to send SMS: ${error instanceof Error ? error.message : "Unknown error"}`,
      )
    }
  }

  async getSMSStatus(messageSid: string): Promise<string> {
    try {
      const message = await this.client.messages(messageSid).fetch()
      return message.status
    } catch (error) {
      logger.error("Failed to fetch SMS status", { error, messageSid })
      throw new Error("Failed to fetch SMS status")
    }
  }

  validateWebhookSignature(
    url: string,
    params: Record<string, string>,
    signature: string,
  ): boolean {
    const authToken = process.env.TWILIO_AUTH_TOKEN || ""
    return twilio.validateRequest(authToken, signature, url, params)
  }
}

export const twilioClient = new TwilioClient()
