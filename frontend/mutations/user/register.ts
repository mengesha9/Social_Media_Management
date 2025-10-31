"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { sendWelcomeEmail } from "@/utils/sendWelcomeEmail"
import { sendVerificationEmailOnSignup } from "@/utils/sendVerificationEmailOnSignup"
import Stripe from "stripe"
import { z } from "zod"
import { db, userMetadataTable } from "@squib/db"

type RegistrationData = z.infer<typeof signUpSchema>

interface LocationData {
  timezone?: string
  country: string
  region?: string
  city?: string
  zip?: string
}

export default async function register(
  values: RegistrationData,
  locationData: LocationData | null,
) {
  console.log('[REGISTER] Starting registration for:', values.email)
  const stripeSk = getPrivateEnv("STRIPE_SK")
  if (!stripeSk) {
    console.error('[REGISTER] STRIPE_SK is not set')
    return { data: null, error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(stripeSk, {
    apiVersion: "2025-02-24.acacia",
  })

  if (!stripe) {
    return { data: null, error: "Failed to create stripe" }
  }

  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    console.error('[REGISTER] Validation failed:', validationResult.error)
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  let customer: Stripe.Customer | null = null
  try {
    console.log('[REGISTER] Creating Stripe customer for:', userData.email)
    customer = await stripe.customers.create({
      email: userData.email,
      name: userData.fullName,
    })
    if (!customer) {
      console.error('[REGISTER] Failed to create Stripe customer')
      return { data: null, error: "Failed to create stripe customer" }
    }
    console.log('[REGISTER] Stripe customer created:', customer.id)

    console.log('[REGISTER] Signing up user with Supabase...')
    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          stripe_customer_id: customer.id,
          pending_access: 1,
          onboard_complete: false,
          we_verified_email: false,
        },
      },
    })

    if (response.error) {
      console.error('[REGISTER] Supabase signup error:', response.error)
      throw new Error(response.error.code)
    }

    if (!response.data.user) {
      console.error('[REGISTER] User not created - no user data returned')
      throw new Error("User not created")
    }
    
    console.log('[REGISTER] User created successfully:', response.data.user.id)

    if (process.env.NODE_ENV === "production") {
      sendRegisterMessage(response.data.user)
    }

    // Send verification email
    const verificationEmailResult = await sendVerificationEmailOnSignup({
      id: response.data.user.id,
      email: response.data.user.email || userData.email,
      fullName: userData.fullName,
    })

    if (locationData) {
      console.log('[REGISTER] Inserting user metadata:', locationData)
      await db.insert(userMetadataTable).values({
        userId: response.data.user.id,
        timezone: locationData.timezone,
        country: locationData.country,
        state: locationData.region,
        city: locationData.city,
        zip: locationData.zip,
      })
      console.log('[REGISTER] User metadata inserted successfully')
    }

    if (!verificationEmailResult.success) {
      // Don't fail the registration if verification email fails
    }

    // Send welcome email
    const welcomeEmailResult = await sendWelcomeEmail(response.data.user.id)
    if (!welcomeEmailResult.success) {
      // Don't fail the registration if welcome email fails
    }

    console.log('[REGISTER] Registration completed successfully for:', userData.email)
    return { data: true, error: null }
  } catch (error) {
    console.error('[REGISTER] Registration failed with error:', error)
    if (customer) {
      console.log('[REGISTER] Cleaning up Stripe customer:', customer.id)
      // cleanup
      try {
        await stripe.customers.del(customer.id)
      } catch (cleanupError) {
        console.error('[REGISTER] Failed to cleanup Stripe customer:', cleanupError)
      }
    }
    if (error instanceof Error) {
      console.error('[REGISTER] Error message:', error.message)
      // Provide a user-friendly error message for common issues
      if (error.message.includes('Expired API Key') || error.message.includes('api_key_expired')) {
        return { data: null, error: "Registration temporarily unavailable. Please contact support." }
      }
      return { data: null, error: error.message }
    }
    console.error('[REGISTER] Unknown error type')
    return { data: null, error: "Failed to create user account" }
  }
}
