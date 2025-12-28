import { agencyTeamMemberInvitesTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { escape } from "html-escaper"
import { baseEmailTemplate, ctaButton } from "../retention/email-templates"

interface TeamInviteEmailData {
  email: string
  agencyName: string
  role: string
  inviteLink: string
  expiresAt: Date
}

const roleLabels: Record<string, string> = {
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
}

export async function sendTeamInviteEmail(inviteId: string) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    const invite = await db.query.agencyTeamMemberInvitesTable.findFirst({
      where: eq(agencyTeamMemberInvitesTable.id, inviteId),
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
      logger.error("Team invite not found")
      return { success: false, error: "Invite not found" }
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
    const inviteLink = `${appUrl}/accounts/accept-team-invite?token=${invite.token}`

    const emailData: TeamInviteEmailData = {
      email: invite.email,
      agencyName: invite.agency.name || "Agency",
      role: roleLabels[invite.role] || invite.role,
      inviteLink,
      expiresAt: invite.expiresAt,
    }

    const subject = `You've been invited to join ${emailData.agencyName} on Squib`
    const htmlContent = getTeamInviteEmailHtml(emailData)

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
      logger.error(`Failed to send team invite email: ${response.statusText}`, {
        error: errorText,
        inviteId,
      })
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error("Error sending team invite email:", error)
    return { success: false, error: "Failed to send team invite email" }
  }
}

function getTeamInviteEmailHtml(data: TeamInviteEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  const expiresDate = new Date(data.expiresAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const content = `
    <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
      You've Been Invited to Join a Team! 🎉
    </h1>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      ${escape(data.agencyName)} has invited you to join their team on Squib as a <strong>${escape(data.role)}</strong>.
    </p>
    
    <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 20px; margin: 25px 0;">
      <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">📋 Invite Details</h3>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 8px;">
        <strong>Organization:</strong> ${escape(data.agencyName)}
      </p>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 8px;">
        <strong>Role:</strong> ${escape(data.role)}
      </p>
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 0;">
        <strong>Expires:</strong> ${expiresDate}
      </p>
    </div>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      Click the button below to accept the invite and create your account. This link will expire on <strong>${expiresDate}</strong>.
    </p>
    
    ${ctaButton("Accept Invite & Create Account", data.inviteLink, "primary")}
    
    <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin: 25px 0;">
      <p style="color: #92400e; font-size: 14px; margin: 0;">
        <strong>💡 What to expect:</strong> When you accept the invite, you'll create your Squib account and automatically be added to ${escape(data.agencyName)}'s team. 
        You'll be able to access and manage the organization's AI agents based on your role permissions.
      </p>
    </div>
    
    <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
      If you have any questions or didn't expect this invite, please contact ${escape(data.agencyName)} directly.
    </p>
    
    <p style="color: #6b7280; font-size: 14px; text-align: center; margin-top: 30px;">
      Welcome to the team! 🚀<br>
      The Squib Team
    </p>
  `

  return baseEmailTemplate({
    appUrl,
    title: "Team Invite",
    content,
    footerLinks: [{ text: "heysquib.com", url: "https://heysquib.com" }],
  })
}
