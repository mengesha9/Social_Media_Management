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
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { User } from "@supabase/supabase-js"
import Stripe from "stripe"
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

/**
 * Stripe API configuration
 */
const STRIPE_CONFIG = {
  apiVersion: "2025-02-24.acacia" as const,
} as const

/**
 * Default user metadata for new registrations
 */
const DEFAULT_USER_METADATA = {
  pending_access: 0,
  onboard_complete: false,
} as const

/**
 * Creates a Stripe customer for the new user
 */
async function createStripeCustomer(
  stripe: Stripe,
  userData: RegistrationData
): Promise<{ customer: Stripe.Customer | null; error: string | null }> {
  try {
    const customer = await stripe.customers.create({
      email: userData.email,
      name: userData.fullName,
    })

    if (!customer) {
      return { customer: null, error: "Failed to create Stripe customer" }
    }

    return { customer, error: null }
  } catch (error) {
    console.error("Stripe customer creation error:", error)
    return { customer: null, error: "Failed to create Stripe customer" }
  }
}

/**
 * Creates a Supabase user account with metadata
 */
async function createSupabaseUser(
  userData: RegistrationData,
  stripeCustomerId: string,
  isRegistered: boolean
): Promise<{ user: User | null; error: string | null }> {
  const supabase = await createClient()
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  try {
    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          stripe_customer_id: stripeCustomerId,
          timezone,
          ...DEFAULT_USER_METADATA,
          isRegistered,
        },
      },
    })

    if (response.error) {
      return {
        user: null,
        error: `Supabase create user error: ${response.error.code}, Message: ${response.error.message}, Reason: ${response.error.cause}`,
      }
    }

    if (!response.data.user) {
      return { user: null, error: "User not created" }
    }

    return { user: response.data.user, error: null }
  } catch (error) {
    console.error("Supabase user creation error:", error)
    return { user: null, error: "Failed to create user account" }
  }
}

/**
 * Sends a Slack notification for new user registration
 * This is a non-blocking operation that won't fail the registration if it errors
 */
async function notifySlackRegistration(user: User): Promise<void> {
  // Only send notifications in production
  if (process.env.NODE_ENV !== "production") {
    return
  }

  try {
    console.log("User created successfully, sending Slack notification...")
    await sendRegisterMessage(user)
    console.log("Slack notification sent successfully")
  } catch (error) {
    console.error("Error sending Slack notification (non-blocking):", error)
    // Don't throw - we don't want Slack failures to break registration
  }
}

/**
 * Performs cleanup by deleting the Stripe customer
 */
async function cleanupStripeCustomer(
  stripe: Stripe,
  customerId: string
): Promise<void> {
  try {
    await stripe.customers.del(customerId)
    console.log(`Cleaned up Stripe customer: ${customerId}`)
  } catch (error) {
    console.error(`Failed to cleanup Stripe customer ${customerId}:`, error)
    // Log but don't throw - cleanup failures shouldn't break the error flow
  }
}

/**
 * Initializes and validates the Stripe client
 */
function initializeStripe(): { stripe: Stripe | null; error: string | null } {
  const stripeSecretKey = getPrivateEnv("STRIPE_SK")

  if (!stripeSecretKey) {
    return { stripe: null, error: "STRIPE_SECRET_KEY is not set" }
  }

  try {
    const stripe = new Stripe(stripeSecretKey, STRIPE_CONFIG)
    return { stripe, error: null }
  } catch (error) {
    console.error("Failed to initialize Stripe:", error)
    return { stripe: null, error: "Failed to create Stripe client" }
  }
}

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

  const userData = validationResult.data

  // Initialize Stripe client
  const { stripe, error: stripeError } = initializeStripe()
  if (!stripe || stripeError) {
    return { data: null, error: stripeError }
  }

  // Step 1: Create Stripe customer
  const { customer, error: customerError } = await createStripeCustomer(
    stripe,
    userData
  )
  if (!customer || customerError) {
    return { data: null, error: customerError }
  }

  // Step 2: Create Supabase user account
  const { user, error: userError } = await createSupabaseUser(
    userData,
    customer.id,
    isRegistered
  )

  if (!user || userError) {
    // Rollback: Delete the Stripe customer since user creation failed
    await cleanupStripeCustomer(stripe, customer.id)
    return { data: null, error: userError }
  }

  // Step 3: Send Slack notification (non-blocking)
  await notifySlackRegistration(user)

  // Registration completed successfully
  return { data: true, error: null }
}
