import { actionsTable, db, eq } from "@squib/db"
import { logger } from "@squib/logger"
import { formatActionForSMS } from "./message-formatter"
import { createSMSConversation, logSMS, shouldSendSMSForAction } from "./sms-utils"
import { twilioClient } from "./twilio-client"

type ActionRow = typeof actionsTable.$inferSelect

export class SMSService {
  async notifyActionCreated(actionId: string): Promise<void> {
    try {
      const action = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (!action) {
        logger.error("Action not found", { actionId })
        return
      }

      if (action.status !== "pending") {
        logger.info("Skipping SMS - action not pending", { actionId, status: action.status })
        return
      }

      const { shouldSend, phoneNumbers, agentName } = await shouldSendSMSForAction(action)

      if (!shouldSend) {
        logger.info("SMS notifications disabled for this action", { actionId })
        return
      }

      const message = formatActionForSMS(action, agentName)

      for (const phoneNumber of phoneNumbers) {
        await this.sendActionNotification(action, phoneNumber, agentName, message)
      }
    } catch (error) {
      logger.error("Error in notifyActionCreated", { error, actionId })
    }
  }

  private async sendActionNotification(
    action: ActionRow,
    phoneNumber: string,
    agentName: string,
    message: string,
  ): Promise<void> {
    try {
      const result = await twilioClient.sendSMS(phoneNumber, message)

      const conversationId = await createSMSConversation(
        action.id,
        action.agentId,
        phoneNumber,
        message,
      )

      await logSMS({
        direction: "outbound",
        fromNumber: process.env.TWILIO_PHONE_NUMBER || "",
        toNumber: phoneNumber,
        messageBody: message,
        status: result.status,
        twilioMessageSid: result.sid,
        actionId: action.id,
        agentId: action.agentId,
        conversationId,
      })

      logger.info("SMS notification sent", {
        actionId: action.id,
        phoneNumber,
        sid: result.sid,
      })
    } catch (error) {
      logger.error("Failed to send SMS notification", {
        error,
        actionId: action.id,
        phoneNumber,
      })

      await logSMS({
        direction: "outbound",
        fromNumber: process.env.TWILIO_PHONE_NUMBER || "",
        toNumber: phoneNumber,
        messageBody: message,
        status: "failed",
        actionId: action.id,
        agentId: action.agentId,
        errorMessage: error instanceof Error ? error.message : "Unknown error",
      })
    }
  }

  async sendConfirmation(
    phoneNumber: string,
    message: string,
    conversationId?: string,
  ): Promise<void> {
    try {
      const result = await twilioClient.sendSMS(phoneNumber, message)

      await logSMS({
        direction: "outbound",
        fromNumber: process.env.TWILIO_PHONE_NUMBER || "",
        toNumber: phoneNumber,
        messageBody: message,
        status: result.status,
        twilioMessageSid: result.sid,
        conversationId,
      })
    } catch (error) {
      logger.error("Failed to send confirmation SMS", { error, phoneNumber })
    }
  }
}

export const smsService = new SMSService()
