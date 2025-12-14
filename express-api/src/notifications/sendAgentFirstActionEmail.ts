import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  sentNotificationsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface AgentFirstActionEmailData {
  email: string
  fullName: string
  agentName: string
  actionType: string
  postContent?: string
  agentId: string
  userId: string
}

export async function sendAgentFirstActionEmail(
  userId: string,
  agentId: string,
  actionId: string,
  forceResend: boolean = false,
) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendAgentFirstActionEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Check if notification already sent
    const alreadySent = await db.query.sentNotificationsTable.findFirst({
      where: and(
        eq(sentNotificationsTable.userId, userId),
        eq(sentNotificationsTable.agentId, agentId),
        eq(sentNotificationsTable.type, "first_action"),
      ),
    })

    if (alreadySent && !forceResend) {
      logger.info(
        `[sendAgentFirstActionEmail] Notification already sent for user ${userId} agent ${agentId}`,
      )
      return { success: true, alreadySent: true }
    }

    // Get user, agent, and action info
    const [user, agent] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      }),
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
      }),
    ])

    if (!user || !agent) {
      logger.error("[sendAgentFirstActionEmail] User or agent not found")
      return { success: false, error: "Required data not found" }
    }

    // Check email preferences
    const emailPrefs = (user.emailPreferences as any) || { first_action: true }
    if (!emailPrefs.first_action && !forceResend) {
      logger.info(
        `[sendAgentFirstActionEmail] Skipping user ${userId} - opted out of first action notifications`,
      )
      return { success: true, message: "User opted out of first action notifications" }
    }

    // Try to get the action, but allow for test scenarios where it might not exist
    let action = null
    let postContent = ""
    let actionType = "post"

    try {
      action = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (action) {
        const actionData = action.data as any
        postContent = actionData?.text || actionData?.content || ""
        actionType = action.type
      }
    } catch (error) {
      // For testing, we'll use mock data if action doesn't exist
      logger.info(`[sendAgentFirstActionEmail] Action ${actionId} not found, using test data`)
      postContent = "This is your agent's first post! 🎉"
      actionType = "post"
    }

    const emailData: AgentFirstActionEmailData = {
      email: user.email,
      fullName: formatFirstName(user.fullName),
      agentName: agent.name,
      actionType: actionType,
      postContent: postContent.substring(0, 280), // Twitter-like preview
      agentId,
      userId,
    }

    const subject = `🎉 ${escape(emailData.agentName)} just made their first post!`
    const htmlContent = getAgentFirstActionEmailHtml(emailData)

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: emailData.email, name: emailData.fullName }],
            subject: subject,
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Squib Labs",
        },
        content: [
          {
            type: "text/html",
            value: htmlContent,
          },
        ],
      }),
    })

    if (!response.ok) {
      logger.error(`[sendAgentFirstActionEmail] Failed to send email: ${response.statusText}`)
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    // Record that notification was sent (skip if force resend to avoid duplicate key error)
    if (!alreadySent || !forceResend) {
      await db.insert(sentNotificationsTable).values({
        userId,
        agentId,
        type: "first_action",
        metadata: {
          actionId,
          actionType: actionType,
          sentAt: new Date().toISOString(),
        },
      })
    }

    logger.info(`[sendAgentFirstActionEmail] Email sent successfully to ${user.email}`)
    return { success: true }
  } catch (error) {
    logger.error("[sendAgentFirstActionEmail] Error:", error)
    return { success: false, error: "Failed to send notification email" }
  }
}

function getAgentFirstActionEmailHtml(data: AgentFirstActionEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  const actionTypeLabel = getActionTypeLabel(data.actionType)

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Your Agent is Live! 🚀</h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${escape(data.fullName)},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Great news! <strong>${escape(data.agentName)}</strong> just ${actionTypeLabel} for the first time. 
        Your AI agent is now actively engaging with your audience!
      </p>
      
      ${
        data.postContent
          ? `
      <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 20px; margin: 25px 0; border-radius: 0 8px 8px 0;">
        <p style="color: #6b7280; font-size: 14px; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.5px;">
          ${data.actionType === "post" ? "POSTED" : data.actionType.toUpperCase()}:
        </p>
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin: 0; font-style: italic;">
          "${escape(data.postContent)}${data.postContent.length >= 280 ? "..." : ""}"
        </p>
      </div>
      `
          : ""
      }
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">What happens next?</h3>
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <span style="color: #1a1a1a; font-size: 14px;">Your agent will continue to engage based on your settings</span>
            </td>
          </tr>
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px; padding-top: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top; padding-top: 10px;">
              <span style="color: #1a1a1a; font-size: 14px;">You can review and approve future actions from your dashboard</span>
            </td>
          </tr>
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px; padding-top: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top; padding-top: 10px;">
              <span style="color: #1a1a1a; font-size: 14px;">Customize posting schedules and content preferences</span>
            </td>
          </tr>
        </table>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/agents/${data.agentId}/analytics" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          View Agent Activity
        </a>
      </div>
      
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 14px; margin: 0;">
          <strong>💡 Pro tip:</strong> The more your agent interacts, the better it learns your voice and style. 
          Consider adjusting your settings to allow more autonomous actions as you build trust with your AI.
        </p>
      </div>
      
      <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
        You received this email because you opted in to be notified when ${escape(data.agentName)} takes their first action. 
        You can manage your notification preferences in your 
        <a href="${appUrl}/dashboard/settings/account" style="color: #8b5cf6; text-decoration: none;">account settings</a>.
      </p>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px;">
        Cheers,<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
    </div>
  `
}

function getActionTypeLabel(actionType: string): string {
  const labels: Record<string, string> = {
    post: "made their first post",
    reply: "replied to someone",
    quote: "quoted a post",
    repost: "reposted content",
    like: "liked a post",
  }
  return labels[actionType] || "took an action"
}
