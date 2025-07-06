import { UserInfoWithOnboarding } from "../../types"
import dotenv from "dotenv"

dotenv.config()

interface EmailResponse {
  success: boolean
  error?: string
}

export default async function sendEmailOnCompletion(
  user: UserInfoWithOnboarding
): Promise<EmailResponse> {
  const apiKey = process.env.SENDGRID_API_KEY

  if (!apiKey) {
    throw new Error("SENDGRID_API_KEY is not set")
  }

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
            to: [{ email: emailData.email, name: emailData.fullName }],
            subject: "Your Persona is Ready!",
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Persona by Squib",
        },
        content: [
          {
            type: "text/html",
            value: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: black;">
                <div style="text-align: left; margin-bottom: 30px;">
                  <img src="https://heysquib.com/branding/internal/logo.png" 
                       alt="Squib Logo" 
                       style="width: 90px; height: auto; max-width: 100%;" />
                </div>
                <h1 style="color: black;">Your Persona by Squib Character is Ready!</h1>
                <p style="color: black;">Hey ${emailData.fullName},</p>
                <p style="color: black;">Your character is ready to use. You can find it in the Persona by Squib app.</p>
                <div style="text-align: center; margin: 30px 0;">
                  <a href="https://heysquib.com/onboarding/curation/feedback" 
                     style="background-color: #8b5cf6 !important; color: white !important; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold; border: none; outline: none;">
                    View Your Character
                  </a>
                </div>
                <p style="color: black;">If you have any questions, please contact us at <a href="mailto:support@heysquib.com" style="color: black;">support@heysquib.com</a>.</p>
              </div>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      console.error(
        `[Send Email On Completion] Failed to send welcome email: ${response.statusText}`
      )
      return {
        success: false,
        error: `Failed to send welcome email: ${response.statusText}`,
      }
    }

    return { success: true }
  } catch (error) {
    console.error(`[Send Email On Completion] Error sending email: `, error)
    return {
      success: false,
      error:
        error instanceof Error
          ? `Email sending error: ${error.message}`
          : "Unknown error sending email",
    }
  }
}
