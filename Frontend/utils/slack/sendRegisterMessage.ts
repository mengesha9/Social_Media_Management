import { User } from "@supabase/supabase-js"
import { getPrivateEnv } from "../getPrivateEnv"

export const sendRegisterMessage = async (user: User) => {
  // Log that the function was called
  console.log("sendRegisterMessage called with user:", user.id, user.email)

  try {
    // Use incoming webhook URL instead of bot token
    const webhookUrl = getPrivateEnv("SLACK_WEBHOOK_URL")

    // Debug environment variables
    console.log("Slack config - Webhook URL exists:", !!webhookUrl)

    if (!webhookUrl) {
      console.error(
        "Slack configuration missing: SLACK_WEBHOOK_URL is required"
      )
      return
    }

    // Format user metadata for display
    const { email, full_name, timezone, stripe_customer_id } =
      user.user_metadata || {}
    console.log("User metadata:", {
      email,
      full_name,
      timezone,
      hasStripeId: !!stripe_customer_id,
    })

    // Create a simplified message for webhook
    const message = {
      text: `New user signup: ${full_name || "Unknown"} (${email || user.email})`,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: "🎉 New User Signup!",
            emoji: true,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Name:*\n${full_name || "Not provided"}`,
            },
            {
              type: "mrkdwn",
              text: `*Email:*\n${email || user.email}`,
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
              text: `*Timezone:*\n${timezone || "Unknown"}`,
            },
          ],
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Stripe ID:*\n${stripe_customer_id ? `\`${stripe_customer_id}\`` : "Not created"}`,
            },
            {
              type: "mrkdwn",
              text: `*Signup Date:*\n<!date^${Math.floor(Date.now() / 1000)}^{date_pretty} at {time}|${new Date().toISOString()}>`,
            },
          ],
        },
      ],
    }

    console.log("Sending message to Slack webhook...")

    // Send message to Slack webhook
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    })

    // Check response
    if (response.ok) {
      console.log("✅ Slack webhook message sent successfully!")
    } else {
      const responseText = await response.text()
      console.error("Webhook response:", response.status, responseText)

      // Try with a simpler message if the rich format fails
      if (response.status !== 200) {
        console.log("Attempting fallback simple message...")
        const fallbackResponse = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: `New user signup: ${full_name || "Unknown"} (${email || user.email})`,
          }),
        })

        if (fallbackResponse.ok) {
          console.log("✅ Fallback message sent successfully!")
        } else {
          console.error(
            "Fallback message also failed:",
            await fallbackResponse.text()
          )
        }
      }
    }
  } catch (error) {
    // Log the full error
    console.error("Error sending Slack notification:", error)

    // If it's a network error, log more details
    if (error instanceof Error) {
      console.error("Error name:", error.name)
      console.error("Error message:", error.message)
      console.error("Error stack:", error.stack)
    }
  }
}
