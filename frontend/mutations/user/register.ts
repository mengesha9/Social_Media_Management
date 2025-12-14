"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { sendVerificationEmailOnSignup } from "@/utils/sendVerificationEmailOnSignup"
import { sendWelcomeEmail } from "@/utils/sendWelcomeEmail"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { db, userMetadataTable } from "@squib/db"
import logger from "@squib/logger"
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

  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    logger.error("Registration validation failed", { error: validationResult.error })
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  try {
    const response = await supabase.auth.signUp({
      email: userData.email,
      password: userData.password,
      options: {
        data: {
          full_name: userData.fullName,
          email: userData.email,
          pending_access: 1,
          stripe_customer_id: "",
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

    // Track referral if code was provided
    if (values.referralCode) {
      try {
        // Try multiple environment variable names for compatibility
        const expressUrl =
          process.env.EXPRESS_API_URL || process.env.EXPRESS_URL || "http://localhost:8081"
        const expressSecret = process.env.EXPRESS_SECRET

        if (!expressSecret) {
          logger.error("EXPRESS_SECRET not found - cannot track referral", {
            userId: response.data.user.id,
            referralCode: values.referralCode,
            hasExpressUrl: !!expressUrl,
          })
        } else {
          const referralResponse = await fetch(`${expressUrl}/referrals/track`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Express-Secret": expressSecret,
            },
            body: JSON.stringify({
              referralCode: values.referralCode,
              referredEmail: userData.email,
              referredName: userData.fullName,
              referredUserId: response.data.user.id,
            }),
          })

          const responseData = await referralResponse
            .json()
            .catch(() => ({ error: "Failed to parse response" }))

          if (referralResponse.ok) {
            logger.info("Referral tracked successfully", {
              userId: response.data.user.id,
              referralCode: values.referralCode,
              referralId: responseData.data?.referralId,
            })
          } else {
            logger.warn("Failed to track referral", {
              userId: response.data.user.id,
              referralCode: values.referralCode,
              status: referralResponse.status,
              statusText: referralResponse.statusText,
              error: responseData.error || responseData.message,
              responseData,
            })
          }
        }
      } catch (referralError) {
        // Don't fail registration if referral tracking fails, but log details
        logger.error("Error tracking referral", {
          error: referralError instanceof Error ? referralError.message : String(referralError),
          stack: referralError instanceof Error ? referralError.stack : undefined,
          userId: response.data.user.id,
          referralCode: values.referralCode,
        })
      }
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
