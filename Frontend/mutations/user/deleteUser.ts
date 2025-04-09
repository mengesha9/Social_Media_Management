"use server"

import { db } from "@/db"
import { users as authUsers, usersTable } from "@/db/schema/user/user-schema"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { eq } from "drizzle-orm"
import Stripe from "stripe"

export const deleteUser = async () => {
  try {
    const stripeSecretKey = getPrivateEnv("STRIPE_SK")
    if (!stripeSecretKey) {
      return { data: null, error: "Stripe secret key is not set" }
    }
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2025-02-24.acacia",
    })
    if (!stripe) {
      return { data: null, error: "Stripe is not set" }
    }

    const { data, error } = await getUserInfo()
    if (!data || error) {
      return { data: null, error: "Not logged in" }
    }

    await stripe.customers.del(data.stripeCustomerId)
    await db.delete(usersTable).where(eq(usersTable.id, data.id))
    await db.delete(authUsers).where(eq(authUsers.id, data.id))

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: "Failed to delete user" }
  }
}
