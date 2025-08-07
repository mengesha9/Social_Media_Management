import { db, eq, usersTable, agentsTable, actionsTable, and, gte, retentionEmailsTable } from "@squib/db"
import dotenv from "dotenv"
import logger from "@squib/logger"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface WeeklyReminderData {
  email: string
  fullName: string
  agentCount: number
  hasScheduledPosts: boolean
  firstAgentId?: string
}

export async function sendWeeklySchedulingReminder(userId: string, forceResend: boolean = false) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendWeeklySchedulingReminder] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Check if we've already sent a weekly reminder this week
    const oneWeekAgo = new Date()
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
    
    const recentEmail = await db.query.retentionEmailsTable.findFirst({
      where: and(
        eq(retentionEmailsTable.userId, userId),
        eq(retentionEmailsTable.emailType, "weekly_scheduling_reminder"),
        gte(retentionEmailsTable.sentAt, oneWeekAgo)
      ),
      orderBy: (emails, { desc }) => [desc(emails.sentAt)]
    })
    
    if (recentEmail && !forceResend) {
      logger.info(`[sendWeeklySchedulingReminder] Skipping user ${userId} - weekly reminder sent recently on ${recentEmail.sentAt}`)
      return { success: true, message: "Email sent recently" }
    }
    
    // Get user info
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendWeeklySchedulingReminder] User not found")
      return { success: false, error: "User not found" }
    }
    
    // Check email preferences
    const emailPrefs = user.emailPreferences as any || { weekly_digest: true }
    if (!emailPrefs.weekly_digest && !forceResend) {
      logger.info(`[sendWeeklySchedulingReminder] Skipping user ${userId} - opted out of weekly reminders`)
      return { success: true, message: "User opted out of weekly reminders" }
    }

    // Get user's agent count
    const userAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
    })

    // Check if user has any scheduled posts for the upcoming week
    const oneWeekFromNow = new Date()
    oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7)
    
    // Get scheduled posts through agents relationship
    const scheduledPosts = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      with: {
        actions: {
          where: and(
            eq(actionsTable.status, "scheduled"),
            gte(actionsTable.postAt, new Date())
          ),
          limit: 1,
        }
      }
    }) as any[]

    const emailData: WeeklyReminderData = {
      email: user.email,
      fullName: formatFirstName(user.fullName),
      agentCount: userAgents.length,
      hasScheduledPosts: scheduledPosts.some(agent => agent.actions && agent.actions.length > 0),
      firstAgentId: userAgents[0]?.id,
    }

    const subject = "🗓️ Don't Forget to Schedule Your Week's Posts!"
    const htmlContent = getWeeklyReminderEmailHtml(emailData)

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
      logger.error(`[sendWeeklySchedulingReminder] Failed to send email to ${emailData.email}: ${response.statusText}`)
      // Track failed email attempt
      await db.insert(retentionEmailsTable).values({
        userId: userId,
        emailType: "weekly_scheduling_reminder",
        success: false,
        error: response.statusText
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    // Track successful email send
    await db.insert(retentionEmailsTable).values({
      userId: userId,
      emailType: "weekly_scheduling_reminder",
      success: true
    })

    logger.info(`[sendWeeklySchedulingReminder] Successfully sent weekly reminder to ${emailData.email}`)
    return { success: true }
  } catch (error) {
    logger.error("[sendWeeklySchedulingReminder] Error:", error)
    return { success: false, error: "Failed to send weekly reminder email" }
  }
}

function getWeeklyReminderEmailHtml(data: WeeklyReminderData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo.png" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        ${escape(data.fullName)}, Ready to Plan Your Week? 📅
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Happy Sunday! It's the perfect time to schedule your social media posts for the upcoming week. 
        ${data.hasScheduledPosts ? "We see you've already scheduled some posts - great job! 🎉" : "Let's get your content calendar filled up!"}
      </p>
      
      ${data.agentCount > 0 ? `
      <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 20px; margin: 25px 0;">
        <p style="color: #065f46; font-size: 16px; margin: 0;">
          <strong>✅ You have ${data.agentCount} active agent${data.agentCount > 1 ? 's' : ''}</strong> ready to create amazing content for you!
        </p>
      </div>
      ` : `
      <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 16px; margin: 0;">
          <strong>🚀 Get started!</strong> Create your first AI agent to begin automating your social media.
        </p>
      </div>
      `}
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 20px 0;">
        Why Schedule Your Posts? 📊
      </h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">📈</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">3x More Engagement</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Posts scheduled at optimal times get significantly more views and interactions.
              </span>
            </td>
          </tr>
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">⏰</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Save Time All Week</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Set it once on Sunday and let your agents handle the rest throughout the week.
              </span>
            </td>
          </tr>
          <tr>
            <td style="width: 40px; vertical-align: top;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">🎯</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Consistent Presence</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Stay top-of-mind with your audience by maintaining a regular posting schedule.
              </span>
            </td>
          </tr>
        </table>
      </div>
      
      <h3 style="color: #1a1a1a; font-size: 20px; margin: 30px 0 15px 0;">
        📚 Quick Scheduling Tips:
      </h3>
      
      <div style="background-color: #ede9fe; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <ul style="color: #1a1a1a; font-size: 15px; line-height: 1.8; margin: 0; padding-left: 20px;">
          <li><strong>Monday & Tuesday:</strong> Share motivational content to start the week strong</li>
          <li><strong>Wednesday & Thursday:</strong> Post educational content and industry insights</li>
          <li><strong>Friday:</strong> Lighter content, behind-the-scenes, or weekend tips</li>
          <li><strong>Weekends:</strong> Engage with trending topics and community discussions</li>
        </ul>
      </div>
      
      <div style="text-align: center; margin: 35px 0;">
        <a href="${appUrl}/dashboard/agents/${data.firstAgentId || 'overview'}/analytics" 
           style="background-color: #8b5cf6; color: white; padding: 16px 40px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Schedule My Week's Posts →
        </a>
      </div>
      
      <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 25px 0;">
        <h4 style="color: #1a1a1a; margin-top: 0; margin-bottom: 10px;">
          🔥 Power User Tip:
        </h4>
        <p style="color: #6b7280; font-size: 14px; margin: 0;">
          Use the bulk scheduling feature to plan multiple posts at once. You can schedule up to 
          <strong>50 posts per week</strong> across all your agents. Just click "Bulk Schedule" in your 
          calendar view!
        </p>
      </div>
      
      ${!data.hasScheduledPosts ? `
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-top: 30px;">
        <strong>Need help getting started?</strong> Check out our 
        <a href="${appUrl}/dashboard/agents/${data.firstAgentId || 'overview'}/analytics" style="color: #8b5cf6; text-decoration: none;">scheduling guide</a> 
        or reply to this email - I'm always happy to help!
      </p>
      ` : `
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-top: 30px;">
        <strong>Want to maximize your reach?</strong> Try experimenting with different posting times this week. 
        Our analytics dashboard will show you when your audience is most active!
      </p>
      `}
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        Here's to a productive week ahead! 🚀<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
      
      <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
        You're receiving this weekly reminder because you have an active Squib account. 
        <a href="${appUrl}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a>
      </p>
    </div>
  `
}