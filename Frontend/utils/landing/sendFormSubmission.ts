import { getPrivateEnv } from "../getPrivateEnv"

export interface LandingContactData {
  id: string
  firstName: string
  lastName: string
  email: string
  companyName: string
  jobTitle: string
  note: string
  createdAt: Date
}

export const sendFormSubmission = async (contactData: LandingContactData) => {
  // Log that the function was called
  console.log(
    "sendFormSubmission called with contact:",
    contactData.id,
    contactData.email
  )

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

    console.log("Contact data:", {
      name: `${contactData.firstName} ${contactData.lastName}`,
      email: contactData.email,
      company: contactData.companyName,
      jobTitle: contactData.jobTitle,
    })

    // Create a Slack message for the form submission
    const message = {
      text: `New landing page form submission: ${contactData.firstName} ${contactData.lastName} from ${contactData.companyName}`,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: "📋 New Landing Page Form Submission!",
            emoji: true,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Name:*\n${contactData.firstName} ${contactData.lastName}`,
            },
            {
              type: "mrkdwn",
              text: `*Email:*\n${contactData.email}`,
            },
          ],
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Company:*\n${contactData.companyName}`,
            },
            {
              type: "mrkdwn",
              text: `*Job Title:*\n${contactData.jobTitle}`,
            },
          ],
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Note:*\n${contactData.note}`,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Contact ID:*\n\`${contactData.id}\``,
            },
            {
              type: "mrkdwn",
              text: `*Submission Date:*\n<!date^${Math.floor(contactData.createdAt.getTime() / 1000)}^{date_pretty} at {time}|${contactData.createdAt.toISOString()}>`,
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
            text: `New landing page form submission: ${contactData.firstName} ${contactData.lastName} from ${contactData.companyName} (${contactData.email})`,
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
