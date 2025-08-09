import twilio from "twilio"
import logger from "@squib/logger"
import { TwilioConfig, SMSMessage } from "./types"

export class TwilioClient {
  private client: ReturnType<typeof twilio>
  private phoneNumber: string
  private webhookUrl: string

  constructor(config: TwilioConfig) {
    this.client = twilio(config.accountSid, config.authToken)
    this.phoneNumber = config.phoneNumber
    this.webhookUrl = config.webhookUrl
  }

  async sendSMS(message: SMSMessage): Promise<string> {
    try {
      const result = await this.client.messages.create({
        to: message.to,
        from: message.from || this.phoneNumber,
        body: message.body,
        statusCallback: message.statusCallback,
      })

      logger.info("SMS sent successfully", {
        messageSid: result.sid,
        to: message.to,
        status: result.status,
      })

      return result.sid
    } catch (error) {
      logger.error("Failed to send SMS", { error, message })
      throw error
    }
  }

  async sendActionNotification(
    userPhone: string,
    actionType: string,
    content: string,
    agentName: string
  ): Promise<string> {
    const truncatedContent = content.length > 100 
      ? content.substring(0, 97) + "..." 
      : content

    const message = `🤖 ${agentName} wants to ${actionType}:\n\n"${truncatedContent}"\n\nReply:\n• Y to approve\n• N to reject\n• E to edit`

    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: message,
    })
  }

  async sendSchedulingPrompt(userPhone: string): Promise<string> {
    const message = `Great! How would you like to schedule this?\n\n• I for instant posting\n• A for AI-scheduled\n• S to set specific date/time`

    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: message,
    })
  }

  async sendDateTimePrompt(userPhone: string): Promise<string> {
    const message = `Please reply with the date and time you'd like to schedule this action.\n\nFormat: MM/DD/YYYY HH:MM (24hr)\nExample: 12/25/2025 14:30`

    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: message,
    })
  }

  async sendEditPrompt(userPhone: string, currentContent: string): Promise<string> {
    const truncatedContent = currentContent.length > 80 
      ? currentContent.substring(0, 77) + "..." 
      : currentContent

    const message = `Current content:\n"${truncatedContent}"\n\nPlease reply with your edited version:`

    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: message,
    })
  }

  async sendConfirmation(userPhone: string, message: string): Promise<string> {
    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: `✅ ${message}`,
    })
  }

  async sendError(userPhone: string, error: string): Promise<string> {
    return this.sendSMS({
      to: userPhone,
      from: this.phoneNumber,
      body: `❌ Error: ${error}`,
    })
  }

  validateWebhookSignature(
    signature: string,
    url: string,
    params: Record<string, string>
  ): boolean {
    const authToken = process.env.TWILIO_AUTH_TOKEN || ""
    return twilio.validateRequest(
      authToken,
      signature,
      url,
      params
    )
  }
}