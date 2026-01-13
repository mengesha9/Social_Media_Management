import {
  actionsTable,
  agentSmsSettingsTable,
  agentsTable,
  and,
  db,
  eq,
  lt,
  smsConversationsTable,
  smsLogsTable,
  type AgentSmsSettings,
} from "@squib/db"
import { logger } from "@squib/logger"

type ActionRow = typeof actionsTable.$inferSelect

export async function shouldSendSMSForAction(action: ActionRow): Promise<{
  shouldSend: boolean
  phoneNumbers: string[]
  agentName: string
}> {
  try {
    const smsSettings = await db.query.agentSmsSettingsTable.findFirst({
      where: eq(agentSmsSettingsTable.agentId, action.agentId),
    })

    if (!smsSettings || !smsSettings.enabled || smsSettings.phoneNumbers.length === 0) {
      return { shouldSend: false, phoneNumbers: [], agentName: "" }
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, action.agentId),
    })

    if (!agent) {
      return { shouldSend: false, phoneNumbers: [], agentName: "" }
    }

    const shouldNotify = shouldNotifyForActionType(action.type, action.client, smsSettings)

    if (!shouldNotify) {
      return { shouldSend: false, phoneNumbers: [], agentName: agent.name }
    }

    return {
      shouldSend: true,
      phoneNumbers: smsSettings.phoneNumbers,
      agentName: agent.name,
    }
  } catch (error) {
    logger.error("Error checking SMS settings", { error, actionId: action.id })
    return { shouldSend: false, phoneNumbers: [], agentName: "" }
  }
}

function shouldNotifyForActionType(
  actionType: string,
  client: string,
  settings: AgentSmsSettings,
): boolean {
  if (client === "twitter") {
    switch (actionType) {
      case "post":
        return settings.notifyPost ?? true
      case "reply":
        return settings.notifyReply ?? true
      case "quote":
        return settings.notifyQuote ?? true
      case "repost":
        return settings.notifyRepost ?? false
      case "like":
        return settings.notifyLike ?? false
      case "dm":
        return settings.notifyDm ?? true
      default:
        return false
    }
  }

  if (client === "linkedin") {
    switch (actionType) {
      case "post":
        return settings.notifyLinkedinPost ?? true
      case "reply":
        return settings.notifyLinkedinReply ?? true
      case "like":
        return settings.notifyLinkedinLike ?? false
      case "repost":
        return settings.notifyLinkedinRepost ?? false
      default:
        return false
    }
  }

  if (client === "reddit") {
    switch (actionType) {
      case "post":
        return settings.notifyRedditPost ?? true
      case "comment":
        return settings.notifyRedditComment ?? true
      case "upvote":
        return settings.notifyRedditUpvote ?? false
      case "downvote":
        return settings.notifyRedditDownvote ?? false
      default:
        return false
    }
  }

  return false
}

export async function createSMSConversation(
  actionId: string,
  agentId: string,
  phoneNumber: string,
  message: string,
): Promise<string> {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

  const [conversation] = await db
    .insert(smsConversationsTable)
    .values({
      actionId,
      agentId,
      phoneNumber,
      status: "awaiting_response",
      lastMessageSent: message,
      expiresAt,
    })
    .returning()

  return conversation.id
}

export async function logSMS(data: {
  direction: "outbound" | "inbound"
  fromNumber: string
  toNumber: string
  messageBody: string
  status: string
  twilioMessageSid?: string
  actionId?: string
  agentId?: string
  conversationId?: string
  errorCode?: string
  errorMessage?: string
}): Promise<void> {
  await db.insert(smsLogsTable).values({
    direction: data.direction,
    fromNumber: data.fromNumber,
    toNumber: data.toNumber,
    messageBody: data.messageBody,
    status: data.status,
    twilioMessageSid: data.twilioMessageSid,
    actionId: data.actionId,
    agentId: data.agentId,
    conversationId: data.conversationId,
    errorCode: data.errorCode,
    errorMessage: data.errorMessage,
  })
}

export async function findActiveConversation(phoneNumber: string, actionId?: string) {
  const query = actionId
    ? and(
        eq(smsConversationsTable.phoneNumber, phoneNumber),
        eq(smsConversationsTable.actionId, actionId),
        eq(smsConversationsTable.status, "awaiting_response"),
      )
    : and(
        eq(smsConversationsTable.phoneNumber, phoneNumber),
        eq(smsConversationsTable.status, "awaiting_response"),
      )

  return await db.query.smsConversationsTable.findFirst({
    where: query,
    orderBy: (table, { desc }) => [desc(table.createdAt)],
  })
}

export async function timeoutExpiredConversations(): Promise<number> {
  const now = new Date()

  const result = await db
    .update(smsConversationsTable)
    .set({ status: "timed_out", updatedAt: now })
    .where(
      and(
        eq(smsConversationsTable.status, "awaiting_response"),
        lt(smsConversationsTable.expiresAt, now),
      ),
    )
    .returning()

  logger.info(`Timed out ${result.length} expired SMS conversations`)
  return result.length
}
