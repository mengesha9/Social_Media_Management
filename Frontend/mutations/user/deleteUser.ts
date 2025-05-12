"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { getPrivateEnv } from "@/utils/getPrivateEnv"
import Stripe from "stripe"
import { createAdminClient } from "@/lib/supabase/admin"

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

    const { supabase, error: supabaseError } = await createAdminClient()
    if (supabaseError || !supabase) {
      console.error(supabaseError)
      return { data: null, error: "Failed to delete authentication record" }
    }

    await stripe.customers.del(data.stripeCustomerId)
    // TODO: Make sure we have all of the postgres functions to make this happen.
    await supabase.auth.admin.deleteUser(data.id)

    // await db.delete(authUsers).where(eq(authUsers.id, data.id))

    return { data: null, error: null }
  } catch (error) {
    return { data: null, error: "Failed to delete user" }
  }
}
