import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { formatFirstName } from "../utils/format-name"

dotenv.config()

interface WelcomeEmailData {
  email: string
  fullName: string
  firstName: string
}

export async function sendSignupWelcomeEmail(userId: string) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendSignupWelcomeEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Get user info
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendSignupWelcomeEmail] User not found")
      return { success: false, error: "User not found" }
    }

    const emailData: WelcomeEmailData = {
      email: user.email,
      fullName: user.fullName || "there",
      firstName: formatFirstName(user.fullName),
    }

    const subject = "Welcome to Squib - Your AI Social Media Journey Starts Here! 🚀"
    const htmlContent = getSignupWelcomeEmailHtml(emailData)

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
      logger.error(`[sendSignupWelcomeEmail] Failed to send email: ${response.statusText}`)
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error("[sendSignupWelcomeEmail] Error:", error)
    return { success: false, error: "Failed to send welcome email" }
  }
}

function getSignupWelcomeEmailHtml(data: WelcomeEmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Welcome to Squib! 🎉</h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${data.firstName},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        You've just joined thousands of creators who are transforming their social media presence with AI. 
        Get ready to <strong>automate your posts, grow your audience,</strong> and <strong>free up hours of your time every week.</strong>
      </p>
      
      <div style="background-color: #f8fafc; border-left: 4px solid #8b5cf6; padding: 20px; margin: 25px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0; font-size: 18px;">🧠 How Squib Works</h3>
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6; margin-bottom: 0;">
          Create <strong>AI agents</strong> that learn your voice, understand your audience, and automatically 
          generate engaging content tailored to your brand. Each agent is like having a personal social media manager 
          that never sleeps.
        </p>
      </div>
      
      <h2 style="color: #1a1a1a; font-size: 22px; margin: 30px 0 15px 0;">Your Next Steps:</h2>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">1</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Verify Your Email</strong>
              <span style="color: #6b7280; font-size: 14px;">Check your inbox for our verification email to activate your account</span>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">2</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Start Your Free Trial</strong>
              <span style="color: #6b7280; font-size: 14px;">Get access to create your first AI agent with our trial plan</span>
            </td>
          </tr>
        </table>
        
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 28px; vertical-align: top; padding-right: 15px;">
              <div style="background-color: #8b5cf6; color: white; border-radius: 50%; width: 28px; height: 28px; text-align: center; line-height: 28px; font-weight: bold; font-size: 14px;">3</div>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Create Your First Agent</strong>
              <span style="color: #6b7280; font-size: 14px;">Tell us about your brand and watch your AI agent come to life</span>
            </td>
          </tr>
        </table>
      </div>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/overview" 
           style="background-color: #8b5cf6; color: white; padding: 16px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Get Started Now
        </a>
      </div>
      
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin: 25px 0;">
        <p style="color: #92400e; font-size: 14px; margin: 0;">
          <strong>💡 Quick Win:</strong> Most users see their first AI-generated post within 10 minutes of creating an agent. 
          The faster you start, the sooner you'll see results!
        </p>
      </div>
      
      <h3 style="color: #1a1a1a; font-size: 18px; margin: 25px 0 15px 0;">What Makes Squib Different?</h3>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Voice Learning:</strong>
              <span style="color: #6b7280; font-size: 14px;">Your agents learn your voice, know your history, and understand what's<br>relevant to your brand</span>
            </td>
          </tr>
        </table>
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Multi-Platform:</strong>
              <span style="color: #6b7280; font-size: 14px;">Works across Twitter, LinkedIn, Instagram, and more</span>
            </td>
          </tr>
        </table>
        <table style="width: 100%; margin-bottom: 15px;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Smart Scheduling:</strong>
              <span style="color: #6b7280; font-size: 14px;">Posts when your audience is most active</span>
            </td>
          </tr>
        </table>
        <table style="width: 100%;" cellpadding="0" cellspacing="0">
          <tr>
            <td style="width: 20px; vertical-align: top; padding-right: 10px;">
              <span style="color: #10b981; font-size: 18px;">✓</span>
            </td>
            <td style="vertical-align: top;">
              <strong style="color: #1a1a1a; display: block; margin-bottom: 4px;">Always Learning:</strong>
              <span style="color: #6b7280; font-size: 14px;">Gets better with every post and interaction</span>
            </td>
          </tr>
        </table>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Need help getting started? Check out our <a href="https://www.heysquib.com/docs" style="color: #8b5cf6; text-decoration: none;">quick-start guide</a> 
        or simply reply to this email - I personally read every message and love helping new users succeed.
      </p>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px;">
        Welcome to the future of social media! 🚀<br>
        Matt & The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6; text-decoration: none;">heysquib.com</a>
      </p>
    </div>
  `
}
