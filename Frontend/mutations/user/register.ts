"use server"

import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { z } from "zod"
import Stripe from "stripe"
import { createClient } from "@/lib/supabase/server"
import { User } from "@supabase/supabase-js"
import { getPrivateEnv } from "@/utils/getPrivateEnv"

export default async function registerUser(
  values: z.infer<typeof signUpSchema>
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
    console.error("Error creating Stripe customer:", error)
    // rollback the stripe customer if they were created
    if (customer) {
      await stripe.customers.del(customer.id)
    }
    return { data: null, error: "Failed to create Stripe customer" }
  }

  const supabase = await createClient()

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  try {
    const res = await supabase.auth.signUp({
      email: result.data.email,
      password: result.data.password,
      options: {
        data: {
          full_name: result.data.fullName,
          email: result.data.email,
          stripe_customer_id: customer.id,
          timezone: timezone,
          onboard_complete: false,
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
  } catch (error) {
    console.error("Error signing up:", error)
    // rollback the stripe customer creation
    await stripe.customers.del(customer.id)
    return { data: null, error: "Failed to sign up" }
  }

  return { data: true, error: null }
}
