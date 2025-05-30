"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { db, usersTable } from "@squib/db"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { eq } from "drizzle-orm"
import { sendPasswordResetEmail } from "./email-service"
import { generateSecurePassword } from "./password-generator"

interface ResendPasswordResponse {
  success: boolean
  error?: string
}

/**
 * Resends password to a user by generating a new one and emailing it
 */
export async function resendPassword(userId: string): Promise<ResendPasswordResponse> {
  try {
    // Validate environment variables
    const SENDGRID_KEY = getPrivateEnv("SENDGRID_API_KEY")
    const SUPABASE_URL = getPrivateEnv("NEXT_PUBLIC_SUPABASE_URL")
    const SUPABASE_SERVICE_ROLE = getPrivateEnv("SUPABASE_SERVICE_ROLE_KEY")

    if (!SENDGRID_KEY) {
      throw new Error("SENDGRID_API_KEY is not set")
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      throw new Error("Supabase credentials are not set")
    }

    // Get user information
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
    })

    if (!user) {
      return {
        success: false,
        error: "User not found",
      }
    }

    if (!user.email || !user.fullName) {
      return {
        success: false,
        error: "User email or name is missing",
      }
    }

    // Generate new secure password
    const newPassword = generateSecurePassword()

    // Update password using Supabase admin client
    const adminClient = createSupabaseClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    const { error: updateError } = await adminClient.auth.admin.updateUserById(
      userId,
      { password: newPassword }
    )

    if (updateError) {
      console.error("Failed to update password:", updateError)
      return {
        success: false,
        error: `Failed to update password: ${updateError.message}`,
      }
    }

    // Send email with new credentials
    const emailResult = await sendPasswordResetEmail(
      {
        email: user.email,
        fullName: user.fullName,
        tempPassword: newPassword,
      },
      SENDGRID_KEY
    )

    if (!emailResult.success) {
      return {
        success: false,
        error: `Password updated but failed to send email: ${emailResult.error}`,
      }
    }

    return {
      success: true,
    }
  } catch (error) {
    console.error("Resend password error:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to resend password",
    }
  }
} 