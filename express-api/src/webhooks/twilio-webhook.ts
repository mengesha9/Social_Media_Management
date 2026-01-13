import { actionsTable, agentsTable, db, eq, smsConversationsTable } from "@squib/db"
import { logger } from "@squib/logger"
import express, { Request, Response } from "express"
import {
  formatApprovalConfirmation,
  formatLinkMessage,
  formatRegenerationMessage,
  formatRejectionConfirmation,
  formatRejectionReasonPrompt,
} from "../sms/message-formatter"
import { parseSMSResponse } from "../sms/response-handler"
import { smsService } from "../sms/sms-service"
import { findActiveConversation, logSMS } from "../sms/sms-utils"

export const twilioWebhookRouter = express.Router()

twilioWebhookRouter.post("/sms/webhook", async (req: Request, res: Response) => {
  try {
    const { MessageSid, From, To, Body } = req.body

    if (!MessageSid || !From || !Body) {
      logger.warn("Invalid webhook payload", { body: req.body })
      return res.status(400).send("Invalid payload")
    }

    logger.info("Received SMS webhook", { from: From, body: Body })

    const conversation = await findActiveConversation(From)

    if (!conversation) {
      logger.warn("No active conversation found", { from: From })
      await logSMS({
        direction: "inbound",
        fromNumber: From,
        toNumber: To,
        messageBody: Body,
        status: "received",
        twilioMessageSid: MessageSid,
      })

      await smsService.sendConfirmation(
        From,
        "No active action found. Please check the app for pending actions.",
      )
      return res.status(200).send("OK")
    }

    await logSMS({
      direction: "inbound",
      fromNumber: From,
      toNumber: To,
      messageBody: Body,
      status: "received",
      twilioMessageSid: MessageSid,
      actionId: conversation.actionId,
      agentId: conversation.agentId,
      conversationId: conversation.id,
    })

    if (conversation.awaitingRejectionReason) {
      await handleRejectionReason(conversation.id, conversation.actionId, Body, From)
      return res.status(200).send("OK")
    }

    const response = parseSMSResponse(Body)

    switch (response.type) {
      case "approve":
        await handleApproval(conversation.id, conversation.actionId, From)
        break

      case "reject":
        if (response.rejectionReason) {
          await handleRejection(
            conversation.id,
            conversation.actionId,
            response.rejectionReason,
            From,
          )
        } else {
          await handleRejectionWithoutReason(conversation.id, From)
        }
        break

      case "regenerate":
        await handleRegenerate(conversation.id, conversation.actionId, conversation.agentId, From)
        break

      case "link":
        await handleLinkRequest(conversation.actionId, From, conversation.id)
        break

      default:
        await smsService.sendConfirmation(
          From,
          "Invalid response. Reply with: Y (approve), N <reason> (reject), R (regenerate), or L (link)",
          conversation.id,
        )
    }

    res.status(200).send("OK")
  } catch (error) {
    logger.error("Error processing SMS webhook", { error })
    res.status(500).send("Internal error")
  }
})

async function handleApproval(conversationId: string, actionId: string, phoneNumber: string) {
  const action = await db.query.actionsTable.findFirst({
    where: eq(actionsTable.id, actionId),
  })

  if (!action) {
    logger.error("Action not found", { actionId })
    return
  }

  await db
    .update(actionsTable)
    .set({ status: "approved", updatedAt: new Date() })
    .where(eq(actionsTable.id, actionId))

  await db
    .update(smsConversationsTable)
    .set({
      status: "completed",
      userResponse: "approve",
      respondedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(smsConversationsTable.id, conversationId))

  const confirmationMessage = formatApprovalConfirmation(action.type)
  await smsService.sendConfirmation(phoneNumber, confirmationMessage, conversationId)

  logger.info("Action approved via SMS", { actionId, phoneNumber })
}

async function handleRejection(
  conversationId: string,
  actionId: string,
  reason: string,
  phoneNumber: string,
) {
  const action = await db.query.actionsTable.findFirst({
    where: eq(actionsTable.id, actionId),
  })

  if (!action) {
    logger.error("Action not found", { actionId })
    return
  }

  await db
    .update(actionsTable)
    .set({
      status: "rejected",
      rejectionReason: reason,
      updatedAt: new Date(),
    })
    .where(eq(actionsTable.id, actionId))

  await db
    .update(smsConversationsTable)
    .set({
      status: "completed",
      userResponse: "reject",
      rejectionReason: reason,
      respondedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(smsConversationsTable.id, conversationId))

  const confirmationMessage = formatRejectionConfirmation(action.type)
  await smsService.sendConfirmation(phoneNumber, confirmationMessage, conversationId)

  logger.info("Action rejected via SMS", { actionId, phoneNumber, reason })
}

async function handleRejectionWithoutReason(conversationId: string, phoneNumber: string) {
  await db
    .update(smsConversationsTable)
    .set({
      awaitingRejectionReason: true,
      updatedAt: new Date(),
    })
    .where(eq(smsConversationsTable.id, conversationId))

  const promptMessage = formatRejectionReasonPrompt()
  await smsService.sendConfirmation(phoneNumber, promptMessage, conversationId)

  logger.info("Requested rejection reason", { conversationId, phoneNumber })
}

async function handleRejectionReason(
  conversationId: string,
  actionId: string,
  reason: string,
  phoneNumber: string,
) {
  await handleRejection(conversationId, actionId, reason, phoneNumber)

  await db
    .update(smsConversationsTable)
    .set({
      awaitingRejectionReason: false,
      updatedAt: new Date(),
    })
    .where(eq(smsConversationsTable.id, conversationId))
}

async function handleRegenerate(
  conversationId: string,
  actionId: string,
  agentId: string,
  phoneNumber: string,
) {
  try {
    const sigmaUrl = process.env.SIGMA_URL || "http://localhost:3000"
    const sigmaSecret = process.env.SIGMA_SECRET

    const response = await fetch(`${sigmaUrl}/actions/regenerate/${actionId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sigma-Secret": sigmaSecret || "",
      },
    })

    if (!response.ok) {
      throw new Error("Failed to regenerate action")
    }

    const regeneratedAction = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, actionId),
    })

    if (!regeneratedAction) {
      throw new Error("Regenerated action not found")
    }

    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    await db
      .update(smsConversationsTable)
      .set({
        lastMessageSent: formatRegenerationMessage(regeneratedAction, agent?.name || "Agent"),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        updatedAt: new Date(),
      })
      .where(eq(smsConversationsTable.id, conversationId))

    const regenerationMessage = formatRegenerationMessage(regeneratedAction, agent?.name || "Agent")
    await smsService.sendConfirmation(phoneNumber, regenerationMessage, conversationId)

    logger.info("Action regenerated via SMS", { actionId, phoneNumber })
  } catch (error) {
    logger.error("Failed to regenerate action", { error, actionId })
    await smsService.sendConfirmation(
      phoneNumber,
      "Failed to regenerate action. Please try again or use the web app.",
      conversationId,
    )
  }
}

async function handleLinkRequest(actionId: string, phoneNumber: string, conversationId: string) {
  const linkMessage = formatLinkMessage(actionId)
  await smsService.sendConfirmation(phoneNumber, linkMessage, conversationId)

  logger.info("Link sent via SMS", { actionId, phoneNumber })
}
