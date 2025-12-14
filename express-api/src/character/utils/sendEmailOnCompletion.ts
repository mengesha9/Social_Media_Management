import logger from "@squib/logger"
import dotenv from "dotenv"
import { UserInfoWithOnboarding } from "../../types"
import { formatFirstName } from "../../utils/format-name"

dotenv.config()

interface EmailResponse {
  success: boolean
  error?: string
}

export default async function sendEmailOnCompletion(
  user: UserInfoWithOnboarding,
): Promise<EmailResponse> {
  const apiKey = process.env.SENDGRID_API_KEY

  if (!apiKey) {
    logger.error("[sendEmailOnCompletion] SENDGRID_API_KEY is not set")
    throw new Error("SENDGRID_API_KEY is not set")
  }

  const agentId = user.onboarding.agentId
  const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"

  const emailData = {
    email: user.email,
    fullName: user.fullName,
  }

  try {
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: emailData.email, name: emailData.fullName || "there" }],
            subject: "Your Squib Persona is Ready!",
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Squib Labs",
        },
        content: [
          {
            type: "text/html",
            value: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
                <div style="text-align: left; margin-bottom: 30px;">
                  <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
                       alt="Squib Logo" 
                       style="width: 90px; height: auto; max-width: 100%;" />
                </div>
                
                <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Your Persona is Ready!</h1>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${formatFirstName(emailData.fullName)},</p>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
                  Great news! Your AI persona has been successfully created and is ready to use. 
                  You can now view and refine your persona to perfectly match your voice and style.
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${APP_URL}/build-agent/${agentId}/curation" 
                     style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
                    View Your Persona
                  </a>
                </div>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
                  From here, you can review the generated content, make adjustments, and start using your AI agent 
                  to create authentic social media posts.
                </p>
                
                <div style="background-color: #f3f4f6; border-radius: 8px; padding: 15px; margin: 25px 0;">
                  <p style="color: #6b7280; font-size: 14px; margin: 0;">
                    <strong>Need help?</strong> Our team is here to assist you. 
                    Feel free to reach out if you have any questions about your new persona.
                  </p>
                </div>
                
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
                
                <p style="color: #6b7280; font-size: 14px;">
                  Best regards,<br>
                  The Squib Team<br>
                  <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
                </p>
                
                <p style="color: #9ca3af; font-size: 12px; text-align: center; margin-top: 20px;">
                  You're receiving this because you opted in to notifications. 
                  <a href="${APP_URL}/dashboard/settings/account" style="color: #9ca3af;">Manage email settings</a> |
                  <a href="${APP_URL}/unsubscribe?userId=${user.id}&email=${encodeURIComponent(user.email)}" style="color: #9ca3af;">Unsubscribe</a>
                </p>
              </div>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      const errorBody = await response.text()
      logger.error(
        `[sendEmailOnCompletion] Failed to send email: ${response.status} ${response.statusText}`,
        errorBody,
      )
      return {
        success: false,
        error: `Failed to send email: ${response.statusText}`,
      }
    }

    return { success: true }
  } catch (error) {
    logger.error(`[Send Email On Completion] Error sending email: `, error)
    return {
      success: false,
      error:
        error instanceof Error
          ? `Email sending error: ${error.message}`
          : "Unknown error sending email",
    }
  }
}
