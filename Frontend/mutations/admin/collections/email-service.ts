interface EmailData {
  email: string
  fullName: string
  tempPassword: string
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
            subject: "Welcome to Squib - Your Account Details",
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Agents by Squib",
        },
        content: [
          {
            type: "text/html",
            value: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Welcome to Squib!</h2>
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
 * Sends a password reset email with new credentials
 */
export async function sendPasswordResetEmail(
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
            subject: "Your Squib Password Has Been Reset",
          },
        ],
        from: {
          email: "matt@heysquib.com",
          name: "Agents by Squib",
        },
        content: [
          {
            type: "text/html",
            value: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Password Reset</h2>
                <p>Hello ${emailData.fullName},</p>
                <p>Your password has been reset. Here are your new login credentials:</p>
                <div style="background-color: #f3f4f6; padding: 20px; border-radius: 4px; margin: 20px 0;">
                  <p><strong>Email:</strong> ${emailData.email}</p>
                  <p><strong>New Temporary Password:</strong> ${emailData.tempPassword}</p>
                </div>
                <p><strong>Important:</strong> Please log in using these credentials and change your password immediately for security purposes.</p>
                <p>If you didn't request this password reset, please contact us immediately at support@heysquib.com.</p>
                <br>
                <p>Best regards,<br>The Squib Team</p>
              </div>
            `,
          },
        ],
      }),
    })

    if (!response.ok) {
      return {
        success: false,
        error: `Failed to send password reset email: ${response.statusText}`,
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
