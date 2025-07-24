import { WebClient } from "@slack/web-api"
import { eq, db, slackConnectInvitationsTable } from "@squib/db"
import { InvitationData, InvitationResult, SlackConnectConfig } from "./types/slack-invitation"
import { INVITATION_ERRORS } from "./constants/invitation-errors"
import logger from "@squib/logger"

export class SlackInvitationService {
  private slackClient: WebClient

  constructor(config: SlackConnectConfig) {
    if (!config.slackToken) {
      throw new Error(INVITATION_ERRORS.MISSING_SLACK_TOKEN)
    }
    this.slackClient = new WebClient(config.slackToken)
  }

  async sendInvitation(userId: string, data: InvitationData): Promise<InvitationResult> {
    try {
      logger.info("Sending Slack Connect invitation", {
        userId,
        email: data.email,
        slackUserId: data.slackUserId,
        invitationType: data.email ? "email" : "slack_id",
      })

      // Record invitation in database
      const [invitation] = await db
        .insert(slackConnectInvitationsTable)
        .values({
          userId,
          email: data.email,
          slackUserId: data.slackUserId,
          invitationType: data.email ? "email" : "slack_id",
          status: "pending",
        })
        .returning()

      try {
        // For now, we'll simulate sending the invitation
        // In a real implementation, you would use the Slack API to send the invitation
        // Example: await this.slackClient.admin.invitations.send({ email: data.email })

        logger.info("Slack Connect invitation request recorded", {
          invitationId: invitation.id,
          userId,
          type: data.email ? "email" : "slack_id",
        })

        // Update invitation status to sent
        await db
          .update(slackConnectInvitationsTable)
          .set({
            status: "sent",
            sentAt: new Date(),
          })
          .where(eq(slackConnectInvitationsTable.id, invitation.id))

        return {
          success: true,
          invitationId: invitation.id,
        }
      } catch (slackError) {
        const errorMessage =
          slackError instanceof Error ? slackError.message : "Unknown Slack API error"

        // Update invitation status to failed
        await db
          .update(slackConnectInvitationsTable)
          .set({
            status: "failed",
            errorMessage,
          })
          .where(eq(slackConnectInvitationsTable.id, invitation.id))

        logger.error("Failed to send Slack invitation:", {
          invitationId: invitation.id,
          error: errorMessage,
        })

        return {
          success: false,
          error: "Failed to send Slack invitation",
          invitationId: invitation.id,
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error("Failed to process Slack invitation:", errorMessage)

      return {
        success: false,
        error: "Failed to process invitation request",
      }
    }
  }

  async getInvitationStatus(
    invitationId: string,
  ): Promise<{ status: string; error?: string } | null> {
    try {
      const invitation = await db.query.slackConnectInvitationsTable.findFirst({
        where: eq(slackConnectInvitationsTable.id, invitationId),
      })

      if (!invitation) {
        return null
      }

      return {
        status: invitation.status,
        error: invitation.errorMessage || undefined,
      }
    } catch (error) {
      logger.error("Failed to get invitation status:", error)
      return null
    }
  }
}
