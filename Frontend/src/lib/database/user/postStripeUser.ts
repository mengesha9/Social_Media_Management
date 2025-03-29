"use server"

import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import Stripe from "stripe"

const stripeSecretKey = process.env.STRIPE_SK!

if (!stripeSecretKey) {
  throw new Error("STRIPE_SECRET_KEY is not set")
}

const stripe = new Stripe(stripeSecretKey, {
  apiVersion: "2025-02-24.acacia",
})

/**
 * Creates a user record in the database if it doesn't already exist
 * This is used as a fallback when a user has authenticated but doesn't have a database record
 */
export default async function postStripeUser(userData: {
  id: string
  email: string
  full_name?: string
  stripe_customer_id?: string
}) {
  try {
    // Create a Stripe customer if we don't have one
    let stripeCustomerId = userData.stripe_customer_id
    
    if (!stripeCustomerId || stripeCustomerId === "temp") {
      try {
        const customer = await stripe.customers.create({
          email: userData.email,
          name: userData.full_name || userData.email,
        })
        stripeCustomerId = customer.id
      } catch (stripeError) {
        stripeCustomerId = "stripe_error_" + Date.now()
        console.error("Stripe error:", stripeError)
      }
    }
    
    // Insert the user record
    await db.insert(usersTable).values({
      id: userData.id,
      email: userData.email,
      fullName: userData.full_name || userData.email.split('@')[0],
      stripeCustomerId: stripeCustomerId,
      plan: "free",
      agentLimit: 1,
    }).onConflictDoNothing()
    
    return { success: true }
  } catch (error) {
    return { success: false, error: "Failed to create user record" }
  }
} 