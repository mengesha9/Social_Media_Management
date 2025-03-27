"use server"

import { createClient } from "@/lib/utils/supabase/server"
import { agentSignUpSchema } from "../schemas/agent-schema"
import Stripe from "stripe"
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2025-02-24.acacia",
})

if (!stripe) {
  throw new Error("Stripe is not set")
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
    const supabase = await createClient()

    const { data: userData, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          full_name: data.fullName,
          email: data.email,
          stripe_customer_id: "temp",
        },
      },
    })

    if (error) {
      console.error(error)
      return { success: false, error: error.message }
    }

    if (!userData.user) {
      return { success: false, error: "User not created" }
    }

    const customer = await stripe.customers.create({
      email: data.email,
      name: data.fullName,
    })

    try {
      await db
        .update(usersTable)
        .set({
          stripeCustomerId: customer.id,
        })
        .where(eq(usersTable.id, userData.user.id))
    } catch (error) {
      // delete user from supabase and stripe
      await stripe.customers.del(customer.id)
      await supabase.auth.admin.deleteUser(userData.user.id)

      console.error(error)
      return { success: false, error: "Something went wrong" }
    }

    return { success: true, user: userData.user }
  } catch (error) {
    console.error(error)
    return { success: false, error: "Something went wrong" }
  }
}
