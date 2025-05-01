"use server"

import { createClient as createServerClient } from "@/lib/supabase/server"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { headers } from "next/headers"

export async function sendPasswordResetEmail(email: string) {
  try {
    const headersList = await headers()
    const APP_URL = headersList.get("X-App-Url")
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")

    if (!APP_URL) {
      return { data: null, error: "App URL not found" }
    }
    if (!SENDGRID_KEY) {
      return { data: null, error: "SendGrid API key not found" }
    }

    // The reset password redirect URL - make sure it includes the email to help with the verification step
    const redirectUrl = `${APP_URL}/accounts/forgot-password?email=${encodeURIComponent(email)}&verification=true`

    try {
      // Use the regular client for standard auth operations
      const supabase = await createServerClient()
      
      // Important: Do NOT use additional email sending here. Let Supabase handle the email delivery.
      // We'll just use the built-in Supabase email delivery, which already includes the token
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

      // Return success - Supabase has sent the email
      console.log(`Password reset email sent to ${email} via Supabase. Redirect URL: ${redirectUrl}`)
      return { data: true, error: null }
    } catch (error) {
      console.error("Password reset error:", error)
      return { data: null, error: "Failed to send password reset email" }
    }
  } catch (error) {
    console.error("Password reset email error:", error)
    return { data: null, error: "Failed to send password reset email" }
  }
} 