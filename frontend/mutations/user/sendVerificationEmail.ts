"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { formatFirstName } from "@/utils/formatFirstName"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"

export async function sendVerificationEmail(email: string) {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")

    if (!APP_URL) {
      return { data: null, error: "App URL not found" }
    }
    if (!SENDGRID_KEY) {
      return { data: null, error: "SendGrid API Key not found" }
    }

    const { data, error } = await getUserInfo()
    if (!data || error) {
      return { data: null, error: "User not found" }
    }

    if (data.emailVerified) {
      return { data: null, error: "User already verified" }
    }
    if (data.email !== email) {
      return { data: null, error: "Not your email" }
    }

    const verificationUrl = `${APP_URL}/api/auth/verify?token=${encodeURIComponent(data.id)}`

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: data.email, name: data.fullName || "there" }],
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
                  <img src="https://heysquib.com/branding/internal/logo-desktop.svg" 
                       alt="Squib Logo" 
                       style="width: 90px; height: auto; max-width: 100%;" />
                </div>
                
                <h1 style="color: #1a1a1a; font-size: 28px; margin-bottom: 20px;">Verify Your Email Address</h1>
                
                <p style="color: #1a1a1a; font-size: 16px; line-height: 1.6;">Hi ${formatFirstName(data.fullName)},</p>
                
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
      return { data: null, error: "Failed to send verification email" }
    }

    return { data: true, error: null }
  } catch {
    return { data: null, error: "Failed to send verification email" }
  }
}
