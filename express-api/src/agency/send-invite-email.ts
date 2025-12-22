import { agencyInvitesTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { escape } from "html-escaper"
import { baseEmailTemplate, ctaButton } from "../retention/email-templates"

interface InviteEmailData {
  email: string
  agencyName: string
  platform: string
  inviteLink: string
  expiresAt: Date
  inviteType: string
}

const inviteTypeLabels: Record<string, string> = {
  onboarding_oauth_dashboard: "Onboarding + OAuth + Dashboard",
  onboarding_oauth: "Onboarding + OAuth",
  oauth_dashboard: "OAuth + Dashboard",
  oauth_only: "OAuth Only",
  onboarding_only: "Onboarding Only",
}

const platformLabels: Record<string, string> = {
  twitter: "Twitter",
  linkedin: "LinkedIn",
  reddit: "Reddit",
}

export async function sendAgencyInviteEmail(inviteId: string) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    const invite = await db.query.agencyInvitesTable.findFirst({
      where: eq(agencyInvitesTable.id, inviteId),
      with: {
        agency: {
          columns: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!invite) {
      logger.error("Invite not found")
      return { success: false, error: "Invite not found" }
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
    const inviteLink = `${appUrl}/invite/${invite.token}`

    const emailData: InviteEmailData = {
      email: invite.email,
      agencyName: invite.agency.name || "Agency",
      platform: platformLabels[invite.platform] || invite.platform,
      inviteLink,
      expiresAt: invite.expiresAt,
      inviteType: inviteTypeLabels[invite.inviteType] || invite.inviteType,
    }

    const subject = `You've been invited to create an AI agent on ${emailData.platform}`
    const htmlContent = getInviteEmailHtml(emailData)

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: emailData.email }],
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
      logger.error(`Failed to send email: ${response.statusText}`, {
        error: errorText,
        inviteId,
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error("Error:", error)
    return { success: false, error: "Failed to send invite email" }
  }
}

function getInviteEmailHtml(data: InviteEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  const expiresDate = new Date(data.expiresAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const content = `
    <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
      You've Been Invited to Create an AI Agent! 🎉
    </h1>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      ${escape(data.agencyName)} has invited you to create an AI agent for <strong>${escape(data.platform)}</strong>.
    </p>
    
    <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 20px; margin: 25px 0;">
      <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">📋 Invite Details</h3>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 8px;">
        <strong>Platform:</strong> ${escape(data.platform)}
      </p>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 8px;">
        <strong>Access Type:</strong> ${escape(data.inviteType)}
      </p>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 0;">
        <strong>Expires:</strong> ${expiresDate}
      </p>
    </div>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      Click the button below to accept the invite and get started. This link will expire on <strong>${expiresDate}</strong>.
    </p>
    
    ${ctaButton("Accept Invite", data.inviteLink, "primary")}
    
    <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin: 25px 0;">
      <p style="color: #92400e; font-size: 14px; margin: 0;">
        <strong>💡 What to expect:</strong> When you accept the invite, you'll be guided through the process of setting up your AI agent. 
        The agent will belong to ${escape(data.agencyName)}, but you'll have access based on the invite type.
      </p>
    </div>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      If you have any questions or didn't expect this invite, please contact ${escape(data.agencyName)} directly.
    </p>
    
    <p style="color: #6b7280; font-size: 14px; text-align: center; margin-top: 30px;">
      Happy automating! 🚀<br>
      The Squib Team
    </p>
  `

  return baseEmailTemplate({
    appUrl,
    title: "Agency Invite",
    content,
    footerLinks: [{ text: "heysquib.com", url: "https://heysquib.com" }],
  })
}
