"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import Stripe from "stripe"
import { z } from "zod"

export default async function registerUser(
  values: z.infer<typeof signUpSchema>,
  isRegistered: boolean = true
) {
  const stripeSecretKey = getPrivateEnv("STRIPE_SK")

  if (!stripeSecretKey)
    return { data: null, error: "STRIPE_SECRET_KEY is not set" }

  const stripe = new Stripe(stripeSecretKey, {
    apiVersion: "2025-02-24.acacia",
  })

  if (!stripe) return { data: null, error: "Failed to create Stripe client" }

  const result = signUpSchema.safeParse(values)

  if (!result.success) return { data: null, error: "Invalid input" }

  // create customer in stripe first
  let customer: Stripe.Customer | null = null
  try {
    customer = await stripe.customers.create({
      email: result.data.email,
      name: result.data.fullName,
    })
    if (!customer) {
      return { data: null, error: "Failed to create Stripe customer" }
    }
  } catch (error) {
    // rollback the stripe customer if they were created
    if (customer) {
      await stripe.customers.del(customer.id)
    }
    console.error("Stripe customer creation error:", error)
    return { data: null, error: "Failed to create Stripe customer" }
  }

  const supabase = await createClient()

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  /*
   * This file goes about registering a user in supabase.
   *
   * Implementation Plan:
   * 1. Append a new metadata field to the user's profile (pendingStep)
   * 2. Creating the pages for book demo, keeping in touch, payment option
   *  a. We need to make sure that the payment option is a component that can be reused in the future
   */

  try {
    const res = await supabase.auth.signUp({
      email: result.data.email,
      password: result.data.password,
      options: {
        data: {
          full_name: result.data.fullName,
          email: result.data.email,
          isPending: true,
          stripe_customer_id: customer.id,
          timezone: timezone,
          onboard_complete: false,
          pending_access: 0,
          isRegistered: isRegistered,
        },
      },
    })
    if (res.error) {
      return {
        data: null,
        error: `Supabase create user error: ${res.error.code}, Message: ${res.error.message}, Reason: ${res.error.cause}`,
      }
    }

    if (!res.data.user) {
      return { data: null, error: "User not created" }
    }

    if (process.env.NODE_ENV === "production") {
    // Add debugging and ensure the function is called
    console.log("User created successfully, sending Slack notification...")
    try {
      await sendRegisterMessage(res.data.user)
      console.log("Slack notification function completed")
    } catch (slackError) {
      console.error("Error in Slack notification (but continuing):", slackError)
      // Don't return an error here, we still want the registration to succeed
    }}

    return { data: true, error: null }
  } catch (error) {
    // rollback the stripe customer creation
    await stripe.customers.del(customer.id)
    console.error("Sign up error:", error)
    return { data: null, error: "Failed to sign up" }
  }
}
