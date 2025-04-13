"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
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

    const verificationUrl = `${APP_URL}/auth/verify?token=${encodeURIComponent(data.id)}`

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: data.email, name: data.fullName }],
            subject: "Verify Your Squib Account",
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
                    <h2>Email Verification</h2>
                    <p>Hello ${data.fullName},</p>
                    <p>Please verify your email address by clicking the button below:</p>
                    <div style="text-align: center; margin: 30px 0;">
                      <a href="${verificationUrl}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                        Verify Email
                      </a>
                    </div>
                    <p>If you didn't request this verification, you can safely ignore this email.</p>
                    <p>This link will expire in 24 hours.</p>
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
  } catch (error) {
    return { data: null, error: "Failed to send verification email" }
  }
}
