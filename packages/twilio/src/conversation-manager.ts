import { SMSConversationState, SMSResponse, ScheduleType } from "./types"
import { db, eq, actionsTable } from "@squib/db"
import logger from "@squib/logger"

export class ConversationManager {
  private conversations: Map<string, SMSConversationState> = new Map()

  startConversation(phoneNumber: string, actionId: string): void {
    this.conversations.set(phoneNumber, {
      actionId,
      stage: "approval",
    })
  }

  getConversation(phoneNumber: string): SMSConversationState | undefined {
    return this.conversations.get(phoneNumber)
  }

  updateConversation(phoneNumber: string, state: Partial<SMSConversationState>): void {
    const current = this.conversations.get(phoneNumber)
    if (current) {
      this.conversations.set(phoneNumber, { ...current, ...state })
    }
  }

  endConversation(phoneNumber: string): void {
    this.conversations.delete(phoneNumber)
  }

  async processApprovalResponse(
    phoneNumber: string,
    response: string
  ): Promise<{ success: boolean; nextAction?: string; error?: string }> {
    const conversation = this.getConversation(phoneNumber)
    if (!conversation) {
      return { success: false, error: "No active conversation found" }
    }

    const normalizedResponse = response.toLowerCase().trim()

    if (normalizedResponse === "y" || normalizedResponse === "yes") {
      this.updateConversation(phoneNumber, { stage: "scheduling" })
      return { success: true, nextAction: "scheduling" }
    } else if (normalizedResponse === "n" || normalizedResponse === "no") {
      await this.rejectAction(conversation.actionId)
      this.endConversation(phoneNumber)
      return { success: true, nextAction: "rejected" }
    } else if (normalizedResponse === "e" || normalizedResponse === "edit") {
      this.updateConversation(phoneNumber, { stage: "editing" })
      return { success: true, nextAction: "editing" }
    }

    return { success: false, error: "Invalid response. Please reply Y, N, or E" }
  }

  async processSchedulingResponse(
    phoneNumber: string,
    response: string
  ): Promise<{ success: boolean; nextAction?: string; error?: string }> {
    const conversation = this.getConversation(phoneNumber)
    if (!conversation || conversation.stage !== "scheduling") {
      return { success: false, error: "Not in scheduling stage" }
    }

    const normalizedResponse = response.toLowerCase().trim()

    if (normalizedResponse === "i" || normalizedResponse === "instant") {
      await this.approveAction(conversation.actionId, "instant")
      this.endConversation(phoneNumber)
      return { success: true, nextAction: "approved_instant" }
    } else if (normalizedResponse === "a" || normalizedResponse === "ai") {
      await this.approveAction(conversation.actionId, "ai_scheduled")
      this.endConversation(phoneNumber)
      return { success: true, nextAction: "approved_ai_scheduled" }
    } else if (normalizedResponse === "s" || normalizedResponse === "schedule") {
      this.updateConversation(phoneNumber, { 
        stage: "schedule_time",
        schedulingType: "s" 
      })
      return { success: true, nextAction: "schedule_time" }
    }

    return { success: false, error: "Invalid response. Please reply I, A, or S" }
  }

  async processScheduleTimeResponse(
    phoneNumber: string,
    response: string
  ): Promise<{ success: boolean; nextAction?: string; error?: string }> {
    const conversation = this.getConversation(phoneNumber)
    if (!conversation || conversation.stage !== "schedule_time") {
      return { success: false, error: "Not in schedule time stage" }
    }

    const dateTimeRegex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/
    const match = response.trim().match(dateTimeRegex)

    if (!match) {
      return { 
        success: false, 
        error: "Invalid format. Please use MM/DD/YYYY HH:MM (24hr format)" 
      }
    }

    const [, month, day, year, hour, minute] = match
    const scheduledDate = new Date(
      parseInt(year!),
      parseInt(month!) - 1,
      parseInt(day!),
      parseInt(hour!),
      parseInt(minute!)
    )

    if (scheduledDate <= new Date()) {
      return { 
        success: false, 
        error: "Scheduled time must be in the future" 
      }
    }

    await this.scheduleAction(conversation.actionId, scheduledDate)
    this.endConversation(phoneNumber)
    return { 
      success: true, 
      nextAction: "scheduled",
      error: undefined
    }
  }

  async processEditResponse(
    phoneNumber: string,
    response: string
  ): Promise<{ success: boolean; nextAction?: string; error?: string }> {
    const conversation = this.getConversation(phoneNumber)
    if (!conversation || conversation.stage !== "editing") {
      return { success: false, error: "Not in editing stage" }
    }

    await this.updateActionContent(conversation.actionId, response)
    this.updateConversation(phoneNumber, { stage: "scheduling" })
    return { success: true, nextAction: "scheduling" }
  }

  private async approveAction(actionId: string, schedulingType: string): Promise<void> {
    try {
      const status = schedulingType === "instant" ? "approved" : "scheduled"
      
      await db
        .update(actionsTable)
        .set({ 
          status,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      logger.info("Action approved", { actionId, schedulingType, status })
    } catch (error) {
      logger.error("Failed to approve action", { actionId, error })
      throw error
    }
  }

  private async rejectAction(actionId: string): Promise<void> {
    try {
      await db
        .update(actionsTable)
        .set({ 
          status: "rejected",
          rejectionReason: "Rejected via SMS",
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      logger.info("Action rejected", { actionId })
    } catch (error) {
      logger.error("Failed to reject action", { actionId, error })
      throw error
    }
  }

  private async scheduleAction(actionId: string, scheduledDate: Date): Promise<void> {
    try {
      await db
        .update(actionsTable)
        .set({ 
          status: "scheduled",
          postAt: scheduledDate,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      logger.info("Action scheduled", { actionId, scheduledDate })
    } catch (error) {
      logger.error("Failed to schedule action", { actionId, error })
      throw error
    }
  }

  private async updateActionContent(actionId: string, newContent: string): Promise<void> {
    try {
      const [action] = await db
        .select()
        .from(actionsTable)
        .where(eq(actionsTable.id, actionId))
        .limit(1)

      if (!action) {
        throw new Error("Action not found")
      }

      const updatedData = { ...action.data } as any
      if (updatedData.content) {
        if (typeof updatedData.content === "string") {
          updatedData.content = newContent
        } else if (updatedData.content.text) {
          updatedData.content.text = newContent
        }
      }

      await db
        .update(actionsTable)
        .set({ 
          data: updatedData,
          updatedAt: new Date(),
        })
        .where(eq(actionsTable.id, actionId))

      logger.info("Action content updated", { actionId })
    } catch (error) {
      logger.error("Failed to update action content", { actionId, error })
      throw error
    }
  }
}