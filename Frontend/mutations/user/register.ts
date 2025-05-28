/**
 * User Registration Server Action
 *
 * This file handles the complete user registration flow including:
 * - Form validation using Zod schema
 * - Stripe customer creation for billing
 * - Supabase user account creation with metadata
 * - Slack notification for new registrations
 * - Proper error handling and rollback mechanisms
 *
 * The registration process follows a transactional approach where failures
 * in later steps trigger rollback of earlier operations (e.g., Stripe customer deletion).
 *
 * @author Squib Labs
 * @since 1.0.0
 */

"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { z } from "zod"

/**
 * Type definition for registration form data
 */
type RegistrationData = z.infer<typeof signUpSchema>

/**
 * Type definition for registration response
 */
type RegistrationResponse = {
  data: boolean | null
  error: string | null
}

const DEFAULT_USER_METADATA = {
  pending_access: 0,
  onboard_complete: false,
} as const

/**
 * User Registration Server Action
 *
 * Handles the complete user registration process including Stripe customer creation,
 * Supabase user account setup, and optional Slack notifications. Implements proper
 * error handling with rollback mechanisms to maintain data consistency.
 *
 * @param values - The registration form data (email, password, fullName)
 * @param isRegistered - Whether the user should be marked as registered (default: true)
 * @returns Promise containing success status and any error messages
 */
export default async function registerUser(
  values: RegistrationData,
  isRegistered: boolean = true
): Promise<RegistrationResponse> {
  // Validate input data
  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  // Step 2: Create Supabase user account
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  try {
    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          timezone,
          ...DEFAULT_USER_METADATA,
          isRegistered,
        },
      },
    })

    if (response.error) {
      return {
        data: null,
        error: `Supabase create user error: ${response.error.code}, Message: ${response.error.message}, Reason: ${response.error.cause}`,
      }
    }

    if (!response.data.user) {
      return { data: null, error: "User not created" }
    }

    if (process.env.NODE_ENV === "production") {
      sendRegisterMessage(response.data.user)
    }

    return { data: true, error: null }
  } catch (error) {
    console.error("Supabase user creation error:", error)
    return { data: null, error: "Failed to create user account" }
  }
}
