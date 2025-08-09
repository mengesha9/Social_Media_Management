import { TwilioClient, ConversationManager } from "@squib/twilio"
import { InferSelectModel, actionsTable, agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"

export class NotificationService {
  private twilioClient: TwilioClient | null = null
  private conversationManager: ConversationManager
  private enabled: boolean = false

  constructor() {
    this.conversationManager = new ConversationManager()
    this.initializeTwilio()
  }

  private initializeTwilio(): void {
    const accountSid = process.env.TWILIO_ACCOUNT_SID
    const authToken = process.env.TWILIO_AUTH_TOKEN
    const phoneNumber = process.env.TWILIO_PHONE_NUMBER
    const webhookUrl = process.env.TWILIO_WEBHOOK_URL

    if (accountSid && authToken && phoneNumber && webhookUrl) {
      this.twilioClient = new TwilioClient({
        accountSid,
        authToken,
        phoneNumber,
        webhookUrl,
      })
      this.enabled = true
      logger.info("Twilio notification service initialized")
    } else {
      logger.warn("Twilio credentials not configured, SMS notifications disabled")
    }
  }

  async notifyActionCreated(
    action: InferSelectModel<typeof actionsTable>,
    agentId: string
  ): Promise<void> {
    if (!this.enabled || !this.twilioClient) {
      return
    }

    try {
      // Get agent details
      const [agent] = await db
        .select()
        .from(agentsTable)
        .where(eq(agentsTable.id, agentId))
        .limit(1)

      if (!agent) {
        logger.error("Agent not found for notification", { agentId })
        return
      }

      // Get user phone number from agent settings or environment
      const userPhone = this.getUserPhone(agent)
      if (!userPhone) {
        logger.debug("No phone number configured for agent", { agentId })
        return
      }

      // Extract content from action data
      const content = this.extractActionContent(action)
      const agentName = agent.name || "Your agent"

      // Send SMS notification
      await this.twilioClient.sendActionNotification(
        userPhone,
        action.type,
        content,
        agentName
      )

      // Start conversation tracking
      this.conversationManager.startConversation(userPhone, action.id)

      logger.info("Action notification sent", {
        actionId: action.id,
        agentId,
        userPhone: userPhone.slice(0, -4) + "****", // Log partial phone for privacy
      })
    } catch (error) {
      logger.error("Failed to send action notification", {
        actionId: action.id,
        agentId,
        error,
      })
    }
  }

  async handleIncomingSMS(
    from: string,
    body: string
  ): Promise<string> {
    if (!this.twilioClient) {
      return "SMS notifications are not configured"
    }

    try {
      const conversation = this.conversationManager.getConversation(from)
      
      if (!conversation) {
        return "No active conversation. Please wait for a new action notification."
      }

      let response: string

      switch (conversation.stage) {
        case "approval":
          const approvalResult = await this.conversationManager.processApprovalResponse(from, body)
          
          if (!approvalResult.success) {
            response = approvalResult.error || "Invalid response"
          } else if (approvalResult.nextAction === "scheduling") {
            await this.twilioClient.sendSchedulingPrompt(from)
            return "Response received"
          } else if (approvalResult.nextAction === "rejected") {
            response = "Action rejected successfully"
          } else if (approvalResult.nextAction === "editing") {
            const action = await this.getAction(conversation.actionId)
            const content = this.extractActionContent(action)
            await this.twilioClient.sendEditPrompt(from, content)
            return "Response received"
          } else {
            response = "Processing..."
          }
          break

        case "scheduling":
          const schedulingResult = await this.conversationManager.processSchedulingResponse(from, body)
          
          if (!schedulingResult.success) {
            response = schedulingResult.error || "Invalid response"
          } else if (schedulingResult.nextAction === "approved_instant") {
            response = "Action approved for instant posting!"
          } else if (schedulingResult.nextAction === "approved_ai_scheduled") {
            response = "Action approved with AI scheduling!"
          } else if (schedulingResult.nextAction === "schedule_time") {
            await this.twilioClient.sendDateTimePrompt(from)
            return "Response received"
          } else {
            response = "Processing..."
          }
          break

        case "schedule_time":
          const scheduleResult = await this.conversationManager.processScheduleTimeResponse(from, body)
          
          if (!scheduleResult.success) {
            response = scheduleResult.error || "Invalid date/time format"
          } else {
            response = "Action scheduled successfully!"
          }
          break

        case "editing":
          const editResult = await this.conversationManager.processEditResponse(from, body)
          
          if (!editResult.success) {
            response = editResult.error || "Failed to update content"
          } else {
            await this.twilioClient.sendSchedulingPrompt(from)
            return "Content updated!"
          }
          break

        default:
          response = "Unknown conversation state"
      }

      await this.twilioClient.sendConfirmation(from, response)
      return response
    } catch (error) {
      logger.error("Error handling incoming SMS", { from, error })
      const errorMessage = "An error occurred processing your response"
      if (this.twilioClient) {
        await this.twilioClient.sendError(from, errorMessage)
      }
      return errorMessage
    }
  }

  private getUserPhone(agent: InferSelectModel<typeof agentsTable>): string | null {
    // For now, just use environment variable
    // TODO: Add proper settings table join when needed
    return process.env.USER_PHONE_NUMBER || null
  }

  private extractActionContent(action: InferSelectModel<typeof actionsTable>): string {
    const data = action.data as any
    
    if (typeof data.content === "string") {
      return data.content
    } else if (data.content?.text) {
      return data.content.text
    } else if (data.text) {
      return data.text
    }
    
    return "Content unavailable"
  }

  private async getAction(actionId: string): Promise<InferSelectModel<typeof actionsTable>> {
    const [action] = await db
      .select()
      .from(actionsTable)
      .where(eq(actionsTable.id, actionId))
      .limit(1)

    if (!action) {
      throw new Error(`Action ${actionId} not found`)
    }

    return action
  }

  getConversationManager(): ConversationManager {
    return this.conversationManager
  }

  isEnabled(): boolean {
    return this.enabled
  }
}