/**
 * The subject of the verification email
 */
export const VERIFICATION_EMAIL_SUBJECT = "Verify Your Email - Squib AI Agents"

/**
 * The content of the verification email
 * @param name - The name of the user
 * @param newVerificationUrl - The new verification URL
 * @returns The content of the verification email
 */
export const VERIFICATION_EMAIL_CONTENT = (
  name: string,
  newVerificationUrl: string
) => `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="text-align: center; margin-bottom: 30px;">
            <img src="https://heysquib.com/logo.png" alt="Squib Logo" style="max-width: 150px;" />
        </div>
        <h2 style="color: #4F46E5; margin-bottom: 20px;">Verify Your Email Address</h2>
        <p style="color: #374151; font-size: 16px;">Hello ${name},</p>
        <p style="color: #374151; font-size: 16px;">Welcome to Squib AI Agents! Please verify your email address by clicking the button below:</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="${newVerificationUrl}" 
                style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 600;">
            Verify Email Address
            </a>
        </div>
        <p style="color: #6B7280; font-size: 14px;">If you didn't request this verification, you can safely ignore this email.</p>
        <p style="color: #6B7280; font-size: 14px;">This verification link will expire in 24 hours.</p>
        <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #E5E7EB; text-align: center;">
            <p style="color: #6B7280; font-size: 12px;">
            Squib AI Agents<br/>
            Sent by Squib - AI Agents for Everyone
            </p>
        </div>
    </div>
`
