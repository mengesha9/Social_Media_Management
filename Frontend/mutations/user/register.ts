"use server"

import { createClient } from "@/lib/supabase/server"
import { signUpSchema } from "@/schemas/accounts/sign-up-schema"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import Stripe from "stripe"
import { z } from "zod"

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
    // rollback the stripe customer if they were created
    if (customer) {
      await stripe.customers.del(customer.id)
    }
    console.error("Stripe customer creation error:", error);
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
    
    // Ensure the is_pending field is explicitly set to true for new users
    // This is a redundant safety check since the column has a DEFAULT true constraint,
    // but we'll make it explicit for clarity
    if (res.data.user) {
      const { error: updateError } = await supabase
        .from("users")
        .update({ is_pending: true })
        .eq("id", res.data.user.id);
      
      if (updateError) {
        console.error("Error setting isPending status:", updateError);
        // Continue anyway since the default value is already true
      }
    }

    return { data: true, error: null }
  } catch (error) {
    // rollback the stripe customer creation
    await stripe.customers.del(customer.id)
    console.error("Sign up error:", error);
    return { data: null, error: "Failed to sign up" }
  }
}
