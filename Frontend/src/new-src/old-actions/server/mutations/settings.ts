"use server"
import { eq } from "drizzle-orm"

import { db } from "@/db"
import { getUserInfo } from "@/lib/database/user/getUserInfo"
import { users as authUsers, usersTable } from "@/new-src/db/schema/user/user-schema"
import Stripe from "stripe"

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

export const deleteUser = async (
  id: string
): Promise<{ success: boolean; error?: string }> => {
  try {
    const user = await getUserInfo()
    if (!user) {
      throw new Error("User not found")
    }
    await stripe.customers.del(user.stripeCustomerId)
    // Delete the user's data from the users table
    await db.delete(usersTable).where(eq(usersTable.id, id))

    // Delete the user's data from the auth.users table
    await db.delete(authUsers).where(eq(authUsers.id, id))

    return { success: true }
  } catch (error) {
    console.error("Error deleting user:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete user",
    }
  }
}
