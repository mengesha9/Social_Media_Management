import { WebClient } from "@slack/web-api"
import { InvitationData } from "../types/slack-invitation"
import logger from "@squib/logger"

export class SlackApiService {
  private slackClient: WebClient

  constructor(slackToken: string) {
    this.slackClient = new WebClient(slackToken)
  }

  async createOrGetChannel(channelName: string): Promise<string> {
    try {
      // Try to create the channel
      const createResult = await this.slackClient.conversations.create({
        name: channelName,
        is_private: true, // Private channel for security
      })

      if (!createResult.ok || !createResult.channel?.id) {
        throw new Error(`Failed to create channel: ${createResult.error}`)
      }

      logger.info("Created Slack channel", {
        channelId: createResult.channel.id,
        channelName,
      })

      return createResult.channel.id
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

        if (existingChannel && existingChannel.id) {
          return existingChannel.id
        } else {
          throw new Error("Channel name taken but cannot find existing channel")
        }
      } else {
        throw createError
      }
    }
  }

  async inviteUserToChannel(channelId: string, data: InvitationData) {
    if (data.email) {
      const inviteResult = await this.slackClient.conversations.inviteShared({
        channel: channelId,
        emails: [data.email],
        external_limited: true, // Limit external user permissions
      })

      if (!inviteResult.ok) {
        throw new Error(`Failed to send Slack Connect invitation: ${inviteResult.error}`)
      }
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
        slackUserId: data.slackUserId,
      })
    }
  }

  async addUsersToChannel(channelId: string, users: Array<{ email?: string; slackUserId?: string }>) {
    const invitePromises = users.map(async (user) => {
      try {
        if (user.email) {
          const result = await this.slackClient.conversations.inviteShared({
            channel: channelId,
            emails: [user.email],
            external_limited: true,
          })

          if (!result.ok) {
            logger.warn(`Failed to add user by email: ${user.email}`, result.error)
          } else {
            logger.info(`Added user to channel by email`, {
              channelId,
              email: user.email,
            })
          }
        } else if (user.slackUserId) {
          const result = await this.slackClient.conversations.invite({
            channel: channelId,
            users: user.slackUserId,
          })

          if (!result.ok) {
            logger.warn(`Failed to add user by Slack ID: ${user.slackUserId}`, result.error)
          }
        }
      } catch (error) {
        logger.error(`Failed to add user to channel`, {
          channelId,
          user,
          error,
        })
      }
    })

    await Promise.all(invitePromises)
  }

  async sendChannelMessage(channelId: string, message: string) {
    try {
      const result = await this.slackClient.chat.postMessage({
        channel: channelId,
        text: message,
      })

      if (!result.ok) {
        throw new Error(`Failed to send message: ${result.error}`)
      }

    } catch (error) {
      logger.error("Failed to send channel message:", {
        channelId,
        message,
        error,
      })
      throw error
    }
  }

  parseSlackError(error: unknown): string {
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