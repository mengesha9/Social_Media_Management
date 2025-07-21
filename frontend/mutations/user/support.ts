"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"

export async function createSupportMessage(message: string, supportType: string) {
  const supabase = await createClient()
  const { data, error } = await getUserInfo()
  if (error) {
    return { error: "Failed to get user info" }
  }

  const insert = await supabase
    .from("support")
    .insert({ message, user_id: data?.id, support_type: supportType })

  sendSlackSupportMessage(message, supportType)

  return { error: insert.error, data: insert.data }
}

async function sendSlackSupportMessage(message: string, supportType: string) {
  try {
    const { getPrivateEnv } = await import("@/utils/getPrivateEnv")
    const webhookUrl = getPrivateEnv("SLACK_SUPPORT_WEBHOOK_URL")
    if (!webhookUrl) {
      console.error("SLACK_SUPPORT_WEBHOOK_URL environment variable is required")
      return
    }

    // Compose Slack message blocks for rich formatting
    const blocks = [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: "🛟 New Platform Support Message!",
          emoji: true,
        },
      },
      {
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*Support Type:*\n${supportType}`,
          },
          {
            type: "mrkdwn",
            text: `*Message:*\n${message}`,
          },
        ],
      },
    ]

    // Get user info for context
    const { data, error } = await getUserInfo()
    if (data) {
      blocks.push({
        type: "section",
        fields: [
          {
            type: "mrkdwn",
            text: `*User Email:*\n${data.email}`,
          },
          {
            type: "mrkdwn",
            text: `*User ID:*\n\`${data.id}\``,
          },
        ],
      })
    }

    const slackMessage = {
      text: `New support message: ${supportType} - ${message}`,
      blocks,
    }

    // Send to Slack
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slackMessage),
    })

    if (!response.ok) {
      // Fallback to simple message
      const fallback = {
        text: `New support message from ${data?.email || "unknown user"} (ID: ${data?.id || "unknown"}):\nType: ${supportType}\nMessage: ${message}`,
      }
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fallback),
      })
    }
  } catch (err) {
    console.error("Error sending Slack support message:", err)
  }
}
