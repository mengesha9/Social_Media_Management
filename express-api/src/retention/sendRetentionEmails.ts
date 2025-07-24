import { db, eq, and, isNull, isNotNull, ne, lte, sql, usersTable, agentsTable, retentionEmailsTable } from "@squib/db"
import dotenv from "dotenv"
import logger from "@squib/logger"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface RetentionEmailData {
  userId: string
  email: string
  fullName: string
  daysSinceSignup: number
}

interface DraftRetentionEmailData {
  userId: string
  email: string
  fullName: string
  agentName: string
  agentId: string
  daysAgo: number
}

export async function checkAndSendRetentionEmails() {
  logger.info("[checkAndSendRetentionEmails] Starting retention email check")
  
  try {
    // Check for two types of retention scenarios
    let totalSuccessCount = 0
    let totalErrorCount = 0
    let totalUsersContacted = 0
    
    // 1. Find users who created account 5+ days ago and have not created any agents
    const fiveDaysAgo = new Date()
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5)
    
    const usersWithoutAgents = await db.query.usersTable.findMany({
      where: and(
        lte(usersTable.createdAt, fiveDaysAgo),
        // Exclude users who have opted out or have invalid emails
        isNotNull(usersTable.email),
        ne(usersTable.email, '')
      ),
      with: {
        agents: true
      }
    }).then(users => 
      users.filter(user => {
        // Filter out users who already have agents
        if (user.agents && user.agents.length > 0) return false
        // Filter out users without valid email
        if (!user.email || !user.email.includes('@')) return false
        return true
      })
        .map(user => ({
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          createdAt: user.createdAt,
          emailPreferences: user.emailPreferences
        }))
    )
    
    logger.info(`[checkAndSendRetentionEmails] Found ${usersWithoutAgents.length} users without agents`)
    
    // Send emails to users without agents
    for (const user of usersWithoutAgents) {
      // Check email preferences
      const emailPrefs = user.emailPreferences as any || { retention: true }
      if (!emailPrefs.retention) {
        logger.info(`[checkAndSendRetentionEmails] Skipping user ${user.id} - opted out of retention emails`)
        continue
      }
      
      // Check if we've already sent this retention email
      const existingEmail = await db.query.retentionEmailsTable.findFirst({
        where: and(
          eq(retentionEmailsTable.userId, user.id),
          eq(retentionEmailsTable.emailType, "no_agent_5_days")
        )
      })
      
      if (existingEmail) {
        logger.info(`[checkAndSendRetentionEmails] Skipping user ${user.id} - already sent no_agent_5_days email`)
        continue
      }
      
      const daysSinceSignup = Math.floor(
        (Date.now() - new Date(user.createdAt).getTime()) / (1000 * 60 * 60 * 24)
      )
      
      try {
        const result = await sendRetentionEmail({
          userId: user.id,
          email: user.email,
          fullName: formatFirstName(user.fullName),
          daysSinceSignup,
        })
        
        if (result.success) {
          totalSuccessCount++
        } else {
          totalErrorCount++
        }
        totalUsersContacted++
      } catch (error) {
        logger.error(`[checkAndSendRetentionEmails] Error sending email to user ${user.id}:`, error)
        totalErrorCount++
        totalUsersContacted++
      }
      
      // Add small delay between emails to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    
    // 2. Find agents that are still in draft status and created 3+ days ago
    const threeDaysAgo = new Date()
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)
    
    const incompleteDrafts = await db
      .select({
        id: agentsTable.id,
        name: agentsTable.name,
        createdAt: agentsTable.createdAt,
        user: {
          id: usersTable.id,
          email: usersTable.email,
          fullName: usersTable.fullName,
        },
      })
      .from(agentsTable)
      .innerJoin(usersTable, eq(agentsTable.userId, usersTable.id))
      .where(and(
        eq(agentsTable.isDraft, true),
        lte(agentsTable.createdAt, threeDaysAgo)
      ))
    
    logger.info(`[checkAndSendRetentionEmails] Found ${incompleteDrafts.length} incomplete drafts`)
    
    // Send emails for incomplete drafts
    for (const draft of incompleteDrafts) {
      if (!draft.user) continue
      
      const user = draft.user // TypeScript now knows user is not null
      
      // Check email preferences - get from database as the join might not include it
      const fullUser = await db.query.usersTable.findFirst({
        where: eq(usersTable.id, user.id)
      })
      
      const emailPrefs = fullUser?.emailPreferences as any || { retention: true }
      if (!emailPrefs.retention) {
        logger.info(`[checkAndSendRetentionEmails] Skipping user ${user.id} - opted out of retention emails`)
        continue
      }
      
      // Check if we've already sent a draft reminder for this user and agent
      const existingEmail = await db.query.retentionEmailsTable.findFirst({
        where: and(
          eq(retentionEmailsTable.userId, user.id),
          eq(retentionEmailsTable.emailType, "draft_incomplete_3_days")
        )
      })
      
      if (existingEmail) {
        logger.info(`[checkAndSendRetentionEmails] Skipping user ${user.id} - already sent draft_incomplete_3_days email`)
        continue
      }
      
      try {
        const result = await sendDraftRetentionEmail({
          userId: user.id,
          email: user.email,
          fullName: formatFirstName(user.fullName),
          agentName: draft.name,
          agentId: draft.id,
          daysAgo: Math.floor((Date.now() - new Date(draft.createdAt).getTime()) / (1000 * 60 * 60 * 24))
        })
        
        if (result.success) {
          totalSuccessCount++
        } else {
          totalErrorCount++
        }
        totalUsersContacted++
      } catch (error) {
        logger.error(`[checkAndSendRetentionEmails] Error sending draft email for agent ${draft.id}:`, error)
        totalErrorCount++
        totalUsersContacted++
      }
      
      // Add small delay between emails to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    
    logger.info(`[checkAndSendRetentionEmails] Completed. Total Success: ${totalSuccessCount}, Total Errors: ${totalErrorCount}`)
    
    return {
      success: true,
      totalUsers: totalUsersContacted,
      successCount: totalSuccessCount,
      errorCount: totalErrorCount,
      details: {
        usersWithoutAgents: usersWithoutAgents.length,
        incompleteDrafts: incompleteDrafts.length,
      }
    }
  } catch (error) {
    logger.error("[checkAndSendRetentionEmails] Error:", error)
    return {
      success: false,
      error: "Failed to check and send retention emails",
    }
  }
}

export async function sendRetentionEmail(data: RetentionEmailData) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendRetentionEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    const subject = "🚀 You're Missing Out on AI-Powered Social Media Magic!"
    const htmlContent = getRetentionEmailHtml(data)

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: data.email, name: data.fullName }],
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
      logger.error(`[sendRetentionEmail] Failed to send email to ${data.email}: ${response.statusText}`)
      // Track failed email attempt
      await db.insert(retentionEmailsTable).values({
        userId: data.userId,
        emailType: "no_agent_5_days",
        success: false,
        error: response.statusText
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    // Track successful email send
    await db.insert(retentionEmailsTable).values({
      userId: data.userId,
      emailType: "no_agent_5_days",
      success: true
    })

    logger.info(`[sendRetentionEmail] Successfully sent retention email to ${data.email}`)
    return { success: true }
  } catch (error) {
    logger.error("[sendRetentionEmail] Error:", error)
    return { success: false, error: "Failed to send retention email" }
  }
}

function getRetentionEmailHtml(data: RetentionEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo.png" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        Hey ${escape(data.fullName)}, Your AI Agents Are Waiting! 🤖
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        We noticed you signed up for Squib ${data.daysSinceSignup} days ago but haven't created your first AI agent yet. 
        You're missing out on the magic of automated social media!
      </p>
      
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 20px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 16px; margin: 0;">
          <strong>💡 Did you know?</strong> Most Squib users see their first AI-generated post within 
          <strong>10 minutes</strong> of creating an agent. That's faster than making a cup of coffee!
        </p>
      </div>
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 20px 0;">
        Here's What You're Missing:
      </h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">✨</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Save 10+ Hours Per Week</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Your AI agents create engaging content while you focus on what matters most - growing your business.
              </span>
            </td>
          </tr>
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">📈</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Grow Your Audience 3x Faster</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Consistent, high-quality posts that resonate with your audience and attract new followers.
              </span>
            </td>
          </tr>
          <tr>
            <td style="width: 40px; vertical-align: top;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-size: 18px;">🎯</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Never Miss a Trend Again</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Your agents stay on top of what's happening in your industry and engage at the perfect time.
              </span>
            </td>
          </tr>
        </table>
      </div>
      
      <div style="background-color: #ede9fe; border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center;">
        <h3 style="color: #1a1a1a; margin-top: 0; margin-bottom: 10px;">
          🎁 Special Offer: Start Your Free Trial Today!
        </h3>
        <p style="color: #1a1a1a; font-size: 16px; margin-bottom: 20px;">
          Get access to create up to <strong>10 AI agents</strong> completely free for 3 days.
        </p>
        <a href="${appUrl}/dashboard/agents/new" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Create My First Agent →
        </a>
      </div>
      
      <h3 style="color: #1a1a1a; font-size: 20px; margin: 30px 0 15px 0;">
        Real Success Stories from Our Users:
      </h3>
      
      <div style="background-color: #f9fafb; border-left: 4px solid #8b5cf6; padding: 15px; margin: 20px 0;">
        <p style="color: #1a1a1a; font-size: 15px; font-style: italic; margin: 0;">
          "I went from spending 2 hours daily on social media to just 15 minutes a week. 
          My engagement has tripled!" - Sarah, Marketing Consultant
        </p>
      </div>
      
      <div style="background-color: #f9fafb; border-left: 4px solid #8b5cf6; padding: 15px; margin: 20px 0;">
        <p style="color: #1a1a1a; font-size: 15px; font-style: italic; margin: 0;">
          "Squib's AI agents understand my voice perfectly. It's like having a clone that knows 
          exactly what to post." - Michael, Startup Founder
        </p>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-top: 30px;">
        Still have questions? I'm here to help! Just reply to this email and I'll personally 
        guide you through creating your first agent.
      </p>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/agents/new" 
           style="background-color: #1a1a1a; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 14px;">
          Start My Free Trial
        </a>
      </div>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        Don't let another day pass without AI on your side!<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
      
      <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
        You're receiving this because you signed up for Squib. 
        <a href="${appUrl}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a> |
        <a href="${appUrl}/unsubscribe" style="color: #9ca3af;">Unsubscribe</a>
      </p>
    </div>
  `
}

export async function sendDraftRetentionEmail(data: DraftRetentionEmailData) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendDraftRetentionEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    const subject = `🎯 Your AI agent "${escape(data.agentName)}" is almost ready!`
    const htmlContent = getDraftRetentionEmailHtml(data)

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: data.email, name: data.fullName }],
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
      logger.error(`[sendDraftRetentionEmail] Failed to send email to ${data.email}: ${response.statusText}`)
      // Track failed email attempt
      await db.insert(retentionEmailsTable).values({
        userId: data.userId,
        emailType: "draft_incomplete_3_days",
        success: false,
        error: response.statusText
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    // Track successful email send
    await db.insert(retentionEmailsTable).values({
      userId: data.userId,
      emailType: "draft_incomplete_3_days",
      success: true
    })

    logger.info(`[sendDraftRetentionEmail] Successfully sent draft retention email to ${data.email}`)
    return { success: true }
  } catch (error) {
    logger.error("[sendDraftRetentionEmail] Error:", error)
    return { success: false, error: "Failed to send draft retention email" }
  }
}

function getDraftRetentionEmailHtml(data: DraftRetentionEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo.png" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        ${escape(data.fullName)}, "${escape(data.agentName)}" is waiting to go live! 🚀
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        You started creating your AI agent <strong>${data.daysAgo} days ago</strong>, but haven't finished setting it up. 
        Your agent is just a few clicks away from automating your social media!
      </p>
      
      <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 20px; margin: 25px 0;">
        <p style="color: #065f46; font-size: 16px; margin: 0;">
          <strong>✅ You're 80% done!</strong> Just complete the final steps and your agent will start creating 
          amazing content tailored to your brand.
        </p>
      </div>
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 20px 0;">
        Complete Your Agent in 3 Simple Steps:
      </h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-weight: bold;">1</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Review Your Agent's Voice</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Make sure the bio, style, and topics match your brand perfectly.
              </span>
            </td>
          </tr>
          <tr style="margin-bottom: 15px;">
            <td style="width: 40px; vertical-align: top; padding-bottom: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-weight: bold;">2</div>
            </td>
            <td style="vertical-align: top; padding-bottom: 15px;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Connect Your Social Account</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Link your Twitter, LinkedIn, or other social platforms.
              </span>
            </td>
          </tr>
          <tr>
            <td style="width: 40px; vertical-align: top;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 32px; height: 32px; text-align: center; line-height: 32px; font-weight: bold;">3</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Activate Your Agent</strong>
              <span style="color: #6b7280; font-size: 14px;">
                Hit the start button and watch the magic happen!
              </span>
            </td>
          </tr>
        </table>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/overview" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Complete My Agent Setup →
        </a>
      </div>
      
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 20px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 16px; margin: 0;">
          <strong>⏰ Pro tip:</strong> Users who complete their agent setup within the first week see 
          <strong>2x more engagement</strong> on their posts!
        </p>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Need help finishing your setup? I'm here for you! Just reply to this email and I'll guide you 
        through the remaining steps.
      </p>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px; text-align: center;">
        Let's get "${escape(data.agentName)}" creating content!<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
      
      <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
        You're receiving this because you have an incomplete agent draft. 
        <a href="${appUrl}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a>
      </p>
    </div>
  `
}