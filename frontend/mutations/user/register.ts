"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { sendVerificationEmailOnSignup } from "@/utils/sendVerificationEmailOnSignup"
import { sendWelcomeEmail } from "@/utils/sendWelcomeEmail"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { db, userMetadataTable } from "@squib/db"
import logger from "@squib/logger"
import Stripe from "stripe"
import { z } from "zod"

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
  logger.info("Starting registration", { email: values.email })
  const stripeSk = getPrivateEnv("STRIPE_SK")
  if (!stripeSk) {
    logger.error("STRIPE_SK is not set")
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
    logger.error("Registration validation failed", { error: validationResult.error })
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  let customer: Stripe.Customer | null = null
  try {
    logger.info("Creating Stripe customer", { email: userData.email })
    customer = await stripe.customers.create({
      email: userData.email,
      name: userData.fullName,
    })
    if (!customer) {
      logger.error("Failed to create Stripe customer")
      return { data: null, error: "Failed to create stripe customer" }
    }
    logger.info("Stripe customer created", { customerId: customer.id })

    logger.info("Signing up user with Supabase")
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
      logger.error("Supabase signup error", { error: response.error })
      throw new Error(response.error.code)
    }

    if (!response.data.user) {
      logger.error("User not created - no user data returned")
      throw new Error("User not created")
    }

    logger.info("User created successfully", { userId: response.data.user.id })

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
      logger.info("Inserting user metadata", {
        country: locationData.country,
        city: locationData.city,
      })
      await db.insert(userMetadataTable).values({
        userId: response.data.user.id,
        timezone: locationData.timezone,
        country: locationData.country,
        state: locationData.region,
        city: locationData.city,
        zip: locationData.zip,
      })
      logger.info("User metadata inserted successfully")
    }

    if (!verificationEmailResult.success) {
      // Don't fail the registration if verification email fails
    }

    // Send welcome email
    const welcomeEmailResult = await sendWelcomeEmail(response.data.user.id)
    if (!welcomeEmailResult.success) {
      // Don't fail the registration if welcome email fails
    }

    logger.info("Registration completed successfully", { email: userData.email })
    return { data: true, error: null }
  } catch (error) {
    logger.error("Registration failed with error", {
      error: error instanceof Error ? error.message : String(error),
    })
    if (customer) {
      logger.info("Cleaning up Stripe customer", { customerId: customer.id })
      // cleanup
      try {
        await stripe.customers.del(customer.id)
      } catch (cleanupError) {
        logger.error("Failed to cleanup Stripe customer", {
          error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        })
      }
    }
    if (error instanceof Error) {
      // Provide a user-friendly error message for common issues
      if (error.message.includes("Expired API Key") || error.message.includes("api_key_expired")) {
        return {
          data: null,
          error: "Registration temporarily unavailable. Please contact support.",
        }
      }
      return { data: null, error: error.message }
    }
    logger.error("Unknown error type during registration")
    return { data: null, error: "Failed to create user account" }
  }
}
