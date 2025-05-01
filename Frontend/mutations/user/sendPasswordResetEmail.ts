"use server"

import { createClient as createServerClient } from "@/lib/supabase/server"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { createClient } from "@supabase/supabase-js"
import { headers } from "next/headers"

export async function sendPasswordResetEmail(email: string) {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")
    const SUPABASE_SERVICE_ROLE_KEY = getPrivateEnv("SUPABASE_SERVICE_ROLE_KEY")
    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL

    if (!APP_URL) {
      return { data: null, error: "App URL not found" }
    }
    if (!SENDGRID_KEY) {
      return { data: null, error: "SendGrid API key not found" }
    }

    // The reset password redirect URL - this is where users will land after clicking the link
    const redirectUrl = `${APP_URL}/accounts/forgot-password`

    // If we have the service role key, use the admin API for more control
    if (SUPABASE_SERVICE_ROLE_KEY && SUPABASE_URL) {
      try {
        // Create a Supabase client with the service role key for admin operations
        const supabaseAdmin = createClient(
          SUPABASE_URL,
          SUPABASE_SERVICE_ROLE_KEY,
          {
            auth: {
              autoRefreshToken: false,
              persistSession: false
            }
          }
        )
        
        // Use the admin API to generate a password reset link
        const { data, error: resetError } = await supabaseAdmin.auth.admin.generateLink({
          type: 'recovery',
          email,
          options: {
            redirectTo: redirectUrl,
          }
        })

        // For security, never reveal if a user exists or not
        if (resetError) {
          console.error("Password reset error:", resetError)
          
          // If it's because the user doesn't exist, don't reveal that
          if (resetError.message?.includes("User not found")) {
            console.log(`Password reset requested for non-existent email: ${email}`)
            return { data: true, error: null }
          }
          
          // If there's an auth error with the admin API, fall back to regular method
          console.log("Admin API error, falling back to regular method")
          return await sendPasswordResetEmailFallback(email, redirectUrl, SENDGRID_KEY)
        }

        // Extract the token from the action link that Supabase generated
        if (!data || !data.properties || !data.properties.action_link) {
          console.error("Failed to get action link from generateLink response")
          return await sendPasswordResetEmailFallback(email, redirectUrl, SENDGRID_KEY)
        }

        // Extract the token from the action_link
        const actionLink = new URL(data.properties.action_link)
        const token = actionLink.searchParams.get('token')
        
        if (!token) {
          console.error("Failed to extract token from action link")
          return await sendPasswordResetEmailFallback(email, redirectUrl, SENDGRID_KEY)
        }

        // Create our own reset URL with the extracted token
        const resetUrl = `${redirectUrl}?token=${token}&email=${encodeURIComponent(email)}`
        
        // Send a custom password reset email via SendGrid with the actual reset link
        await sendCustomEmail(email, resetUrl, SENDGRID_KEY)
        
        return { data: true, error: null }
      } catch (error) {
        console.error("Error with admin API:", error)
        // If anything goes wrong with the admin API approach, fall back to the regular method
        return await sendPasswordResetEmailFallback(email, redirectUrl, SENDGRID_KEY)
      }
    } else {
      console.log("Service role key or URL not found, using fallback method")
      return await sendPasswordResetEmailFallback(email, redirectUrl, SENDGRID_KEY)
    }
  } catch (error) {
    console.error("Password reset email error:", error)
    return { data: null, error: "Failed to send password reset email" }
  }
}

// Fallback method that uses the regular reset password API
async function sendPasswordResetEmailFallback(email: string, redirectUrl: string, SENDGRID_KEY: string) {
  try {
    // Use the regular client for standard auth operations
    const supabase = await createServerClient()
    
    // Generate the reset password link with Supabase's standard method
    // The redirectTo is critical - it's where Supabase will redirect after email link click
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    })

    // For security, never reveal if a user exists or not
    if (resetError) {
      console.error("Password reset fallback error:", resetError)
      
      // If it's because the user doesn't exist, don't reveal that
      if (resetError.message?.includes("User not found")) {
        console.log(`Password reset requested for non-existent email: ${email}`)
        return { data: true, error: null }
      }
      
      // For other errors, return a generic error
      return { data: null, error: "Failed to send password reset email" }
    }

    // Send detailed notification email via SendGrid explaining how to find the Supabase email
    try {
      await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${SENDGRID_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [
            {
              to: [{ email }],
              subject: "Reset Your Squib Password",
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
                  <h2>Reset Your Password</h2>
                  <p>Hello,</p>
                  <p>We received a request to reset your password.</p>
                  <p><strong>Important:</strong> We've sent a separate email with your password reset link from Supabase Auth.</p>
                  <p>Please check your inbox for an email from <strong>noreply@mail.app.supabase.io</strong> with the subject <strong>"Reset Your Password"</strong>.</p>
                  <p>Click the "Reset password" button in that email to set a new password.</p>
                  <p>The link will take you directly to the password reset page. This link will expire in 24 hours.</p>
                  <hr>
                  <p>If you didn't request a password reset, you can safely ignore this email.</p>
                </div>
              `,
            },
          ],
        }),
      })
    } catch (error) {
      console.error("Error sending notification email:", error)
      // Even if the notification fails, the reset email was sent by Supabase
    }

    return { data: true, error: null }
  } catch (error) {
    console.error("Password reset fallback error:", error)
    return { data: null, error: "Failed to send password reset email" }
  }
}

// Helper to send custom email via SendGrid
async function sendCustomEmail(email: string, resetUrl: string, SENDGRID_KEY: string) {
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SENDGRID_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [
        {
          to: [{ email }],
          subject: "Reset Your Squib Password",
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
              <h2>Reset Your Password</h2>
              <p>Hello,</p>
              <p>We received a request to reset your password. Click the button below to set a new password:</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetUrl}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                  Reset Password
                </a>
              </div>
              <p style="margin-top: 20px;">If the button doesn't work, copy and paste this URL into your browser:</p>
              <p style="word-break: break-all; background-color: #f4f4f4; padding: 10px; border-radius: 4px; font-size: 13px;">${resetUrl}</p>
              
              <div style="margin-top: 30px; padding: 15px; background-color: #f9f9f9; border-radius: 4px;">
                <p style="font-weight: bold;">Alternatively, you can use this verification code to reset your password:</p>
                <p style="font-size: 24px; letter-spacing: 5px; text-align: center; font-family: monospace; font-weight: bold; padding: 10px; background-color: #eee; border-radius: 4px;">${new URL(resetUrl).searchParams.get('token')}</p>
                <p style="font-size: 13px; color: #666;">Enter this code on the password reset page if the link doesn't work.</p>
              </div>
              
              <p>If you didn't request a password reset, you can safely ignore this email.</p>
              <p>This link will expire in 24 hours.</p>
            </div>
          `,
        },
      ],
    }),
  })

  if (!response.ok) {
    console.error("SendGrid API error:", await response.text())
    throw new Error("Failed to send password reset email")
  }
} 