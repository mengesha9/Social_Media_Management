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
  const stripeSk = getPrivateEnv("STRIPE_SK")
  if (!stripeSk) {
    console.error("STRIPE_SK is not set")
    return { data: null, error: "STRIPE_SK is not set" }
  }

  const stripe = new Stripe(stripeSk, {
    apiVersion: "2025-02-24.acacia",
  })

  if (!stripe) {
    console.error("Failed to create stripe")
    return { data: null, error: "Failed to create stripe" }
  }

  const validationResult = signUpSchema.safeParse(values)
  if (!validationResult.success) {
    console.error("Invalid input data:", validationResult.error)
    return { data: null, error: "Invalid input data" }
  }

  const supabase = await createClient()

  const userData = validationResult.data

  let customer: Stripe.Customer | null = null
  try {
    customer = await stripe.customers.create({
      email: userData.email,
      name: userData.fullName,
    })
    if (!customer) {
      console.error("Failed to create stripe customer")
      return { data: null, error: "Failed to create stripe customer" }
    }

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
      console.error("Supabase create user error:", response.error)
      throw new Error(response.error.code)
    }

    if (!response.data.user) {
      console.error("User not created")
      throw new Error("User not created")
    }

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
      await db.insert(userMetadataTable).values({
        userId: response.data.user.id,
        timezone: locationData.timezone,
        country: locationData.country,
        state: locationData.region,
        city: locationData.city,
        zip: locationData.zip,
      })
    }

    if (!verificationEmailResult.success) {
      console.error("Failed to send verification email:", verificationEmailResult.error)
      // Don't fail the registration if verification email fails
    }

    // Send welcome email
    const welcomeEmailResult = await sendWelcomeEmail(response.data.user.id)
    if (!welcomeEmailResult.success) {
      console.error("Failed to send welcome email:", welcomeEmailResult.error)
      // Don't fail the registration if welcome email fails
    }

    return { data: true, error: null }
  } catch (error) {
    if (customer) {
      // cleanup
      await stripe.customers.del(customer.id)
    }
    console.error("Failed to create user account", error)
    if (error instanceof Error) {
      return { data: null, error: error.message }
    }
    return { data: null, error: "Failed to create user account" }
  }
}
