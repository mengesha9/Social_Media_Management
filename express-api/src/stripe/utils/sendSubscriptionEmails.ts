import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import dotenv from "dotenv"
import { formatFirstName } from "../../utils/format-name"

dotenv.config()

interface EmailData {
  email: string
  fullName: string
  firstName: string
  plan: "trial" | "standard" | "pro"
  trialPlanType?: "standard" | "pro"
  trialEndsAt?: Date
}

export async function sendWelcomeEmail(
  userId: string,
  planType: "trial" | "standard" | "pro",
  trialPlanType?: "standard" | "pro",
) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendWelcomeEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  try {
    // Get user info
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendWelcomeEmail] User not found")
      return { success: false, error: "User not found" }
    }

    const emailData: EmailData = {
      email: user.email,
      fullName: user.fullName || "there",
      firstName: formatFirstName(user.fullName),
      plan: planType,
      trialPlanType: trialPlanType,
      trialEndsAt: user.trialEndsAt || undefined,
    }

    const subject =
      planType === "trial"
        ? "Welcome to Your Squib Free Trial!"
        : `Welcome to Squib ${planType.charAt(0).toUpperCase() + planType.slice(1)}!`

    const htmlContent = getWelcomeEmailHtml(emailData)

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
      logger.error(`[sendWelcomeEmail] Failed to send email: ${response.statusText}`)
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error("[sendWelcomeEmail] Error:", error)
    return { success: false, error: "Failed to send welcome email" }
  }
}

function getWelcomeEmailHtml(data: EmailData): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"

  if (data.plan === "trial") {
    const trialEndDate = data.trialEndsAt
      ? new Date(data.trialEndsAt).toLocaleDateString()
      : "5 days from now"

    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
        <div style="text-align: left; margin-bottom: 30px;">
          <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
               alt="Squib Logo" 
               style="width: 90px; height: auto; max-width: 100%;" />
        </div>
        
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Welcome to Your Squib Free Trial! 🎉</h1>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${data.firstName},</p>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          Thanks for starting your free trial with Squib! You now have access to create up to <strong>${data.trialPlanType === "standard" ? "3" : "10"} AI agents</strong> 
          to help automate your social media presence.
        </p>
        
        <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
          <h3 style="color: #1a1a1a; margin-top: 0;">Your Trial Details:</h3>
          <ul style="color: #1a1a1a; font-size: 16px; line-height: 1.8;">
            <li>Access to ${data.trialPlanType === "standard" ? "3" : "10"} AI agents</li>
            <li>Full platform features</li>
            <li>Trial ends on: <strong>${trialEndDate}</strong></li>
          </ul>
        </div>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          Ready to get started? Create your first agent in just a few clicks:
        </p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${appUrl}/dashboard/agents" 
             style="background-color: #8b5cf6; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
            Create Your First Agent
          </a>
        </div>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          Need help? Check out our <a href="https://www.heysquib.com/docs" style="color: #8b5cf6;">documentation</a> 
          or reply to this email - we're here to help!
        </p>
        
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
        
        <p style="color: #6b7280; font-size: 14px;">
          The Squib Team<br>
          <a href="https://heysquib.com" style="color: #8b5cf6;">heysquib.com</a>
        </p>
      </div>
    `
  }

  // Standard or Pro plan email
  const agentLimit = data.plan === "pro" ? 10 : 3
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
      <div style="text-align: left; margin-bottom: 30px;">
        <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
             alt="Squib Logo" 
             style="width: 90px; height: auto; max-width: 100%;" />
      </div>
      
      <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">
        Welcome to Squib ${data.plan.charAt(0).toUpperCase() + data.plan.slice(1)}! 🚀
      </h1>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${data.fullName},</p>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Thank you for subscribing to Squib ${data.plan.charAt(0).toUpperCase() + data.plan.slice(1)}! 
        Your account has been upgraded and you're ready to supercharge your social media automation.
      </p>
      
      <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <h3 style="color: #1a1a1a; margin-top: 0;">Your Plan Includes:</h3>
        <ul style="color: #1a1a1a; font-size: 16px; line-height: 1.8;">
          <li>Up to <strong>${agentLimit} AI agents</strong></li>
          <li>Priority support</li>
          <li>Advanced automation features</li>
          <li>Unlimited posts and interactions</li>
        </ul>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Your subscription is now active. Let's create some amazing AI agents:
      </p>
      
      <div style="text-align: center; margin: 30px 0;">
        <a href="${appUrl}/dashboard/agents" 
           style="background-color: #8b5cf6; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
          Go to Dashboard
        </a>
      </div>
      
      <div style="background-color: #fef3c7; border-radius: 8px; padding: 15px; margin: 20px 0;">
        <p style="color: #92400e; font-size: 14px; margin: 0;">
          <strong>💡 Pro tip:</strong> Start with one agent to get familiar with the platform, 
          then scale up as you learn what works best for your audience.
        </p>
      </div>
      
      <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
        Questions? Just reply to this email or check out our <a href="https://www.heysquib.com/docs" style="color: #8b5cf6;">documentation</a>.
      </p>
      
      <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
      
      <p style="color: #6b7280; font-size: 14px;">
        Thank you for choosing Squib!<br>
        The Squib Team<br>
        <a href="https://heysquib.com" style="color: #8b5cf6;">heysquib.com</a>
      </p>
    </div>
  `
}

export async function sendPurchaseConfirmationEmail(userId: string, invoiceUrl?: string) {
  const apiKey = process.env.SENDGRID_API_KEY
  if (!apiKey) {
    logger.error("[sendPurchaseConfirmationEmail] SENDGRID_API_KEY is not set")
    return { success: false, error: "Email service not configured" }
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://heysquib.com"

  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      logger.error("[sendPurchaseConfirmationEmail] User not found")
      return { success: false, error: "User not found" }
    }

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1a1a1a;">
        <div style="text-align: left; margin-bottom: 30px;">
          <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
               alt="Squib Logo" 
               style="width: 90px; height: auto; max-width: 100%;" />
        </div>
        
        <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Payment Confirmed ✅</h1>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${formatFirstName(user.fullName)},</p>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          This email confirms that we've successfully processed your payment for Squib ${user.plan?.charAt(0).toUpperCase() + user.plan?.slice(1)}.
        </p>
        
        <div style="background-color: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
          <h3 style="color: #1a1a1a; margin-top: 0;">Payment Details:</h3>
          <p style="color: #1a1a1a; font-size: 16px; margin: 5px 0;">
            Plan: <strong>Squib ${user.plan?.charAt(0).toUpperCase() + user.plan?.slice(1)}</strong><br>
            Status: <strong>Active</strong>
          </p>
          ${
            invoiceUrl
              ? `
            <div style="margin-top: 15px;">
              <a href="${invoiceUrl}" 
                 style="color: #8b5cf6; text-decoration: none; font-weight: 500;">
                Download Invoice →
              </a>
            </div>
          `
              : ""
          }
        </div>
        
        <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">
          You can manage your subscription anytime from your account settings:
        </p>
        
        <div style="text-align: center; margin: 30px 0;">
          <a href="${appUrl}/dashboard/settings/subscription" 
             style="background-color: #8b5cf6; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold; font-size: 16px;">
            Manage Subscription
          </a>
        </div>
        
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
        
        <p style="color: #6b7280; font-size: 14px;">
          Thank you for your business!<br>
          The Squib Team<br>
          <a href="https://heysquib.com" style="color: #8b5cf6;">heysquib.com</a>
        </p>
      </div>
    `

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: user.email, name: user.fullName }],
            subject: "Payment Confirmation - Squib",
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
      logger.error(`[sendPurchaseConfirmationEmail] Failed to send email: ${response.statusText}`)
      return { success: false, error: `Failed to send email: ${response.statusText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error("[sendPurchaseConfirmationEmail] Error:", error)
    return { success: false, error: "Failed to send confirmation email" }
  }
}
