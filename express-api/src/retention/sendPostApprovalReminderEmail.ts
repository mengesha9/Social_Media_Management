import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  gte,
  lte,
  retentionEmailsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface PostApprovalReminderData {
  email: string
  fullName: string
  agentName: string
  agentId?: string
  daysSinceAgentStarted: number
  pendingPostsCount: number
}

async function sendPostApprovalReminderEmail(userId: string) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendPostApprovalReminderEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Check if we've already sent a retention email to this user in the last 7 days
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const recentEmail = await db.query.retentionEmailsTable.findFirst({
      where: and(
        eq(retentionEmailsTable.userId, userId),
        eq(retentionEmailsTable.emailType, "post_approval_reminder_5_days"),
        gte(retentionEmailsTable.sentAt, sevenDaysAgo),
      ),
      orderBy: (emails, { desc }) => [desc(emails.sentAt)],
    })

    if (recentEmail) {
      logger.info(
        `[sendPostApprovalReminderEmail] Skipping user ${userId} - email sent recently on ${recentEmail.sentAt}`,
      )
      return { success: true, message: "Email sent recently", agentCount: 0 }
    }

    // Get user info
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendPostApprovalReminderEmail] User not found")
      return { success: false, error: "User not found" }
    }

    // Check email preferences
    const emailPrefs = (user.emailPreferences as any) || { retention: true }
    if (!emailPrefs.retention) {
      logger.info(
        `[sendPostApprovalReminderEmail] Skipping user ${userId} - opted out of retention emails`,
      )
      return { success: true, message: "User opted out of retention emails", agentCount: 0 }
    }

    // Get active agents for this user that have been running for at least 5 days
    const fiveDaysAgo = new Date()
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5)

    const activeAgents = (await db.query.agentsTable.findMany({
      where: and(
        eq(agentsTable.userId, userId),
        eq(agentsTable.status, "running"),
        lte(agentsTable.createdAt, fiveDaysAgo),
      ),
      with: {
        actions: {
          where: eq(actionsTable.status, "pending"),
        },
      },
    })) as any[]

    // Filter to agents that have pending posts but no approved posts
    const eligibleAgents = []
    for (const agent of activeAgents) {
      const approvedPosts = await db.query.actionsTable.findFirst({
        where: and(
          eq(actionsTable.agentId, agent.id),
          eq(actionsTable.status, "approved"),
          eq(actionsTable.type, "post"),
        ),
      })

      if (!approvedPosts && agent.actions.length > 0) {
        eligibleAgents.push({
          ...agent,
          pendingPostsCount: agent.actions.length,
        })
      }
    }

    if (eligibleAgents.length === 0) {
      return { success: true, message: "No eligible agents found" }
    }

    // Send email for each eligible agent
    let emailsSentForThisUser = 0
    for (const agent of eligibleAgents) {
      const daysSinceStarted = Math.floor(
        (new Date().getTime() - new Date(agent.createdAt).getTime()) / (1000 * 60 * 60 * 24),
      )

      const emailData: PostApprovalReminderData & { agentId: string } = {
        email: user.email,
        fullName: formatFirstName(user.fullName),
        agentName: agent.name,
        agentId: agent.id,
        daysSinceAgentStarted: daysSinceStarted,
        pendingPostsCount: agent.pendingPostsCount,
      }

      const subject = `${escape(agent.name)} has ${agent.pendingPostsCount} posts waiting for your approval 📝`
      const htmlContent = getPostApprovalReminderEmailHtml(emailData)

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
        logger.error(`[sendPostApprovalReminderEmail] Failed to send email: ${response.statusText}`)
        // Track failed email attempt
        await db.insert(retentionEmailsTable).values({
          userId: user.id,
          emailType: "post_approval_reminder_5_days",
          success: false,
          error: response.statusText,
        })
        continue
      }

      // Track successful email send
      await db.insert(retentionEmailsTable).values({
        userId: user.id,
        emailType: "post_approval_reminder_5_days",
        success: true,
      })

      logger.info(
        `[sendPostApprovalReminderEmail] Sent reminder email for agent ${agent.name} to ${user.email}`,
      )
      emailsSentForThisUser++
    }

    return { success: true, agentCount: emailsSentForThisUser }
  } catch (error) {
    logger.error("[sendPostApprovalReminderEmail] Error:", error)
    return { success: false, error: "Failed to send reminder email" }
  }
}

function getPostApprovalReminderEmailHtml(data: PostApprovalReminderData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        ${escape(data.agentName)} is waiting for your approval! 🤖
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${escape(data.fullName)},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Your AI agent <strong>${escape(data.agentName)}</strong> has been working hard for ${data.daysSinceAgentStarted} days 
        and has created <strong>${data.pendingPostsCount} posts</strong> that are waiting for your approval!
      </p>
      
      <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 20px; margin: 25px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">💡 Did you know?</h3>
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 0;">
          Every time you approve or reject a post, your agent learns from your feedback and gets better at 
          creating content that matches your voice and style. The more you interact, the smarter it becomes!
        </p>
      </div>
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 15px 0;">What you can do:</h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">1</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Review & Approve Posts</strong>
              <span style="color: #6b7280; font-size: 14px;">Take a quick look at what your agent created and approve the ones you like</span>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">2</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Upload Images (Optional)</strong>
              <span style="color: #6b7280; font-size: 14px;">Make your posts stand out by adding relevant images or graphics</span>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">3</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Create New Posts</strong>
              <span style="color: #6b7280; font-size: 14px;">Use the AI assistant to generate fresh content on demand</span>
            </td>
          </tr>
        </table>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/agents/${data.agentId || data.agentName.toLowerCase().replace(/\s+/g, "-")}/analytics" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Review Posts Now
        </a>
      </div>
      
      <div style="background-color: #e0e7ff; border-radius: 8px; padding: 15px; margin: 25px 0;">
        <p style="color: #4338ca; font-size: 14px; margin: 0;">
          <strong>🚀 Pro tip:</strong> Set aside 5 minutes each day to review and approve posts. 
          This consistent feedback helps your agent improve rapidly and keeps your social media active!
        </p>
      </div>
      
      <h3 style="color: #1a1a1a; font-size: 18px; margin: 25px 0 15px 0;">Why continuous approval matters:</h3>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Better Content Quality:</strong>
              <span style="color: #6b7280; font-size: 14px;">Your agent learns from every approval/rejection to match your style</span>
            </td>
          </tr>
        </table>
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Consistent Posting:</strong>
              <span style="color: #6b7280; font-size: 14px;">Keep your audience engaged with regular, high-quality content</span>
            </td>
          </tr>
        </table>
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Audience Growth:</strong>
              <span style="color: #6b7280; font-size: 14px;">Regular posting leads to better engagement and follower growth</span>
            </td>
          </tr>
        </table>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Questions about managing your agent? Check out our <a href="https://www.heysquib.com/docs/agents" style="color: #8b5cf6; text-decoration: none;">agent management guide</a> 
        or simply reply to this email.
      </p>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px;">
        Keep creating amazing content! 🎨<br>
        The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
      
      <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
        <a href="${appUrl}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a>
      </p>
    </div>
  `
}

export async function checkAndSendPostApprovalReminders() {
  try {
    logger.info(
      "[checkAndSendPostApprovalReminders] Starting check for users needing post approval reminders",
    )

    // Get all users who have active agents
    const usersWithActiveAgents = await db.query.usersTable.findMany({
      with: {
        agents: {
          where: eq(agentsTable.status, "running"),
        },
      },
    })

    let totalEmailsSent = 0
    let totalUsersProcessed = 0

    for (const user of usersWithActiveAgents) {
      if ("agents" in user && user.agents && Array.isArray(user.agents) && user.agents.length > 0) {
        totalUsersProcessed++
        const result = await sendPostApprovalReminderEmail(user.id)
        if (result.success && result.agentCount && result.agentCount > 0) {
          totalEmailsSent += result.agentCount
        }
      }
    }

    logger.info(
      `[checkAndSendPostApprovalReminders] Completed. Processed ${totalUsersProcessed} users, sent ${totalEmailsSent} reminder emails`,
    )

    return {
      success: true,
      usersProcessed: totalUsersProcessed,
      emailsSent: totalEmailsSent,
    }
  } catch (error) {
    logger.error("[checkAndSendPostApprovalReminders] Error:", error)
    return {
      success: false,
      error: "Failed to check and send post approval reminders",
    }
  }
}
