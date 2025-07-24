import { WebClient } from "@slack/web-api"
import { eq, db, slackConnectInvitationsTable } from "@squib/db"
import {
  InvitationData,
  InvitationResult,
  SlackConnectConfig,
  UserInfo,
} from "./types/slack-invitation"
import { INVITATION_ERRORS } from "./constants/invitation-errors"
import logger from "@squib/logger"

export class SlackInvitationService {
  private slackClient: WebClient
  private workspaceId: string

  constructor(config: SlackConnectConfig) {
    if (!config.slackToken) {
      throw new Error(INVITATION_ERRORS.MISSING_SLACK_TOKEN)
    }
    if (!config.workspaceId) {
      throw new Error("Slack workspace ID is required")
    }
    this.slackClient = new WebClient(config.slackToken)
    this.workspaceId = config.workspaceId
  }

  async sendInvitation(userId: string, data: InvitationData): Promise<InvitationResult> {
    try {
      // Get user information for channel naming
      const userInfo = await this.getUserInfo(userId)
      if (!userInfo) {
        return {
          success: false,
          error: "User not found",
        }
      }

      // Check for existing recent invitation to prevent spam
      const existingInvitation = await this.checkRecentInvitation(userId, data)
      if (existingInvitation) {
        logger.warn("Recent invitation found, blocking duplicate request", {
          userId,
          existingInvitationId: existingInvitation.id,
        })
        return {
          success: false,
          error: INVITATION_ERRORS.ALREADY_INVITED,
        }
      }

      // Check rate limiting
      const rateLimitCheck = await this.checkRateLimit(userId)
      if (!rateLimitCheck.allowed) {
        logger.warn("Rate limit exceeded for user", {
          userId,
          remainingTime: rateLimitCheck.remainingTime,
        })
        return {
          success: false,
          error: INVITATION_ERRORS.RATE_LIMIT_EXCEEDED,
        }
      }

      // Generate channel name
      const channelName = this.generateChannelName(userInfo)

      // Record invitation in database
      const [invitation] = await db
        .insert(slackConnectInvitationsTable)
        .values({
          userId,
          email: data.email,
          slackUserId: data.slackUserId,
          invitationType: data.email ? "email" : "slack_id",
          status: "pending",
          metadata: {
            userAgent: "squib-platform",
            timestamp: new Date().toISOString(),
            channelName,
            userName: userInfo.firstName || userInfo.fullName,
          },
        })
        .returning()

      try {
        // Send Slack Connect invitation
        await this.sendSlackConnectInvitation(data, channelName)

        logger.info("Slack Connect invitation sent successfully", {
          invitationId: invitation.id,
          userId,
          channelName,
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
          channelName,
        }
      } catch (slackError) {
        const errorMessage = this.parseSlackError(slackError)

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
          slackError,
        })

        return {
          success: false,
          error: INVITATION_ERRORS.INVITATION_FAILED,
          invitationId: invitation.id,
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      logger.error("Failed to process Slack invitation:", {
        userId,
        error: errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
      })

      return {
        success: false,
        error: INVITATION_ERRORS.INTERNAL_ERROR,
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

  private async checkRecentInvitation(userId: string, data: InvitationData) {
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

      const recentInvitation = await db.query.slackConnectInvitationsTable.findFirst({
        where: (table, { and, eq, gte, or }) =>
          and(
            eq(table.userId, userId),
            gte(table.createdAt, twentyFourHoursAgo),
            or(
              data.email ? eq(table.email, data.email) : undefined,
              data.slackUserId ? eq(table.slackUserId, data.slackUserId) : undefined,
            ),
          ),
      })

      return recentInvitation
    } catch (error) {
      logger.error("Failed to check recent invitations:", error)
      return null
    }
  }

  private async checkRateLimit(
    userId: string,
  ): Promise<{ allowed: boolean; remainingTime?: number }> {
    try {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

      const invitationsToday = await db.query.slackConnectInvitationsTable.findMany({
        where: (table, { and, eq, gte }) =>
          and(eq(table.userId, userId), gte(table.createdAt, oneDayAgo)),
      })

      const maxInvitationsPerDay = 5

      if (invitationsToday.length >= maxInvitationsPerDay) {
        const oldestInvitation = invitationsToday[0]
        const remainingTime = oldestInvitation.createdAt
          ? new Date(oldestInvitation.createdAt.getTime() + 24 * 60 * 60 * 1000).getTime() -
            Date.now()
          : 0

        return {
          allowed: false,
          remainingTime: Math.max(0, remainingTime),
        }
      }

      return { allowed: true }
    } catch (error) {
      logger.error("Failed to check rate limit:", error)
      return { allowed: true }
    }
  }

  private async getUserInfo(userId: string): Promise<UserInfo | null> {
    try {
      const user = await db.query.usersTable.findFirst({
        where: (table, { eq }) => eq(table.id, userId),
        columns: {
          id: true,
          fullName: true,
          email: true,
        },
      })

      if (!user) {
        return null
      }

      // Extract first name from full name
      const firstName = user.fullName?.split(" ")[0]?.toLowerCase()

      return {
        id: user.id,
        firstName,
        fullName: user.fullName,
        email: user.email,
      }
    } catch (error) {
      logger.error("Failed to get user info:", error)
      return null
    }
  }

  private generateChannelName(userInfo: UserInfo): string {
    const firstName = userInfo.firstName || "user"
    // Sanitize channel name for Slack (lowercase, no spaces, alphanumeric + hyphens)
    const sanitizedName = firstName.replace(/[^a-z0-9]/g, "").substring(0, 15)
    return `slack-${sanitizedName}`
  }

  private async sendSlackConnectInvitation(
    data: InvitationData,
    channelName: string,
  ): Promise<void> {
    try {
      // For Slack Connect, we use conversations.inviteShared
      // First, create or get the channel
      let channelId: string

      try {
        // Try to create the channel

        logger.info("Creating Slack channel", {
          channelName,
        })

        const auth = await this.slackClient.auth.test()
        console.log("auth.test →", auth)

        // Create the channel
        const createResult = await this.slackClient.conversations.create({
          name: channelName,
          is_private: true, // Private channel for security
        })

        if (!createResult.ok || !createResult.channel?.id) {
          throw new Error(`Failed to create channel: ${createResult.error}`)
        }

        channelId = createResult.channel.id

        logger.info("Created Slack channel", {
          channelId,
          channelName,
        })
      } catch (createError: any) {
        if (createError.message?.includes("name_taken")) {
          // Channel already exists, get its ID
          const listResult = await this.slackClient.conversations.list({
            types: "private_channel",
            limit: 1000,
          })

          const existingChannel = listResult.channels?.find(
            (channel: any) => channel.name === channelName,
          )

          if (existingChannel) {
            channelId = existingChannel.id
            logger.info("Using existing Slack channel", {
              channelId,
              channelName,
            })
          } else {
            throw new Error("Channel name taken but cannot find existing channel")
          }
        } else {
          throw createError
        }
      }

      // Send Slack Connect invitation
      if (data.email) {
        const inviteResult = await this.slackClient.conversations.inviteShared({
          channel: channelId,
          emails: [data.email],
          external_limited: true, // Limit external user permissions
        })

        if (!inviteResult.ok) {
          throw new Error(`Failed to send Slack Connect invitation: ${inviteResult.error}`)
        }

        logger.info("Sent Slack Connect invitation via email", {
          channelId,
          channelName,
          email: data.email,
        })
      } else if (data.slackUserId) {
        // For Slack user ID, use a different approach - invite to shared channel
        const inviteResult = await this.slackClient.conversations.invite({
          channel: channelId,
          users: data.slackUserId,
        })

        if (!inviteResult.ok) {
          throw new Error(`Failed to invite Slack user: ${inviteResult.error}`)
        }

        logger.info("Invited Slack user to channel", {
          channelId,
          channelName,
          slackUserId: data.slackUserId,
        })
      }
    } catch (error) {
      logger.error("Failed to send Slack Connect invitation:", error)
      throw error
    }
  }

  private parseSlackError(error: unknown): string {
    if (error instanceof Error) {
      if (error.message.includes("invalid_auth")) {
        return "Invalid Slack authentication token"
      }
      if (error.message.includes("rate_limited")) {
        return "Slack API rate limit exceeded"
      }
      if (error.message.includes("invalid_email")) {
        return "Invalid email address provided"
      }
      if (error.message.includes("already_invited")) {
        return "User has already been invited"
      }
      if (error.message.includes("channel_not_found")) {
        return "Slack channel not found"
      }
      if (error.message.includes("user_not_found")) {
        return "Slack user not found"
      }
      if (error.message.includes("cant_invite_self")) {
        return "Cannot invite yourself"
      }
      if (error.message.includes("already_in_channel")) {
        return "User is already in the channel"
      }
      return error.message
    }
    return "Unknown Slack API error"
  }
}
