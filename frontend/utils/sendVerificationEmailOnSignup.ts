import { getPrivateEnv } from "./getPrivateEnv"
import { formatFirstName } from "./formatFirstName"

interface UserData {
  id: string
  email: string
  fullName: string | null
}

export async function sendVerificationEmailOnSignup(user: UserData): Promise<{ success: boolean; error?: string }> {
  try {
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")
    const APP_URL = getPrivateEnv("NEXT_PUBLIC_APP_URL") || "https://heysquib.com"

    if (!SENDGRID_KEY) {
      console.error("[sendVerificationEmailOnSignup] SENDGRID_API_KEY is not set")
      return { success: false, error: "Email service not configured" }
    }

    const verificationUrl = `${APP_URL}/api/auth/verify?token=${encodeURIComponent(user.id)}`

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: user.email, name: user.fullName || "there" }],
            subject: "Verify Your Squib Account",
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
                  <img src="https://heysquib.com/branding/internal/logo.png" 
                       alt="Squib Logo" 
                       style="width: 90px; height: auto; max-width: 100%;" />
                </div>
                
                <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Verify Your Email Address</h1>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${formatFirstName(user.fullName)},</p>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
                  Thanks for signing up for Squib! To complete your registration and start creating AI agents, 
                  please verify your email address by clicking the button below:
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                  <a href="${verificationUrl}" 
                     style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
                    Verify Email Address
                  </a>
                </div>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
                  If you didn't create an account with Squib, you can safely ignore this email.
                </p>
                
                <div style="background-color: #f3f4f6; border-radius: 8px; padding: 15px; margin: 25px 0;">
                  <p style="color: #6b7280; font-size: 14px; margin: 0;">
                    <strong>Having trouble?</strong> Copy and paste this link into your browser:<br>
                    <a href="${verificationUrl}" style="color: #8b5cf6; word-break: break-all;">${verificationUrl}</a>
                  </p>
                </div>
                
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
                
                <p style="color: #6b7280; font-size: 14px;">
                  Best regards,<br>
                  The Squib Team<br>
                  <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
                </p>
              </div>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      console.error(`[sendVerificationEmailOnSignup] Failed to send email: ${response.statusText}`)
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    console.log(`[sendVerificationEmailOnSignup] Successfully sent verification email to ${user.email}`)
    return { success: true }
  } catch (error) {
    console.error("[sendVerificationEmailOnSignup] Error:", error)
    return { success: false, error: "Failed to send verification email" }
  }
}