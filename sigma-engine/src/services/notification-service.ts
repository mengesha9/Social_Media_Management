import { InferSelectModel, actionsTable, agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"

export class NotificationService {
  private enabled: boolean = false

  constructor() {
    logger.info("Notification service initialized (SMS disabled)")
  }

  async notifyActionCreated(
    action: InferSelectModel<typeof actionsTable>,
    agentId: string
  ): Promise<void> {
    // SMS notifications disabled
    return
  }

  async handleIncomingSMS(
    from: string,
    body: string
  ): Promise<string> {
    return "SMS notifications are not configured"
  }

  private getUserPhone(agent: InferSelectModel<typeof agentsTable>): string | null {
    return null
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

  getConversationManager(): any {
    return null
  }

  isEnabled(): boolean {
    return this.enabled
  }
}