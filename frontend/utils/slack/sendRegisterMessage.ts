/**
 * Slack Registration Notification Utility
 *
 * This file handles sending Slack notifications when new users register.
 * It uses Slack webhooks to send formatted messages with user details
 * to a designated channel for team awareness and monitoring.
 *
 * Features:
 * - Rich message formatting with user metadata
 * - Fallback to simple messages if rich formatting fails
 * - Comprehensive error handling and logging
 * - Environment-aware execution (production only)
 * - Non-blocking operation that won't break registration flow
 *
 * @author Squib Labs
 * @since 1.0.0
 */

import { User } from "@supabase/supabase-js"
import { getPrivateEnv } from "../getPrivateEnv"

/**
 * User metadata extracted from Supabase user object
 */
interface UserMetadata {
  email?: string
  full_name?: string
  timezone?: string
  stripe_customer_id?: string
}

/**
 * Slack message block structure for rich formatting
 */
interface SlackMessage {
  text: string
  blocks: Array<{
    type: string
    text?: {
      type: string
      text: string
      emoji?: boolean
    }
    fields?: Array<{
      type: string
      text: string
    }>
  }>
}

/**
 * HTTP headers for Slack webhook requests
 */
const SLACK_HEADERS = {
  "Content-Type": "application/json",
} as const

/**
 * Extracts and validates user metadata from Supabase user object
 */
function extractUserMetadata(user: User): UserMetadata {
  const metadata = user.user_metadata || {}

  return {
    email: metadata.email,
    full_name: metadata.full_name,
    timezone: metadata.timezone,
    stripe_customer_id: metadata.stripe_customer_id,
  }
}

/**
 * Creates the Slack message header block
 */
function createHeaderBlock() {
  return {
    type: "header",
    text: {
      type: "plain_text",
      text: "🎉 New User Signup!",
      emoji: true,
    },
  }
}

/**
 * Creates user information section blocks
 */
function createUserInfoBlocks(user: User, metadata: UserMetadata) {
  return [
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Name:*\n${metadata.full_name || "Not provided"}`,
        },
        {
          type: "mrkdwn",
          text: `*Email:*\n${metadata.email || user.email}`,
        },
      ],
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*User ID:*\n\`${user.id}\``,
        },
        {
          type: "mrkdwn",
          text: `*Timezone:*\n${metadata.timezone || "Unknown"}`,
        },
      ],
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Stripe ID:*\n${
            metadata.stripe_customer_id
              ? `\`${metadata.stripe_customer_id}\``
              : "Not created"
          }`,
        },
        {
          type: "mrkdwn",
          text: `*Signup Date:*\n<!date^${Math.floor(Date.now() / 1000)}^{date_pretty} at {time}|${new Date().toISOString()}>`,
        },
      ],
    },
  ]
}

/**
 * Builds the complete Slack message with rich formatting
 */
function buildSlackMessage(user: User, metadata: UserMetadata): SlackMessage {
  const displayName = metadata.full_name || "Unknown"
  const displayEmail = metadata.email || user.email

  return {
    text: `New user signup: ${displayName} (${displayEmail})`,
    blocks: [createHeaderBlock(), ...createUserInfoBlocks(user, metadata)],
  }
}

/**
 * Creates a simple fallback message for when rich formatting fails
 */
function createFallbackMessage(
  user: User,
  metadata: UserMetadata
): { text: string } {
  const displayName = metadata.full_name || "Unknown"
  const displayEmail = metadata.email || user.email

  return {
    text: `New user signup: ${displayName} (${displayEmail})`,
  }
}

/**
 * Sends a message to Slack webhook with error handling
 */
async function sendWebhookMessage(
  webhookUrl: string,
  message: SlackMessage | { text: string }
): Promise<{ success: boolean; error?: string }> {
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: SLACK_HEADERS,
      body: JSON.stringify(message),
    })

    if (response.ok) {
      return { success: true }
    }

    const responseText = await response.text()
    return {
      success: false,
      error: `HTTP ${response.status}: ${responseText}`,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}

/**
 * Attempts to send rich message with fallback to simple message
 */
async function sendMessageWithFallback(
  webhookUrl: string,
  user: User,
  metadata: UserMetadata
): Promise<void> {
  // Try sending rich message first
  const richMessage = buildSlackMessage(user, metadata)
  console.log("Sending rich message to Slack webhook...")

  const richResult = await sendWebhookMessage(webhookUrl, richMessage)

  if (richResult.success) {
    console.log("✅ Rich Slack message sent successfully!")
    return
  }

  console.error("Rich message failed:", richResult.error)

  // Fallback to simple message
  console.log("Attempting fallback simple message...")
  const fallbackMessage = createFallbackMessage(user, metadata)

  const fallbackResult = await sendWebhookMessage(webhookUrl, fallbackMessage)

  if (fallbackResult.success) {
    console.log("✅ Fallback message sent successfully!")
  } else {
    console.error("Fallback message also failed:", fallbackResult.error)
    throw new Error(
      `Both rich and fallback messages failed: ${fallbackResult.error}`
    )
  }
}

/**
 * Validates Slack configuration and returns webhook URL
 */
function validateSlackConfig(): { webhookUrl: string | null; error?: string } {
  const webhookUrl = getPrivateEnv("SLACK_WEBHOOK_URL")

  if (!webhookUrl) {
    return {
      webhookUrl: null,
      error: "SLACK_WEBHOOK_URL environment variable is required",
    }
  }

  return { webhookUrl }
}

/**
 * Logs user information for debugging purposes
 */
function logUserInfo(user: User, metadata: UserMetadata): void {
  console.log("sendRegisterMessage called with user:", user.id, user.email)
  console.log("User metadata:", {
    email: metadata.email,
    full_name: metadata.full_name,
    timezone: metadata.timezone,
    hasStripeId: !!metadata.stripe_customer_id,
  })
}

/**
 * Send Slack Registration Notification
 *
 * Sends a formatted Slack message to notify the team of new user registrations.
 * Uses webhook integration for reliable delivery and includes comprehensive user
 * information for team awareness and monitoring purposes.
 *
 * This function is designed to be non-blocking - any errors will be logged
 * but won't interrupt the registration flow.
 *
 * @param user - The Supabase user object containing registration details
 * @throws Will log errors but not throw to avoid breaking registration flow
 */
export const sendRegisterMessage = async (user: User): Promise<void> => {
  try {
    // Extract user metadata
    const metadata = extractUserMetadata(user)

    // Log user information for debugging
    logUserInfo(user, metadata)

    // Validate Slack configuration
    const { webhookUrl, error: configError } = validateSlackConfig()

    if (!webhookUrl || configError) {
      console.error("Slack configuration missing:", configError)
      return
    }

    console.log("Slack config validated - Webhook URL exists:", !!webhookUrl)

    // Send message with fallback handling
    await sendMessageWithFallback(webhookUrl, user, metadata)
  } catch (error) {
    // Comprehensive error logging
    console.error("Error sending Slack notification:", error)

    if (error instanceof Error) {
      console.error("Error details:", {
        name: error.name,
        message: error.message,
        stack: error.stack,
      })
    }

    // Don't throw - we want registration to continue even if Slack fails
  }
}
