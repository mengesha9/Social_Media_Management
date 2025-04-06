"use server"

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { createClient } from "@/lib/utils/supabase/server"
import { User } from "@supabase/supabase-js"
import { eq } from "drizzle-orm"
import Stripe from "stripe"
import { agentSignUpSchema } from "../schemas/agent-schema"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2025-02-24.acacia",
})

if (!stripe) {
  throw new Error("Failed to create Stripe client")
}

export default async function registerUser(data: {
  email: string
  password: string
  fullName: string
}) {
  try {
    const result = agentSignUpSchema.safeParse(data)
    if (!result.success) {
      return { success: false, error: "schema-failed" }
    }

    let customer: Stripe.Customer | null = null
    // first create the stripe customer
    try {
      customer = await stripe.customers.create({
        email: data.email,
        name: data.fullName,
      })
      if (!customer) {
        throw new Error("Failed to create Stripe customer")
      }
    } catch (error) {
      console.error("Error creating Stripe customer:", error)
      // rollback the stripe customer if they were created
      if (customer) {
        await stripe.customers.del(customer.id)
      }
      return { success: false, error: "Failed to create Stripe customer" }
    }

    const supabase = await createClient()

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

    let userData: User | null = null
    try {
      const res = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.fullName,
            email: data.email,
            stripe_customer_id: "temp",
            timezone: timezone,
            onboard_complete: false,
          },
        },
      })
      if (res.error) {
        console.error("Supabase auth error details:", {
          message: res.error.message,
          status: res.error.status,
          name: res.error.name,
          stack: res.error.stack
        })
        throw new Error(`Signup error: ${res.error.message || res.error.name}`)
      }

      if (!res.data.user) {
        throw new Error("User not created")
      }
      userData = res.data.user
    } catch (error) {
      console.error("Error signing up:", error)
      // rollback the stripe customer creation
      await stripe.customers.del(customer.id)
      return { success: false, error: "Failed to sign up" }
    }

    try {
      await db
        .update(usersTable)
        .set({
          stripeCustomerId: customer.id,
        })
        .where(eq(usersTable.id, userData.id))
    } catch (error) {
      console.error("Error updating user with Stripe ID:", error)
      try {
        await stripe.customers.del(customer.id)
        await supabase.auth.admin.deleteUser(userData.id)
      } catch (cleanupError) {
        console.error("Error during cleanup:", cleanupError)
      }

      return { success: false, error: "Failed to update user record" }
    }

    try {
      await supabase.auth.refreshSession()
    } catch (refreshError) {
      console.error("Failed to refresh session:", refreshError)
    }

    return { success: true, user: userData }
  } catch (error) {
    console.error("Unexpected error during registration:", error)
    return { success: false, error: "Something went wrong" }
  }
}
