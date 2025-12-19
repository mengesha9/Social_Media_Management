import {
  agentsTable,
  and,
  db,
  desc,
  eq,
  oauthTokensTable,
  sentNotificationsTable,
  usersTable,
} from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { escape } from "html-escaper"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

type Platform = "twitter" | "linkedin" | "reddit" | "instagram"

interface ReauthEmailData {
  email: string
  fullName: string
  firstName: string
  agentName: string
  agentId: string
  userId: string
  platform: Platform
  reason?: string
  timeRemaining?: string
  multipleAgents?: Array<{
    agentName: string
    agentId: string
    platform: Platform
    lastAttempt?: Date
    status: string
  }>
}

type ReauthEmailType = "expiring_soon" | "reauth_needed"

export async function sendReauthEmail(
  userId: string,
  agentId: string,
  platform: Platform,
  type: ReauthEmailType,
  reason?: string,
  timeRemaining?: string,
  forceResend: boolean = false,
) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    return { success: false, error: "Email service not configured" }
  }

  try {
    const oneDayAgo = new Date()
    oneDayAgo.setDate(oneDayAgo.getDate() - 1)

    const alreadySent = await db.query.sentNotificationsTable.findFirst({
      where: and(
        eq(sentNotificationsTable.userId, userId),
        eq(sentNotificationsTable.agentId, agentId),
        eq(sentNotificationsTable.type, type),
      ),
      orderBy: [desc(sentNotificationsTable.sentAt)],
    })

    if (alreadySent && alreadySent.sentAt > oneDayAgo && !forceResend) {
      return { success: true, alreadySent: true }
    }

    const [user, agent] = await Promise.all([
      db.query.usersTable.findFirst({
        where: eq(usersTable.id, userId),
      }),
      db.query.agentsTable.findFirst({
        where: eq(agentsTable.id, agentId),
        with: {
          user: true,
        },
      }),
    ])

    if (!user || !agent) {
      return { success: false, error: "Required data not found" }
    }

    // Check email preferences
    const rawEmailPrefs = (user.emailPreferences as Record<string, boolean> | null) || {}
    const reauthEnabled = rawEmailPrefs.reauth_notifications ?? true
    if (!reauthEnabled && !forceResend) {
      return { success: true, message: "User opted out of reauth notifications" }
    }

    const userAgents = await db.query.agentsTable.findMany({
      where: eq(agentsTable.userId, userId),
      with: {
        credentials: {
          with: {
            oauthTokens: {
              orderBy: [desc(oauthTokensTable.createdAt)],
              limit: 1,
            },
          },
        },
      },
    })

    const multipleAgents: ReauthEmailData["multipleAgents"] = []
    for (const userAgent of userAgents) {
      if (!userAgent.credentialsId || !("credentials" in userAgent) || !userAgent.credentials)
        continue

      const credentials = userAgent.credentials as {
        oauthTokens?: Array<{ expiresAt: Date | null; refreshToken: string | null }>
      }
      const latestToken = credentials.oauthTokens?.[0]
      if (!latestToken) continue

      const now = new Date()
      const expiresAt = latestToken.expiresAt ? new Date(latestToken.expiresAt) : null
      const isExpired = expiresAt && expiresAt <= now
      const hasRefreshToken = !!latestToken.refreshToken

      // Only include if expired without refresh token or about to expire
      if (isExpired && !hasRefreshToken) {
        multipleAgents.push({
          agentName: userAgent.name,
          agentId: userAgent.id,
          platform: userAgent.client as Platform,
          lastAttempt: userAgent.lastActivity || undefined,
          status: userAgent.status || "stopped",
        })
      }
    }

    const emailData: ReauthEmailData = {
      email: user.email,
      fullName: user.fullName || "there",
      firstName: formatFirstName(user.fullName),
      agentName: agent.name,
      agentId,
      userId,
      platform,
      reason: reason || (type === "reauth_needed" ? "Connection expired or revoked" : undefined),
      timeRemaining,
      multipleAgents: multipleAgents.length > 1 ? multipleAgents : undefined,
    }

    const { subject, htmlContent } = getReauthEmailContent(emailData, type)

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
      const errorText = await response.text()
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    await db
      .insert(sentNotificationsTable)
      .values({
        userId,
        agentId,
        type,
        metadata: {
          platform,
          reason,
          timeRemaining,
          sentAt: new Date().toISOString(),
          multipleAgentsCount: multipleAgents.length,
        },
      })
      .onConflictDoUpdate({
        target: [
          sentNotificationsTable.userId,
          sentNotificationsTable.agentId,
          sentNotificationsTable.type,
        ],
        set: {
          metadata: {
            platform,
            reason,
            timeRemaining,
            sentAt: new Date().toISOString(),
            multipleAgentsCount: multipleAgents.length,
          },
          sentAt: new Date(),
        },
      })

    return { success: true }
  } catch (error) {
    logger.error("Failed to send reauth notification email", error)
    return { success: false, error: "Failed to send reauth notification email" }
  }
}

function getReauthEmailContent(
  data: ReauthEmailData,
  type: ReauthEmailType,
): { subject: string; htmlContent: string } {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  const platformDisplayName = getPlatformDisplayName(data.platform)
  const reauthUrl = `${appUrl}/dashboard/settings/platforms?reauth=${data.agentId}&platform=${data.platform}&source=email`

  if (type === "expiring_soon") {
    return {
      subject: `Heads up: your ${platformDisplayName} connection will expire soon`,
      htmlContent: getExpiringSoonEmailHtml(data, appUrl, platformDisplayName, reauthUrl),
    }
  } else {
    return {
      subject: `Action required: ${escape(data.agentName)} stopped—re-authenticate ${platformDisplayName}`,
      htmlContent: getReauthNeededEmailHtml(data, appUrl, platformDisplayName, reauthUrl),
    }
  }
}

function getExpiringSoonEmailHtml(
  data: ReauthEmailData,
  appUrl: string,
  platformDisplayName: string,
  reauthUrl: string,
): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Connection Expiring Soon ⏰</h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${escape(data.firstName)},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Your ${platformDisplayName} connection for <strong>${escape(data.agentName)}</strong> will expire in about ${data.timeRemaining || "24 hours"}. 
        To prevent interruptions, please re-authenticate.
      </p>
      
      <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 20px; margin: 25px 0; border-radius: 0 8px 8px 0;">
        <p style="color: #92400e; font-size: 14px; margin: 0; font-weight: 600;">
          ⚠️ What happens if you don't re-authenticate?
        </p>
        <p style="color: #92400e; font-size: 14px; margin: 10px 0 0 0;">
          Your agent will pause automatically when the connection expires. Scheduled posts and engagements will be paused until you reconnect.
        </p>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${reauthUrl}" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Re-authenticate ${platformDisplayName}
        </a>
      </div>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">Why do connections expire?</h3>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0;">
          Platform security policies require periodic re-authentication. This helps keep your account secure and ensures your agent has the latest permissions.
        </p>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 10px 0 0 0;">
          <a href="${appUrl}/help/why-connections-expire" style="color: #8b5cf6; text-decoration: none;">Learn more about connection expiration →</a>
        </p>
      </div>
      
      <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
        You received this email because you opted in to re-authentication notifications. 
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

function getReauthNeededEmailHtml(
  data: ReauthEmailData,
  appUrl: string,
  platformDisplayName: string,
  reauthUrl: string,
): string {
  const impactedSection = `
    <div style="background-color: #fee2e2; border-left: 4px solid #ef4444; padding: 20px; margin: 25px 0; border-radius: 0 8px 8px 0;">
      <p style="color: #991b1b; font-size: 14px; margin: 0; font-weight: 600;">
        ⚠️ What's impacted?
      </p>
      <p style="color: #991b1b; font-size: 14px; margin: 10px 0 0 0;">
        Scheduled posts and engagements are paused until you reconnect. Your agent will resume automatically once you re-authenticate.
      </p>
    </div>
  `

  const multipleAgentsTable =
    data.multipleAgents && data.multipleAgents.length > 1
      ? `
    <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 25px 0;">
      <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">Multiple Agents Need Re-authentication</h3>
      <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
        <thead>
          <tr style="border-bottom: 2px solid #e5e7eb;">
            <th style="text-align: left; padding: 10px; color: #6b7280; font-size: 12px; font-weight: 600; text-transform: uppercase;">Agent</th>
            <th style="text-align: left; padding: 10px; color: #6b7280; font-size: 12px; font-weight: 600; text-transform: uppercase;">Platform</th>
            <th style="text-align: left; padding: 10px; color: #6b7280; font-size: 12px; font-weight: 600; text-transform: uppercase;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${data.multipleAgents
            .map(
              (agent, idx) => `
            <tr style="border-bottom: 1px solid #e5e7eb;">
              <td style="padding: 10px; color: #1a1a1a; font-size: 14px;">${escape(agent.agentName)}</td>
              <td style="padding: 10px; color: #1a1a1a; font-size: 14px;">${getPlatformDisplayName(agent.platform)}</td>
              <td style="padding: 10px; color: #ef4444; font-size: 14px;">${escape(agent.status)}</td>
            </tr>
          `,
            )
            .join("")}
        </tbody>
      </table>
      <p style="color: #6b7280; font-size: 14px; margin: 15px 0 0 0;">
        <a href="${appUrl}/dashboard/settings/platforms" style="color: #8b5cf6; text-decoration: none;">Re-authenticate all connections →</a>
      </p>
    </div>
  `
      : ""

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Action Required: Re-authenticate 🔐</h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${escape(data.firstName)},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        <strong>${escape(data.agentName)}</strong> has paused because your ${platformDisplayName} connection is no longer valid${data.reason ? ` (${escape(data.reason)})` : ""}.
      </p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Re-authenticate now to resume activity.
      </p>
      
      ${impactedSection}
      
      ${multipleAgentsTable}
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${reauthUrl}" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Re-authenticate ${platformDisplayName}
        </a>
      </div>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">Why did this happen?</h3>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 0;">
          Platform connections can expire or be revoked for security reasons. This is a normal part of maintaining secure access to your social media accounts.
        </p>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin: 10px 0 0 0;">
          <a href="${appUrl}/help/why-connections-expire" style="color: #8b5cf6; text-decoration: none;">Learn more about connection expiration →</a>
        </p>
      </div>
      
      <p style="color: #6b7280; font-size: 14px; line-height: 1.6;">
        You received this email because you opted in to re-authentication notifications. 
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

function getPlatformDisplayName(platform: Platform): string {
  const names: Record<Platform, string> = {
    twitter: "X (Twitter)",
    linkedin: "LinkedIn",
    reddit: "Reddit",
    instagram: "Instagram",
  }
  return names[platform] || platform
}
