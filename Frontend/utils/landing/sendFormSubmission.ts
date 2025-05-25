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
  try {
    // Use incoming webhook URL instead of bot token
    const webhookUrl = getPrivateEnv("SLACK_WEBHOOK_URL_SIGNUP")

    if (!webhookUrl) {
      // Slack configuration missing: SLACK_WEBHOOK_URL is required
      return
    }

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

    // Send message to Slack webhook
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(message),
    })

    if (!response.ok) {
      const responseText = await response.text()

      // fallback if rich format fails
      if (response.status !== 200) {
        const fallbackResponse = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: `New landing page form submission: ${contactData.firstName} ${contactData.lastName} from ${contactData.companyName} (${contactData.email})`,
          }),
        })
      }
    }
  } catch (error) {
    // Error handling without logging
  }
}
