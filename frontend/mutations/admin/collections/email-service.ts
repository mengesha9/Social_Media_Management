interface EmailData {
  email: string
  fullName: string
  tempPassword: string
}

interface NewsletterEmailData {
  email: string
}

interface EmailResponse {
  success: boolean
  error?: string
}

/**
 * Sends a welcome email with account credentials
 */
export async function sendWelcomeEmail(
  emailData: EmailData,
  apiKey: string
): Promise<EmailResponse> {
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
            subject: "Welcome to Persona by Squib - Your Account Details",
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
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Welcome to Persona by Squib!</h2>
                <p>Hello ${emailData.fullName},</p>
                <p>Your account has been created with the following credentials:</p>
                <div style="background-color: #f3f4f6; padding: 20px; border-radius: 4px; margin: 20px 0;">
                  <p><strong>Email:</strong> ${emailData.email}</p>
                  <p><strong>Temporary Password:</strong> ${emailData.tempPassword}</p>
                </div>
                <p>Please log in using these credentials and change your password immediately for security purposes.</p>
                <p>If you didn't request this account, please contact us immediately.</p>
              </div>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      return {
        success: false,
        error: `Failed to send welcome email: ${response.statusText}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? `Email sending error: ${error.message}`
          : "Unknown error sending email",
    }
  }
}

/**
 * Sends a confirmation email for the newsletter
 */
export async function sendEmailNewsletterWelcomeEmail(
  emailData: NewsletterEmailData
): Promise<EmailResponse> {
  // Get the API key from environment variables
  const apiKey = process.env.SENDGRID_API_KEY

  if (!apiKey) {
    return {
      success: false,
      error: "SendGrid API key is not configured",
    }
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
            to: [{ email: emailData.email }],
            subject: "You're on the SquibLabs Newsletter!",
          },
        ],
        from: {
          email: "newsletter@heysquib.com",
          name: "SquibLabs",
        },
        content: [
          {
            type: "text/html",
            value: `
              <!DOCTYPE html>
              <html lang="en">
              <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Welcome to Squib Newsletter</title>
              </head>
              <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
                  
                  <!-- Header -->
                  <div style="padding: 40px 40px 20px 40px; text-align: center; background: linear-gradient(135deg, #9153C5 0%, #7e44b8 100%);">
                    <h1 style="color: #ffffff; font-size: 28px; font-weight: bold; margin: 0; letter-spacing: -0.5px;">
                      squib
                    </h1>
                  </div>
                  
                  <!-- Hero Section -->
                  <div style="padding: 40px 40px 30px 40px; text-align: center; background-color: #ffffff;">
                    <p style="color: #9153C5; font-size: 14px; font-weight: 600; margin: 0 0 16px 0; text-transform: uppercase; letter-spacing: 0.5px;">
                      WELCOME TO SQUIB
                    </p>
                    
                    <h2 style="color: #1e293b; font-size: 32px; font-weight: bold; margin: 0 0 16px 0; line-height: 1.2; letter-spacing: -0.5px;">
                      Your Digital Twin Awaits
                    </h2>
                    
                    <p style="color: #64748b; font-size: 18px; margin: 0 0 32px 0; line-height: 1.5;">
                      Hey, you're now part of our exclusive community. Get ready for insights on autonomous growth and custom-built digital personas.
                    </p>
                    
                    <!-- CTA Button -->
                    <div style="margin: 32px 0;">
                      <a href="https://cal.com/team/squib/demo" style="display: inline-block; background: linear-gradient(135deg, #9153C5 0%, #7e44b8 100%); color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 8px; font-weight: 600; font-size: 16px; box-shadow: 0 4px 14px rgba(145, 83, 197, 0.3);">
                        Book Your Demo
                      </a>
                    </div>
                  </div>
                  
                  <!-- Visual Card Section -->
                  <div style="padding: 0 40px 40px 40px;">
                    <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 16px; padding: 32px; text-align: center; border: 1px solid #e2e8f0;">
                      <div style="background: linear-gradient(135deg, #9153C5 0%, #7e44b8 100%); width: 120px; height: 50px; border-radius: 8px; margin: 0 auto 20px auto; display: flex; align-items: center; justify-content: center;">
                        <span style="color: #ffffff; font-size: 18px; font-weight: bold;">SquibLabs</span>
                      </div>
                      
                      <h3 style="color: #1e293b; font-size: 20px; font-weight: bold; margin: 0 0 12px 0;">
                        Launch Agents That Grow Your Brand Autonomously
                      </h3>
                      
                      <p style="color: #64748b; font-size: 14px; margin: 0; line-height: 1.5;">
                        Custom-built digital twins that sound like you and drive effortless growth across all your social platforms.
                      </p>
                    </div>
                  </div>
                  
                  <!-- Features Section -->
                  <div style="padding: 0 40px 40px 40px;">
                    <h3 style="color: #1e293b; font-size: 18px; font-weight: bold; margin: 0 0 24px 0; text-align: center;">
                      What You'll Get From Our Newsletter
                    </h3>
                    
                    <div style="display: flex; flex-direction: column; gap: 16px;">
                      <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 24px; height: 24px; background-color: #9153C5; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                          <span style="color: #ffffff; font-size: 12px;">✓</span>
                        </div>
                        <span style="color: #334155; font-size: 14px; font-weight: 500;">Latest autonomous agent updates and features</span>
                      </div>
                      
                      <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 24px; height: 24px; background-color: #9153C5; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                          <span style="color: #ffffff; font-size: 12px;">✓</span>
                        </div>
                        <span style="color: #334155; font-size: 14px; font-weight: 500;">Exclusive insights on digital twin technology</span>
                      </div>
                      
                      <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 24px; height: 24px; background-color: #9153C5; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                          <span style="color: #ffffff; font-size: 12px;">✓</span>
                        </div>
                        <span style="color: #334155; font-size: 14px; font-weight: 500;">Success stories and growth strategies</span>
                      </div>
                      
                      <div style="display: flex; align-items: center; gap: 12px;">
                        <div style="width: 24px; height: 24px; background-color: #9153C5; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                          <span style="color: #ffffff; font-size: 12px;">✓</span>
                        </div>
                        <span style="color: #334155; font-size: 14px; font-weight: 500;">Early access to new templates and features</span>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Secondary CTA -->
                  <div style="padding: 0 40px 40px 40px; text-align: center;">
                    <p style="color: #64748b; font-size: 16px; margin: 0 0 20px 0;">
                      Ready to see your digital twin in action?
                    </p>
                    <a href="https://heysquib.com" style="color: #9153C5; text-decoration: none; font-weight: 600; font-size: 16px; border-bottom: 1px solid #9153C5;">
                      Explore Squib Platform →
                    </a>
                  </div>
                  
                  <!-- Footer -->
                  <div style="padding: 32px 40px; background-color: #f8fafc; border-top: 1px solid #e2e8f0;">
                    <div style="text-align: center;">
                      <p style="color: #64748b; font-size: 14px; margin: 0 0 8px 0;">
                        <strong>SquibLabs</strong> - Building AI to model humans at scale
                      </p>
                      
                      <div style="margin: 16px 0;">
                        <a href="#" style="color: #9153C5; text-decoration: none; font-size: 12px; margin: 0 12px;">
                          Unsubscribe
                        </a>
                        <span style="color: #cbd5e1;">|</span>
                        <a href="https://www.heysquib.com/contact" style="color: #9153C5; text-decoration: none; font-size: 12px; margin: 0 12px;">
                          Contact Us
                        </a>
                      </div>
                    </div>
                  </div>
                  
                </div>
              </body>
              </html>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      return {
        success: false,
        error: `Failed to send newsletter welcome email: ${response.statusText}`,
      }
    }

    return { success: true }
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? `Email sending error: ${error.message}`
          : "Unknown error sending email",
    }
  }
}
